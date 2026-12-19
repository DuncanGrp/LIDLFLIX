import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  Film,
  Megaphone,
  Save,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { AnnouncementTone, SiteConfig } from '../../types/admin';
import {
  DEFAULT_INTRO_SKIP_SECONDS,
  DEFAULT_INTRO_VIDEO_URL,
  isValidIntroVideoUrl,
} from '../../utils/introVideo';

interface AdminSiteControlsTabProps {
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

export function AdminSiteControlsTab({
  siteConfig,
  onSaveSiteConfig,
}: AdminSiteControlsTabProps) {
  const [announcementEnabled, setAnnouncementEnabled] = useState(siteConfig.announcementEnabled);
  const [announcementTitle, setAnnouncementTitle] = useState(siteConfig.announcementTitle);
  const [announcementMessage, setAnnouncementMessage] = useState(siteConfig.announcementMessage);
  const [announcementTone, setAnnouncementTone] = useState<AnnouncementTone>(
    siteConfig.announcementTone
  );
  const [announcementCtaLabel, setAnnouncementCtaLabel] = useState(
    siteConfig.announcementCtaLabel
  );
  const [announcementCtaUrl, setAnnouncementCtaUrl] = useState(siteConfig.announcementCtaUrl);
  const [reshowToDismissed, setReshowToDismissed] = useState(true);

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
  const [holidayThemeEnabled, setHolidayThemeEnabled] = useState(
    siteConfig.holidayThemeEnabled
  );
  const [introEnabled, setIntroEnabled] = useState(
    siteConfig.introEnabled === undefined ? true : Boolean(siteConfig.introEnabled)
  );
  const [introVideoUrl, setIntroVideoUrl] = useState(
    siteConfig.introVideoUrl || DEFAULT_INTRO_VIDEO_URL
  );
  const [introSkipAfterSeconds, setIntroSkipAfterSeconds] = useState(
    String(siteConfig.introSkipAfterSeconds ?? DEFAULT_INTRO_SKIP_SECONDS)
  );
  const [introUrlError, setIntroUrlError] = useState('');

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAnnouncementEnabled(siteConfig.announcementEnabled);
    setAnnouncementTitle(siteConfig.announcementTitle);
    setAnnouncementMessage(siteConfig.announcementMessage);
    setAnnouncementTone(siteConfig.announcementTone);
    setAnnouncementCtaLabel(siteConfig.announcementCtaLabel);
    setAnnouncementCtaUrl(siteConfig.announcementCtaUrl);
    setMaintenanceMode(siteConfig.maintenanceMode);
    setMaintenanceTitle(siteConfig.maintenanceTitle);
    setMaintenanceMessage(siteConfig.maintenanceMessage);
    setMaintenanceEta(siteConfig.maintenanceEta);
    setMaintenanceStartsAt(toLocalDatetimeInput(siteConfig.maintenanceStartsAtMs));
    setMaintenanceEndsAt(toLocalDatetimeInput(siteConfig.maintenanceEndsAtMs));
    setHolidayThemeEnabled(siteConfig.holidayThemeEnabled);
    setIntroEnabled(
      siteConfig.introEnabled === undefined ? true : Boolean(siteConfig.introEnabled)
    );
    setIntroVideoUrl(siteConfig.introVideoUrl || DEFAULT_INTRO_VIDEO_URL);
    setIntroSkipAfterSeconds(
      String(siteConfig.introSkipAfterSeconds ?? DEFAULT_INTRO_SKIP_SECONDS)
    );
  }, [siteConfig]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedIntroUrl = introVideoUrl.trim();
    if (trimmedIntroUrl && !isValidIntroVideoUrl(trimmedIntroUrl)) {
      setIntroUrlError('Enter an https:// MP4 URL or a local /assets/...mp4 path.');
      return;
    }
    if (introEnabled && !trimmedIntroUrl) {
      setIntroUrlError('Enter an MP4 video URL or local path before enabling the intro.');
      return;
    }
    setIntroUrlError('');

    const parsedSkip = Number(introSkipAfterSeconds);
    const safeSkip = Number.isFinite(parsedSkip)
      ? Math.max(0, Math.min(60, Math.round(parsedSkip)))
      : DEFAULT_INTRO_SKIP_SECONDS;

