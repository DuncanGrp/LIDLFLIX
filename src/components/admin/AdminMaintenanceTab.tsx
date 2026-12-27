import React, { useCallback, useEffect, useState } from 'react';
import { formatUkDateTime } from '../../utils/ukFormat';
import {
  AlertOctagon,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Mail,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  Wrench,
} from 'lucide-react';
import {
  deleteMaintenanceSignupFromFirestore,
  fetchMaintenanceSignupsFromFirestore,
  updateMaintenanceSignupStatusInFirestore,
} from '../../services/firebaseAdmin';
import type { MaintenanceSignupItem, SiteConfig } from '../../types/admin';

interface AdminMaintenanceTabProps {
  siteConfig: SiteConfig;
  onSaveSiteConfig: (next: Omit<SiteConfig, 'id' | 'updatedAtMs'>) => Promise<void>;
}

function toLocalDatetimeInput(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalDatetimeInput(val: string): number | undefined {
  if (!val) return undefined;
  const ms = new Date(val).getTime();
  return Number.isFinite(ms) && ms > 0 ? Math.round(ms) : undefined;
}

export function AdminMaintenanceTab({
  siteConfig,
  onSaveSiteConfig,
}: AdminMaintenanceTabProps) {
  const [maintenanceMode, setMaintenanceMode] = useState(siteConfig.maintenanceMode);
  const [maintenanceTitle, setMaintenanceTitle] = useState(siteConfig.maintenanceTitle);
  const [maintenanceMessage, setMaintenanceMessage] = useState(siteConfig.maintenanceMessage);
  const [maintenanceEta, setMaintenanceEta] = useState(siteConfig.maintenanceEta);
  const [maintenanceStartsAt, setMaintenanceStartsAt] = useState(() =>
    toLocalDatetimeInput(siteConfig.maintenanceStartsAtMs)
  );
  const [maintenanceEndsAt, setMaintenanceEndsAt] = useState(() =>
    toLocalDatetimeInput(siteConfig.maintenanceEndsAtMs)
  );

  const [saving, setSaving] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());

  const [signups, setSignups] = useState<MaintenanceSignupItem[]>([]);
  const [signupsLoading, setSignupsLoading] = useState(true);
  const [signupsError, setSignupsError] = useState('');
  const [copiedEmails, setCopiedEmails] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busySignupId, setBusySignupId] = useState<string | null>(null);

  const loadSignups = useCallback(async () => {
    setSignupsLoading(true);
    setSignupsError('');
    try {
      const list = await fetchMaintenanceSignupsFromFirestore();
      setSignups(list);
    } catch (err) {
      setSignupsError(err instanceof Error ? err.message : 'Unable to load email signups.');
    } finally {
      setSignupsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSignups();
  }, [loadSignups]);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setMaintenanceMode(siteConfig.maintenanceMode);
    setMaintenanceTitle(siteConfig.maintenanceTitle);
    setMaintenanceMessage(siteConfig.maintenanceMessage);
    setMaintenanceEta(siteConfig.maintenanceEta);
    setMaintenanceStartsAt(toLocalDatetimeInput(siteConfig.maintenanceStartsAtMs));
    setMaintenanceEndsAt(toLocalDatetimeInput(siteConfig.maintenanceEndsAtMs));
  }, [siteConfig]);

  const startsMs = fromLocalDatetimeInput(maintenanceStartsAt) ?? 0;
  const endsMs = fromLocalDatetimeInput(maintenanceEndsAt) ?? 0;
  const isScheduledActive =
    Boolean(startsMs && endsMs) && nowTick >= startsMs && nowTick <= endsMs;
  const isCurrentlyDown = maintenanceMode || isScheduledActive;

  const [savedNotice, setSavedNotice] = useState('');
  const [saveError, setSaveError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    setSavedNotice('');
    try {
      await onSaveSiteConfig({
        announcementEnabled: siteConfig.announcementEnabled,
        announcementTitle: siteConfig.announcementTitle,
        announcementMessage: siteConfig.announcementMessage,
        announcementTone: siteConfig.announcementTone,
        announcementCtaLabel: siteConfig.announcementCtaLabel,
        announcementCtaUrl: siteConfig.announcementCtaUrl,
        announcementVersion: siteConfig.announcementVersion || 'v1',
        maintenanceMode,
        maintenanceTitle,
        maintenanceMessage,
        maintenanceEta,
        maintenanceStartsAtMs: startsMs > 0 ? startsMs : undefined,
        maintenanceEndsAtMs: endsMs > 0 ? endsMs : undefined,
        holidayThemeEnabled: siteConfig.holidayThemeEnabled,
        requireAccessKey: siteConfig.requireAccessKey,
        accessGateMessage: siteConfig.accessGateMessage,
        introEnabled: siteConfig.introEnabled,
        introVideoUrl: siteConfig.introVideoUrl,
        introSkipAfterSeconds: siteConfig.introSkipAfterSeconds,
      });
      setSavedNotice('Maintenance settings saved.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save maintenance settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickTrigger = async (on: boolean) => {
    setMaintenanceMode(on);
    setSaving(true);
    setSaveError('');
    setSavedNotice('');
    try {
      await onSaveSiteConfig({
        announcementEnabled: siteConfig.announcementEnabled,
        announcementTitle: siteConfig.announcementTitle,
        announcementMessage: siteConfig.announcementMessage,
        announcementTone: siteConfig.announcementTone,
        announcementCtaLabel: siteConfig.announcementCtaLabel,
        announcementCtaUrl: siteConfig.announcementCtaUrl,
        announcementVersion: siteConfig.announcementVersion || 'v1',
        maintenanceMode: on,
        maintenanceTitle,
        maintenanceMessage,
        maintenanceEta,
        maintenanceStartsAtMs: startsMs > 0 ? startsMs : undefined,
        maintenanceEndsAtMs: endsMs > 0 ? endsMs : undefined,
        holidayThemeEnabled: siteConfig.holidayThemeEnabled,
        requireAccessKey: siteConfig.requireAccessKey,
        accessGateMessage: siteConfig.accessGateMessage,
        introEnabled: siteConfig.introEnabled,
        introVideoUrl: siteConfig.introVideoUrl,
        introSkipAfterSeconds: siteConfig.introSkipAfterSeconds,
      });
      setSavedNotice(on ? 'Site locked and saved.' : 'Site brought online and saved.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to update maintenance status.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearSchedule = () => {
    setMaintenanceStartsAt('');
    setMaintenanceEndsAt('');
  };

  const handleToggleSignupStatus = async (item: MaintenanceSignupItem) => {
    const nextStatus = item.status === 'notified' ? 'pending' : 'notified';
    setBusySignupId(item.id);
    setSignupsError('');
    try {
      await updateMaintenanceSignupStatusInFirestore(item.id, nextStatus);
      setSignups((prev) =>
        prev.map((entry) => (entry.id === item.id ? { ...entry, status: nextStatus } : entry))
      );
    } catch (err) {
      setSignupsError(err instanceof Error ? err.message : 'Failed to update signup status.');
    } finally {
      setBusySignupId(null);
    }
  };

  const handleDeleteSignup = async (id: string) => {
    setBusySignupId(id);
    setSignupsError('');
    try {
      await deleteMaintenanceSignupFromFirestore(id);
      setSignups((prev) => prev.filter((entry) => entry.id !== id));
      setConfirmDeleteId(null);
    } catch (err) {
      setSignupsError(err instanceof Error ? err.message : 'Failed to delete signup.');
    } finally {
      setBusySignupId(null);
    }
  };

  const handleCopyEmails = async () => {
    const emails = Array.from(new Set(signups.map((s) => s.email).filter(Boolean))).join(', ');
    if (!emails) return;
    try {
      await navigator.clipboard.writeText(emails);
      setCopiedEmails(true);
      window.setTimeout(() => setCopiedEmails(false), 2000);
    } catch {
      setSignupsError('Could not copy emails to clipboard.');
    }
  };

  const handleExportCsv = () => {
    if (signups.length === 0) return;
    const rows = [
      ['email', 'status', 'created_at'],
      ...signups.map((s) => [
        `"${s.email.replace(/"/g, '""')}"`,
        s.status,
        `"${new Date(s.createdAtMs).toISOString()}"`,
      ]),
    ];
    const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lidlflix-maintenance-signups-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const pendingSignupsCount = signups.filter((s) => s.status === 'pending').length;

  return (
    <div className="space-y-8">
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-8">
      {/* Live Status Banner */}
      <div
        className={`rounded-3xl p-6 border backdrop-blur-xl flex flex-col md:flex-row md:items-center justify-between gap-6 ${
          isCurrentlyDown
            ? 'bg-[#E61E2A]/15 border-[#E61E2A]/50'
            : 'glass-surface border-emerald-500/30'
        }`}
      >
        <div className="flex items-start gap-4">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isCurrentlyDown ? 'bg-[#E61E2A]/25 text-[#FCA5A5]' : 'glass-cobalt text-emerald-300'
            }`}
          >
            <Wrench className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  isCurrentlyDown
                    ? 'bg-[#E61E2A]/30 text-[#FCA5A5]'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {isCurrentlyDown ? 'Downtime Active' : 'Site Online'}
              </span>
              {startsMs > nowTick && (
                <span className="text-[11px] font-mono text-[#FFFFFF] bg-[#FFFFFF]/10 px-2 py-0.5 rounded-full">
                  Scheduled Upcoming
                </span>
              )}
            </div>
            <h2 className="font-display text-xl font-bold text-[#FFFFFF]">
              {isCurrentlyDown ? 'Public Streaming Locked' : 'All Systems Operational'}
            </h2>
            <p className="text-xs text-[#D2D2D2]">
              {maintenanceMode
                ? 'Manual maintenance lock is currently engaged.'
                : isScheduledActive
                  ? 'Automated scheduled maintenance window is currently active.'
                  : startsMs > nowTick
                    ? `Scheduled to begin on ${formatUkDateTime(startsMs)}`
                    : 'Set a start and end time below to automate site downtime.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          {maintenanceMode ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleQuickTrigger(false)}
              className="px-4 py-2.5 rounded-xl glass-cobalt text-xs font-bold text-[#141414] inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current text-emerald-300" />
              <span>Bring Site Online Now</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleQuickTrigger(true)}
              className="px-4 py-2.5 rounded-xl bg-[#E61E2A]/30 hover:bg-[#E61E2A]/40 border border-[#E61E2A]/50 text-xs font-bold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer"
            >
              <AlertOctagon className="w-4 h-4 text-[#FCA5A5]" />
              <span>Lock Site Now</span>
            </button>
          )}
        </div>
      </div>

      {/* Scheduler Form */}
      <div className="glass-surface rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#FFFFFF]/10 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl glass-control flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-[#FFFFFF]" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#FFFFFF]">
                Automated Maintenance Schedule
              </h3>
              <p className="text-xs text-[#B3B3B3]">
                Configure precise start and end timestamps. The site will automatically go down and return online.
              </p>
            </div>
          </div>

          {(maintenanceStartsAt || maintenanceEndsAt) && (
            <button
              type="button"
              onClick={handleClearSchedule}
              className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Schedule Dates</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <label className="block space-y-2">
            <span className="text-xs font-semibold text-[#D2D2D2] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#FFFFFF]" />
              <span>Maintenance Start Date &amp; Time</span>
            </span>
            <input
              type="datetime-local"
              value={maintenanceStartsAt}
              onChange={(e) => setMaintenanceStartsAt(e.target.value)}
              className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] bg-[#181818]"
            />
            <span className="text-[11px] text-[#B3B3B3] block">
              Site locks automatically when this time is reached.
            </span>
          </label>

          <label className="block space-y-2">
            <span className="text-xs font-semibold text-[#D2D2D2] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#FFFFFF]" />
              <span>Maintenance End Date &amp; Time</span>
            </span>
            <input
              type="datetime-local"
              value={maintenanceEndsAt}
              onChange={(e) => setMaintenanceEndsAt(e.target.value)}
              className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] bg-[#181818]"
            />
            <span className="text-[11px] text-[#B3B3B3] block">
              Site unlocks automatically when this time is reached.
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
          <label className="block space-y-2">
            <span className="text-xs font-semibold text-[#D2D2D2]">Maintenance Headline</span>
            <input
              type="text"
              maxLength={120}
              value={maintenanceTitle}
              onChange={(e) => setMaintenanceTitle(e.target.value)}
              placeholder="Scheduled Server Upgrade & Maintenance"
              className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-xs font-semibold text-[#D2D2D2]">
              Estimated Return / ETA Label (optional)
            </span>
            <input
              type="text"
              maxLength={80}
              value={maintenanceEta}
              onChange={(e) => setMaintenanceEta(e.target.value)}
              placeholder="e.g. Back online at 23:30 GMT"
              className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
            />
          </label>
        </div>

        <label className="block space-y-2">
          <span className="text-xs font-semibold text-[#D2D2D2]">Visitor Maintenance Message</span>
          <textarea
            rows={3}
            maxLength={600}
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
            placeholder="Explain to visitors why streaming is temporarily paused..."
            className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
          />
        </label>

        {savedNotice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-2.5 text-xs text-emerald-200 font-medium"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
        )}

        {saveError && (
          <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
            {saveError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[#FFFFFF]/10">
          <div className="flex items-center gap-2 text-xs text-[#B3B3B3]">
            <ShieldAlert className="w-4 h-4 text-[#FFFFFF] shrink-0" />
            <span>Admins and <code className="font-mono text-[#FFFFFF]">#/admin</code> always maintain access.</span>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 rounded-xl glass-gold text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap shadow-lg shadow-[#FFFFFF]/10"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Schedule...' : 'Save Maintenance Schedule'}</span>
          </button>
        </div>
      </div>
    </form>

    {/* Back-Online Notification Email Signups */}
    <section className="glass-surface rounded-3xl p-6 sm:p-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#FFFFFF]/10 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl glass-cobalt flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5 text-[#141414]" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[#FFFFFF]">
              Back-Online Email Signups
            </h3>
            <p className="text-xs text-[#B3B3B3] mt-0.5">
              {signups.length} total · {pendingSignupsCount} pending notification
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadSignups()}
            disabled={signupsLoading}
            className="px-3 py-2 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${signupsLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyEmails()}
            disabled={signups.length === 0}
            className="px-3 py-2 rounded-xl glass-control text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {copiedEmails ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedEmails ? 'Copied' : 'Copy Emails'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={signups.length === 0}
            className="px-3 py-2 rounded-xl glass-cobalt text-xs font-semibold text-[#141414] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {signupsError && (
        <div className="rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/40 px-4 py-2.5 text-xs text-[#FCA5A5]">
          {signupsError}
        </div>
      )}

      {signupsLoading ? (
        <div className="py-6 text-center text-xs text-[#B3B3B3]">
          Loading maintenance notification signups...
        </div>
      ) : signups.length === 0 ? (
        <div className="py-8 text-center text-xs text-[#B3B3B3] glass-control rounded-2xl">
          No visitors have signed up for back-online notifications yet.
        </div>
      ) : (
        <div className="divide-y divide-[#FFFFFF]/10 rounded-2xl border border-[#FFFFFF]/10 overflow-hidden">
          {signups.map((item) => {
            const isBusy = busySignupId === item.id;
            const isConfirming = confirmDeleteId === item.id;
            return (
              <div
                key={item.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFFFF]/[0.02]"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium text-[#FFFFFF] truncate">{item.email}</p>
                  <p className="text-[11px] font-mono text-[#B3B3B3]">
                    {formatUkDateTime(item.createdAtMs)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleSignupStatus(item)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                      item.status === 'notified'
                        ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                        : 'bg-[#FFFFFF]/15 border border-[#FFFFFF]/40 text-[#FFFFFF]'
                    }`}
                  >
                    {item.status === 'notified' ? 'Notified' : 'Mark Notified'}
                  </button>

                  {isConfirming ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDeleteSignup(item.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#E61E2A]/35 border border-[#E61E2A]/55 text-[11px] font-bold text-[#FFFFFF] cursor-pointer disabled:opacity-50"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg glass-control text-[11px] font-semibold text-[#D2D2D2] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="p-1.5 rounded-lg glass-control text-[#B3B3B3] hover:text-[#FCA5A5] cursor-pointer disabled:opacity-50"
                      aria-label={`Delete ${item.email}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
    </div>
  );
}
