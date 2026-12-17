import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  Calendar,
  Clock,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type { SiteConfig } from '../../types/admin';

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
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
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickTrigger = async (on: boolean) => {
    setMaintenanceMode(on);
    setSaving(true);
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
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClearSchedule = () => {
    setMaintenanceStartsAt('');
    setMaintenanceEndsAt('');
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-8">
      {/* Live Status Banner */}
      <div
        className={`rounded-3xl p-6 border backdrop-blur-xl flex flex-col md:flex-row md:items-center justify-between gap-6 ${
          isCurrentlyDown
            ? 'bg-[#E60A14]/15 border-[#E60A14]/50'
            : 'glass-surface border-emerald-500/30'
        }`}
      >
        <div className="flex items-start gap-4">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              isCurrentlyDown ? 'bg-[#E60A14]/25 text-[#FCA5A5]' : 'glass-cobalt text-emerald-300'
            }`}
          >
            <Wrench className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  isCurrentlyDown
                    ? 'bg-[#E60A14]/30 text-[#FCA5A5]'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {isCurrentlyDown ? 'Downtime Active' : 'Site Online'}
              </span>
              {startsMs > nowTick && (
                <span className="text-[11px] font-mono text-[#FFF000] bg-[#FFF000]/10 px-2 py-0.5 rounded-full">
                  Scheduled Upcoming
                </span>
              )}
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              {isCurrentlyDown ? 'Public Streaming Locked' : 'All Systems Operational'}
            </h2>
            <p className="text-xs text-[#CBD5E1]">
              {maintenanceMode
                ? 'Manual maintenance lock is currently engaged.'
                : isScheduledActive
                  ? 'Automated scheduled maintenance window is currently active.'
                  : startsMs > nowTick
                    ? `Scheduled to begin on ${new Date(startsMs).toLocaleString()}`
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
              className="px-4 py-2.5 rounded-xl glass-cobalt text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current text-emerald-300" />
              <span>Bring Site Online Now</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleQuickTrigger(true)}
              className="px-4 py-2.5 rounded-xl bg-[#E60A14]/30 hover:bg-[#E60A14]/40 border border-[#E60A14]/50 text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <AlertOctagon className="w-4 h-4 text-[#FCA5A5]" />
              <span>Lock Site Now</span>
            </button>
          )}
        </div>
      </div>

      {/* Scheduler Form */}
      <div className="glass-surface rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl glass-control flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-[#FFF000]" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-white">
                Automated Maintenance Schedule
              </h3>
              <p className="text-xs text-[#94A3B8]">
                Configure precise start and end timestamps. The site will automatically go down and return online.
              </p>
            </div>
          </div>

          {(maintenanceStartsAt || maintenanceEndsAt) && (
            <button
              type="button"
              onClick={handleClearSchedule}
              className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Schedule Dates</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <label className="block space-y-2">
            <span className="text-xs font-semibold text-[#CBD5E1] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#FFF000]" />
              <span>Maintenance Start Date &amp; Time</span>
            </span>
            <input
              type="datetime-local"
              value={maintenanceStartsAt}
              onChange={(e) => setMaintenanceStartsAt(e.target.value)}
              className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white bg-[#0F1420]"
            />
            <span className="text-[11px] text-[#94A3B8] block">
              Site locks automatically when this time is reached.
            </span>
          </label>

          <label className="block space-y-2">
            <span className="text-xs font-semibold text-[#CBD5E1] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#FFF000]" />
              <span>Maintenance End Date &amp; Time</span>
            </span>
            <input
              type="datetime-local"
              value={maintenanceEndsAt}
              onChange={(e) => setMaintenanceEndsAt(e.target.value)}
              className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white bg-[#0F1420]"
            />
            <span className="text-[11px] text-[#94A3B8] block">
              Site unlocks automatically when this time is reached.
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
          <label className="block space-y-2">
            <span className="text-xs font-semibold text-[#CBD5E1]">Maintenance Headline</span>
            <input
              type="text"
              maxLength={120}
              value={maintenanceTitle}
              onChange={(e) => setMaintenanceTitle(e.target.value)}
              placeholder="Scheduled Server Upgrade & Maintenance"
              className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
            />
          </label>

          <label className="block space-y-2">
            <span className="text-xs font-semibold text-[#CBD5E1]">
              Estimated Return / ETA Label (optional)
            </span>
            <input
              type="text"
              maxLength={80}
              value={maintenanceEta}
              onChange={(e) => setMaintenanceEta(e.target.value)}
              placeholder="e.g. Back online at 11:30 PM UTC"
              className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
            />
          </label>
        </div>

        <label className="block space-y-2">
          <span className="text-xs font-semibold text-[#CBD5E1]">Visitor Maintenance Message</span>
          <textarea
            rows={3}
            maxLength={600}
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
            placeholder="Explain to visitors why streaming is temporarily paused..."
            className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/10">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <ShieldAlert className="w-4 h-4 text-[#FFF000] shrink-0" />
            <span>Admins and <code className="font-mono text-white">#/admin</code> always maintain access.</span>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-3 rounded-xl glass-gold text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap shadow-lg shadow-[#FFF000]/10"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving Schedule...' : 'Save Maintenance Schedule'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