    setSaving(true);
    try {
      const nextVersion = reshowToDismissed
        ? `v_${Date.now()}`
        : siteConfig.announcementVersion || 'v_1';

      await onSaveSiteConfig({
        announcementEnabled,
        announcementTitle,
        announcementMessage,
        announcementTone,
        announcementCtaLabel,
        announcementCtaUrl,
        announcementVersion: nextVersion,
        maintenanceMode,
        maintenanceTitle,
        maintenanceMessage,
        maintenanceEta,
        maintenanceStartsAtMs: fromLocalDatetimeInput(maintenanceStartsAt),
        maintenanceEndsAtMs: fromLocalDatetimeInput(maintenanceEndsAt),
        holidayThemeEnabled,
        requireAccessKey: siteConfig.requireAccessKey,
        accessGateMessage: siteConfig.accessGateMessage,
        introEnabled,
        introVideoUrl: trimmedIntroUrl,
        introSkipAfterSeconds: safeSkip,
      });
    } finally {
      setSaving(false);
    }
  };

  const previewToneClasses =
    announcementTone === 'alert'
      ? 'border-[#E60A14]/45 bg-[#E60A14]/15'
      : announcementTone === 'gold'
        ? 'border-[#FFF000]/45 bg-[#FFF000]/10'
        : 'border-[#60A5FA]/40 bg-[#0050AA]/25';

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-8">
      {/* Announcement System for All Users */}
      <div className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl glass-cobalt flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5 text-[#FFF000]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Global Announcement Banner
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Broadcast a live Liquid Glass notice across all LIDLFLIX pages in real time.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-xl glass-control">
            <input
              type="checkbox"
              checked={announcementEnabled}
              onChange={(e) => setAnnouncementEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#FFF000] cursor-pointer"
            />
            <span className="text-xs font-bold text-white">
              {announcementEnabled ? 'Announcement Active' : 'Announcement Off'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CBD5E1]">Headline (optional)</span>
            <input
              type="text"
              maxLength={100}
              value={announcementTitle}
              onChange={(e) => setAnnouncementTitle(e.target.value)}
              placeholder="e.g. New Server Upgrade Live"
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CBD5E1]">Banner Tone</span>
            <select
              value={announcementTone}
              onChange={(e) => setAnnouncementTone(e.target.value as AnnouncementTone)}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#0F1420] text-sm text-white"
            >
              <option value="info" className="bg-[#0F1420] text-white">
                Info (Cobalt Glass)
              </option>
              <option value="gold" className="bg-[#0F1420] text-white">
                Spotlight (Lidl Gold)
              </option>
              <option value="alert" className="bg-[#0F1420] text-white">
                Urgent Alert (Crimson)
              </option>
            </select>
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#CBD5E1]">Announcement Message</span>
          <textarea
            rows={2}
            maxLength={500}
            value={announcementMessage}
            onChange={(e) => setAnnouncementMessage(e.target.value)}
            placeholder="Write the message shown to every visitor..."
            className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
          />
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CBD5E1]">
              Optional Button Label
            </span>
            <input
              type="text"
              maxLength={40}
              value={announcementCtaLabel}
              onChange={(e) => setAnnouncementCtaLabel(e.target.value)}
              placeholder="e.g. Browse Movies"
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CBD5E1]">
              Optional Button Link (https:// or #/...)
            </span>
            <input
              type="text"
              maxLength={300}
              value={announcementCtaUrl}
              onChange={(e) => setAnnouncementCtaUrl(e.target.value)}
              placeholder="#/movies or https://..."
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
            />
          </label>
        </div>

        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none text-xs text-[#CBD5E1]">
          <input
            type="checkbox"
            checked={reshowToDismissed}
            onChange={(e) => setReshowToDismissed(e.target.checked)}
            className="w-4 h-4 accent-[#0EA5E9] cursor-pointer"
          />
          <span>Re-show banner to viewers who dismissed an earlier announcement</span>
        </label>

        {/* Live Preview */}
        {(announcementTitle.trim() || announcementMessage.trim()) && (
          <div className="space-y-2 pt-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#94A3B8]">
              Live Banner Preview
            </p>
            <div
              className={`rounded-2xl border backdrop-blur-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${previewToneClasses}`}
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-[#FFF000] shrink-0" />
                <p className="text-xs sm:text-sm text-white">
                  {announcementTitle.trim() && (
                    <span className="font-display font-bold mr-2">
                      {announcementTitle.trim()}
                    </span>
                  )}
                  <span className="text-[#E2E8F0]">{announcementMessage.trim()}</span>
                </p>
              </div>
              {announcementCtaLabel.trim() && (
                <span className="px-3 py-1 rounded-lg glass-control text-xs font-bold text-white shrink-0">
                  {announcementCtaLabel.trim()}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Seasonal Holiday Theme Toggle */}
      <div className="glass-surface rounded-2xl p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                holidayThemeEnabled ? 'glass-cobalt' : 'glass-control'
              }`}
            >
              <Snowflake
                className={`w-5 h-5 ${holidayThemeEnabled ? 'text-[#FFF000]' : 'text-[#94A3B8]'}`}
                aria-hidden="true"
              />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Seasonal Holiday Theme
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Toggle snowfall, Santa hats, Christmas greeting banners, the Holiday Specials carousel, and festive Surprise Me copy site-wide.
              </p>
            </div>
          </div>

          <label
            className={`inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-xl border shrink-0 ${
              holidayThemeEnabled
                ? 'bg-[#0050AA]/25 border-[#FFF000]/45 text-white'
                : 'glass-control text-[#CBD5E1]'
            }`}
          >
            <input
              type="checkbox"
              checked={holidayThemeEnabled}
              onChange={(e) => setHolidayThemeEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#FFF000] cursor-pointer"
            />
            <span className="text-xs font-bold">
              {holidayThemeEnabled ? 'Holiday Theme ON' : 'Holiday Theme OFF'}
            </span>
          </label>
        </div>
      </div>

      {/* Pre-Roll MP4 Intro Video */}
      <div className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                introEnabled ? 'glass-cobalt' : 'glass-control'
              }`}
            >
              <Film
                className={`w-5 h-5 ${introEnabled ? 'text-[#FFF000]' : 'text-[#94A3B8]'}`}
                aria-hidden="true"
              />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Pre-Roll Intro Video (MP4)
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Play a short MP4 bumper before every movie and TV episode starts.
              </p>
            </div>
          </div>

          <label
            className={`inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-xl border shrink-0 ${
              introEnabled
                ? 'bg-[#0050AA]/25 border-[#FFF000]/45 text-white'
                : 'glass-control text-[#CBD5E1]'
            }`}
          >
            <input
              type="checkbox"
              checked={introEnabled}
              onChange={(e) => {
                setIntroEnabled(e.target.checked);
                if (introUrlError) setIntroUrlError('');
              }}
              className="w-4 h-4 accent-[#FFF000] cursor-pointer"
            />
            <span className="text-xs font-bold">
              {introEnabled ? 'Intro Video ON' : 'Intro Video OFF'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="space-y-1.5 md:col-span-9">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="intro-video-url" className="text-xs font-semibold text-[#CBD5E1]">
                MP4 Video URL or Bundled Asset Path
              </label>
              {introVideoUrl.trim() !== DEFAULT_INTRO_VIDEO_URL && (
                <button
                  type="button"
                  onClick={() => {
                    setIntroVideoUrl(DEFAULT_INTRO_VIDEO_URL);
                    setIntroEnabled(true);
                    if (introUrlError) setIntroUrlError('');
                  }}
                  className="text-[11px] font-semibold text-[#FFF000] hover:underline cursor-pointer"
                >
                  Use Lidlflix Intro
                </button>
              )}
            </div>
            <input
              id="intro-video-url"
              type="text"
              maxLength={500}
              value={introVideoUrl}
              onChange={(e) => {
                setIntroVideoUrl(e.target.value);
                if (introUrlError) setIntroUrlError('');
              }}
              placeholder={DEFAULT_INTRO_VIDEO_URL}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
            />
          </div>

          <label className="block space-y-1.5 md:col-span-3">
            <span className="text-xs font-semibold text-[#CBD5E1]">
              Skip After (seconds)
            </span>
            <input
              type="number"
              min={0}
              max={60}
              value={introSkipAfterSeconds}
              onChange={(e) => setIntroSkipAfterSeconds(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white tabular-nums"
            />
          </label>
        </div>

        {introUrlError && (
          <p className="text-xs font-medium text-[#FCA5A5]">{introUrlError}</p>
        )}

        <p className="text-[11px] text-[#94A3B8]">
          Supports your built-in Lidlflix intro MP4 or any direct <span className="text-white font-mono">https://</span> MP4 link. Set Skip After to <span className="text-white font-mono">0</span> for instant skipping. If the browser blocks sound autoplay, viewers see a muted intro with an Unmute button. Broken links auto-skip so playback is never blocked.
        </p>

        {isValidIntroVideoUrl(introVideoUrl) && (
          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#94A3B8]">
              Intro Preview
            </p>
            <div className="max-w-md aspect-video rounded-xl overflow-hidden bg-black border border-white/15">
              <video
                key={introVideoUrl.trim()}
                src={introVideoUrl.trim()}
                controls
                muted
                playsInline
                preload="metadata"
                className="w-full h-full object-contain bg-black"
              />
            </div>
          </div>
        )}
      </div>

      {/* Website Maintenance Mode */}
      <div className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                maintenanceMode ? 'bg-[#E60A14]/25 border border-[#E60A14]/50' : 'glass-control'
              }`}
            >
              <Wrench
                className={`w-5 h-5 ${maintenanceMode ? 'text-[#FCA5A5]' : 'text-[#FFF000]'}`}
                aria-hidden="true"
              />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                Website Maintenance Mode
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Temporarily lock public streaming access with a maintenance screen. Verified admins and{' '}
                <code className="font-mono text-white">#/admin</code> always remain accessible.
              </p>
            </div>
          </div>

          <label
            className={`inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-xl border ${
              maintenanceMode
                ? 'bg-[#E60A14]/20 border-[#E60A14]/55 text-white'
                : 'glass-control text-[#CBD5E1]'
            }`}
          >
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
              className="w-4 h-4 accent-[#E60A14] cursor-pointer"
            />
            <span className="text-xs font-bold">
              {maintenanceMode ? 'Maintenance Mode ON' : 'Site Online'}
            </span>
          </label>
        </div>

        {maintenanceMode && (
          <div className="rounded-xl bg-[#E60A14]/15 border border-[#E60A14]/40 px-4 py-3 flex items-center gap-2.5 text-xs text-[#FCA5A5]">
            <AlertOctagon className="w-4 h-4 shrink-0" />
            <span>
              Non-admin visitors will immediately see the maintenance screen below once you click Save Site Settings.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CBD5E1]">Maintenance Headline</span>
            <input
              type="text"
              maxLength={120}
              value={maintenanceTitle}
              onChange={(e) => setMaintenanceTitle(e.target.value)}
              placeholder="Scheduled Maintenance"
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CBD5E1]">
              Estimated Return / ETA (optional)
            </span>
            <input
              type="text"
              maxLength={80}
              value={maintenanceEta}
              onChange={(e) => setMaintenanceEta(e.target.value)}
              placeholder="e.g. Back online at 9:00 PM UTC"
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CBD5E1]">
              Scheduled Start Date & Time (Optional)
            </span>
            <input
              type="datetime-local"
              value={maintenanceStartsAt}
              onChange={(e) => setMaintenanceStartsAt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white bg-[#0F1420]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CBD5E1]">
              Scheduled End Date & Time (Optional)
            </span>
            <input
              type="datetime-local"
              value={maintenanceEndsAt}
              onChange={(e) => setMaintenanceEndsAt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white bg-[#0F1420]"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#CBD5E1]">Visitor Message</span>
          <textarea
            rows={3}
            maxLength={600}
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
            placeholder="Explain why the site is temporarily down..."
            className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <ShieldAlert className="w-4 h-4 text-[#FFF000] shrink-0" />
            <span>Changes sync instantaneously to all connected browsers.</span>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl glass-gold text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Site Settings'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
