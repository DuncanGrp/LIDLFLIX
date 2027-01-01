import React, { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Film,
  Loader2,
  Megaphone,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Upload,
  Wrench,
} from 'lucide-react';
import type { AnnouncementTone, SiteConfig } from '../../types/admin';
import {
  DEFAULT_INTRO_SKIP_SECONDS,
  DEFAULT_INTRO_VIDEO_URL,
  MAX_INTRO_VIDEO_UPLOAD_BYTES,
  deleteUploadedIntroVideo,
  fetchUploadedIntroVideoMeta,
  isDefaultIntroVideoUrl,
  isUploadedIntroVideoUrl,
  isValidIntroVideoUrl,
  uploadIntroVideoMp4,
  useResolvedIntroVideoUrl,
  type UploadedIntroVideoMeta,
} from '../../utils/introVideo';
import { AdminSectionHeader } from './AdminUI';

function normalizeDefaultIntroAlias(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || isDefaultIntroVideoUrl(trimmed)) return DEFAULT_INTRO_VIDEO_URL;
  return trimmed;
}

interface AdminSiteControlsTabProps {
  siteConfig: SiteConfig;
  onSaveSiteConfig: (next: Omit<SiteConfig, 'id' | 'updatedAtMs'>) => Promise<void>;
}

type SiteSectionId = 'announcement' | 'holiday' | 'features' | 'intro' | 'maintenance' | 'all';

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
  const [announcementStartsAt, setAnnouncementStartsAt] = useState(() =>
    toLocalDatetimeInput(siteConfig.announcementStartsAtMs)
  );
  const [announcementEndsAt, setAnnouncementEndsAt] = useState(() =>
    toLocalDatetimeInput(siteConfig.announcementEndsAtMs)
  );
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
  const [commentsEnabled, setCommentsEnabled] = useState(siteConfig.commentsEnabled !== false);
  const [watchTogetherEnabled, setWatchTogetherEnabled] = useState(
    siteConfig.watchTogetherEnabled !== false
  );
  const [referralsEnabled, setReferralsEnabled] = useState(
    siteConfig.referralsEnabled !== false
  );
  const [bodyCamsEnabled, setBodyCamsEnabled] = useState(siteConfig.bodyCamsEnabled !== false);
  const [introEnabled, setIntroEnabled] = useState(
    siteConfig.introEnabled === undefined ? true : Boolean(siteConfig.introEnabled)
  );
  const [introVideoUrl, setIntroVideoUrl] = useState(() =>
    normalizeDefaultIntroAlias(siteConfig.introVideoUrl || '')
  );
  const [introSkipAfterSeconds, setIntroSkipAfterSeconds] = useState(
    String(siteConfig.introSkipAfterSeconds ?? DEFAULT_INTRO_SKIP_SECONDS)
  );
  const [introUrlError, setIntroUrlError] = useState('');
  const [introUploadSuccess, setIntroUploadSuccess] = useState('');
  const [uploadingIntro, setUploadingIntro] = useState(false);
  const [uploadProgressPct, setUploadProgressPct] = useState(0);
  const [uploadBytesInfo, setUploadBytesInfo] = useState('');
  const [isDraggingIntro, setIsDraggingIntro] = useState(false);
  const [restoringDefaultIntro, setRestoringDefaultIntro] = useState(false);
  const [uploadedIntroMeta, setUploadedIntroMeta] = useState<UploadedIntroVideoMeta | null>(null);
  const introFileInputRef = useRef<HTMLInputElement | null>(null);

  const [savingSection, setSavingSection] = useState<SiteSectionId | null>(null);
  const [savedSection, setSavedSection] = useState<SiteSectionId | null>(null);
  const [sectionError, setSectionError] = useState<{
    section: SiteSectionId;
    message: string;
  } | null>(null);
  const savedTimerRef = useRef<number | null>(null);

  const saving = savingSection !== null;

  const markSectionSaved = (section: SiteSectionId) => {
    setSavedSection(section);
    if (savedTimerRef.current) {
      window.clearTimeout(savedTimerRef.current);
    }
    savedTimerRef.current = window.setTimeout(() => {
      setSavedSection(null);
    }, 4500);
  };

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) {
        window.clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const formatFileSizeMb = (bytes: number): string => {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
    const mb = bytes / (1024 * 1024);
    return mb >= 10 ? `${mb.toFixed(1)} MB` : `${mb.toFixed(2)} MB`;
  };

  const resolvedIntroPreviewUrl = useResolvedIntroVideoUrl(introVideoUrl);

  useEffect(() => {
    let active = true;
    void fetchUploadedIntroVideoMeta(siteConfig.introVideoUrl).then((meta) => {
      if (!active || !meta) return;
      setUploadedIntroMeta(meta);
      if (!meta.hasCustomUpload && isUploadedIntroVideoUrl(siteConfig.introVideoUrl || '')) {
        setIntroVideoUrl((current) =>
          isUploadedIntroVideoUrl(current) ? DEFAULT_INTRO_VIDEO_URL : current
        );
      }
    });
    return () => {
      active = false;
    };
  }, [siteConfig.introVideoUrl]);

  useEffect(() => {
    if (uploadingIntro || restoringDefaultIntro || savingSection !== null) return;
    setAnnouncementEnabled(siteConfig.announcementEnabled);
    setAnnouncementTitle(siteConfig.announcementTitle);
    setAnnouncementMessage(siteConfig.announcementMessage);
    setAnnouncementTone(siteConfig.announcementTone);
    setAnnouncementCtaLabel(siteConfig.announcementCtaLabel);
    setAnnouncementCtaUrl(siteConfig.announcementCtaUrl);
    setAnnouncementStartsAt(toLocalDatetimeInput(siteConfig.announcementStartsAtMs));
    setAnnouncementEndsAt(toLocalDatetimeInput(siteConfig.announcementEndsAtMs));
    setMaintenanceMode(siteConfig.maintenanceMode);
    setMaintenanceTitle(siteConfig.maintenanceTitle);
    setMaintenanceMessage(siteConfig.maintenanceMessage);
    setMaintenanceEta(siteConfig.maintenanceEta);
    setMaintenanceStartsAt(toLocalDatetimeInput(siteConfig.maintenanceStartsAtMs));
    setMaintenanceEndsAt(toLocalDatetimeInput(siteConfig.maintenanceEndsAtMs));
    setHolidayThemeEnabled(siteConfig.holidayThemeEnabled);
    setCommentsEnabled(siteConfig.commentsEnabled !== false);
    setWatchTogetherEnabled(siteConfig.watchTogetherEnabled !== false);
    setReferralsEnabled(siteConfig.referralsEnabled !== false);
    setBodyCamsEnabled(siteConfig.bodyCamsEnabled !== false);
    setIntroEnabled(
      siteConfig.introEnabled === undefined ? true : Boolean(siteConfig.introEnabled)
    );
    setIntroVideoUrl(normalizeDefaultIntroAlias(siteConfig.introVideoUrl || ''));
    setIntroSkipAfterSeconds(
      String(siteConfig.introSkipAfterSeconds ?? DEFAULT_INTRO_SKIP_SECONDS)
    );
  }, [siteConfig, uploadingIntro, restoringDefaultIntro, savingSection]);

  const buildSiteConfigPayload = (overrides?: {
    introEnabled?: boolean;
    introVideoUrl?: string;
    introSkipAfterSeconds?: number;
    bumpAnnouncementVersion?: boolean;
  }): Omit<SiteConfig, 'id' | 'updatedAtMs'> => {
    const parsedSkip = Number(introSkipAfterSeconds);
    const safeSkip = Number.isFinite(parsedSkip)
      ? Math.max(0, Math.min(60, Math.round(parsedSkip)))
      : DEFAULT_INTRO_SKIP_SECONDS;
    const shouldBump =
      overrides?.bumpAnnouncementVersion !== undefined
        ? overrides.bumpAnnouncementVersion
        : reshowToDismissed;
    const nextVersion = shouldBump
      ? `v_${Date.now()}`
      : siteConfig.announcementVersion || 'v_1';

    return {
      announcementEnabled,
      announcementTitle,
      announcementMessage,
      announcementTone,
      announcementCtaLabel,
      announcementCtaUrl,
      announcementVersion: nextVersion,
      announcementStartsAtMs: fromLocalDatetimeInput(announcementStartsAt),
      announcementEndsAtMs: fromLocalDatetimeInput(announcementEndsAt),
      maintenanceMode,
      maintenanceTitle,
      maintenanceMessage,
      maintenanceEta,
      maintenanceStartsAtMs: fromLocalDatetimeInput(maintenanceStartsAt),
      maintenanceEndsAtMs: fromLocalDatetimeInput(maintenanceEndsAt),
      holidayThemeEnabled,
      commentsEnabled,
      watchTogetherEnabled,
      referralsEnabled,
      bodyCamsEnabled,
      requireAccessKey: siteConfig.requireAccessKey,
      accessGateMessage: siteConfig.accessGateMessage,
      introEnabled: overrides?.introEnabled ?? introEnabled,
      introVideoUrl: overrides?.introVideoUrl ?? normalizeDefaultIntroAlias(introVideoUrl),
      introSkipAfterSeconds: overrides?.introSkipAfterSeconds ?? safeSkip,
    };
  };

  const handleSaveSection = async (section: SiteSectionId) => {
    if (saving || uploadingIntro || restoringDefaultIntro) return;

    const trimmedIntroUrl = introVideoUrl.trim();
    if (section === 'intro' || section === 'all') {
      if (trimmedIntroUrl && !isValidIntroVideoUrl(trimmedIntroUrl)) {
        setIntroUrlError(
          'Upload an MP4 file, enter an https:// MP4 URL, or use a local /assets/...mp4 path.'
        );
        return;
      }
      if (introEnabled && !trimmedIntroUrl) {
        setIntroUrlError('Upload an MP4 file or enter a video URL before enabling the intro.');
        return;
      }
      setIntroUrlError('');
    }

    if (section === 'announcement' || section === 'all') {
      const startMs = fromLocalDatetimeInput(announcementStartsAt);
      const endMs = fromLocalDatetimeInput(announcementEndsAt);
      if (startMs && endMs && endMs <= startMs) {
        setSectionError({
          section,
          message: 'Banner end time must be after the banner start time.',
        });
        return;
      }
    }

    setSectionError(null);
    setSavingSection(section);
    try {
      const payload = buildSiteConfigPayload({
        introEnabled,
        introVideoUrl: trimmedIntroUrl,
        bumpAnnouncementVersion:
          section === 'announcement' || section === 'all' ? reshowToDismissed : false,
      });
      await onSaveSiteConfig(payload);
      markSectionSaved(section);
      if (section === 'intro') {
        setIntroUploadSuccess('Pre-roll intro video settings saved.');
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to save settings. Please try again.';
      setSectionError({ section, message: msg });
      if (section === 'intro') {
        setIntroUrlError(msg);
      }
    } finally {
      setSavingSection(null);
    }
  };

  const handleUploadIntroFile = async (file: File | null | undefined) => {
    if (!file || uploadingIntro || restoringDefaultIntro) return;

    const lowerName = file.name.toLowerCase();
    if (file.type !== 'video/mp4' && !lowerName.endsWith('.mp4')) {
      setIntroUrlError('Please select a valid .mp4 video file.');
      setIntroUploadSuccess('');
      return;
    }
    if (file.size > MAX_INTRO_VIDEO_UPLOAD_BYTES) {
      setIntroUrlError('MP4 file is too large. Please keep your intro clip under 60 MB.');
      setIntroUploadSuccess('');
      return;
    }

    setIntroUrlError('');
    setIntroUploadSuccess('');
    setSectionError(null);
    setUploadingIntro(true);
    setUploadProgressPct(0);
    setUploadBytesInfo(`0 MB / ${formatFileSizeMb(file.size)}`);

    let uploadedUrl = '';
    let uploadedFilename = file.name;
    let uploadedBytes = file.size;

    try {
      const uploaded = await uploadIntroVideoMp4(file, (pct, loaded, total) => {
        setUploadProgressPct(pct);
        setUploadBytesInfo(`${formatFileSizeMb(loaded)} / ${formatFileSizeMb(total)}`);
      });

      uploadedUrl = uploaded.introVideoUrl;
      uploadedFilename = uploaded.originalFilename;
      uploadedBytes = uploaded.sizeBytes;

      setIntroVideoUrl(uploaded.introVideoUrl);
      setIntroEnabled(true);
      setUploadedIntroMeta({
        hasCustomUpload: true,
        introVideoUrl: uploaded.introVideoUrl,
        originalFilename: uploaded.originalFilename,
        sizeBytes: uploaded.sizeBytes,
        updatedAtMs: uploaded.updatedAtMs,
        version: uploaded.version,
      });

      // Persist the uploaded MP4 URL to Firestore right away
      await onSaveSiteConfig(
        buildSiteConfigPayload({
          introEnabled: true,
          introVideoUrl: uploaded.introVideoUrl,
          bumpAnnouncementVersion: false,
        })
      );

      markSectionSaved('intro');
      setIntroUploadSuccess(
        `Uploaded & saved "${uploadedFilename}" (${formatFileSizeMb(uploadedBytes)}) as the live pre-roll intro video.`
      );
    } catch (err) {
      const reason =
        err instanceof Error ? err.message : 'Unable to upload MP4 intro video. Please try again.';
      if (uploadedUrl) {
        setIntroUrlError(
          `Uploaded "${uploadedFilename}", but saving settings failed (${reason}). Click "Save Pre-Roll Intro" below to save it.`
        );
      } else {
        setIntroUrlError(reason);
      }
    } finally {
      setUploadingIntro(false);
      setUploadProgressPct(0);
      setUploadBytesInfo('');
      if (introFileInputRef.current) {
        introFileInputRef.current.value = '';
      }
    }
  };

  const handleRestoreDefaultIntro = async () => {
    if (uploadingIntro || restoringDefaultIntro) return;
    setIntroUrlError('');
    setIntroUploadSuccess('');
    setSectionError(null);
    setRestoringDefaultIntro(true);

    try {
      if (uploadedIntroMeta?.hasCustomUpload || isUploadedIntroVideoUrl(introVideoUrl)) {
        await deleteUploadedIntroVideo().catch(() => {
          // Even if file was already removed, still reset siteConfig back to default
        });
      }
      setUploadedIntroMeta({
        hasCustomUpload: false,
        defaultIntroVideoUrl: DEFAULT_INTRO_VIDEO_URL,
      });
      setIntroVideoUrl(DEFAULT_INTRO_VIDEO_URL);
      setIntroEnabled(true);
      await onSaveSiteConfig(
        buildSiteConfigPayload({
          introEnabled: true,
          introVideoUrl: DEFAULT_INTRO_VIDEO_URL,
          bumpAnnouncementVersion: false,
        })
      );
      markSectionSaved('intro');
      setIntroUploadSuccess('Restored & saved the built-in LIDLFLIX intro video.');
    } catch (err) {
      setIntroUrlError(
        err instanceof Error ? err.message : 'Could not restore the default intro video.'
      );
    } finally {
      setRestoringDefaultIntro(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSaveSection('all');
  };

  const previewToneClasses =
    announcementTone === 'alert'
      ? 'border-[#FF3B4E]/45 bg-[#FF3B4E]/15'
      : announcementTone === 'gold'
        ? 'border-[#F8F7F3]/45 bg-[#F8F7F3]/10'
        : 'border-[#FFC857]/40 bg-[#FF3B4E]/25';

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-8">
      {/* Announcement System for All Users */}
      <div className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F8F7F3]/10 pb-4">
          <AdminSectionHeader
            icon={Megaphone}
            accent="red"
            eyebrow="Broadcast"
            title="Global Announcement Banner"
            description="Broadcast a live Liquid Glass notice across all LIDLFLIX pages in real time."
          />

          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-xl glass-control">
            <input
              type="checkbox"
              checked={announcementEnabled}
              onChange={(e) => setAnnouncementEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#F8F7F3] cursor-pointer"
            />
            <span className="text-xs font-bold text-[#F8F7F3]">
              {announcementEnabled ? 'Announcement Active' : 'Announcement Off'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CDD2E1]">Headline (optional)</span>
            <input
              type="text"
              maxLength={100}
              value={announcementTitle}
              onChange={(e) => setAnnouncementTitle(e.target.value)}
              placeholder="e.g. New Server Upgrade Live"
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CDD2E1]">Banner Tone</span>
            <select
              value={announcementTone}
              onChange={(e) => setAnnouncementTone(e.target.value as AnnouncementTone)}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#111320] text-sm text-[#F8F7F3]"
            >
              <option value="info" className="bg-[#111320] text-[#F8F7F3]">
                Info (Cobalt Glass)
              </option>
              <option value="gold" className="bg-[#111320] text-[#F8F7F3]">
                Spotlight (Lidl Gold)
              </option>
              <option value="alert" className="bg-[#111320] text-[#F8F7F3]">
                Urgent Alert (Crimson)
              </option>
            </select>
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#CDD2E1]">Announcement Message</span>
          <textarea
            rows={2}
            maxLength={500}
            value={announcementMessage}
            onChange={(e) => setAnnouncementMessage(e.target.value)}
            placeholder="Write the message shown to every visitor..."
            className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
          />
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CDD2E1]">
              Optional Button Label
            </span>
            <input
              type="text"
              maxLength={40}
              value={announcementCtaLabel}
              onChange={(e) => setAnnouncementCtaLabel(e.target.value)}
              placeholder="e.g. Browse Movies"
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CDD2E1]">
              Optional Button Link (https:// or #/...)
            </span>
            <input
              type="text"
              maxLength={300}
              value={announcementCtaUrl}
              onChange={(e) => setAnnouncementCtaUrl(e.target.value)}
              placeholder="#/movies or https://..."
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CDD2E1]">
              Banner Start Date &amp; Time (Optional)
            </span>
            <input
              type="datetime-local"
              value={announcementStartsAt}
              onChange={(e) => setAnnouncementStartsAt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] bg-[#111320]"
            />
            <span className="block text-[11px] text-[#7E8599]">
              Leave blank to show the banner immediately while enabled.
            </span>
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CDD2E1]">
              Banner End Date &amp; Time (Optional)
            </span>
            <input
              type="datetime-local"
              value={announcementEndsAt}
              onChange={(e) => setAnnouncementEndsAt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] bg-[#111320]"
            />
            <span className="block text-[11px] text-[#7E8599]">
              Once the end time passes the banner hides automatically for everyone.
            </span>
          </label>
        </div>

        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none text-xs text-[#CDD2E1]">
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
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#A9B0C4]">
              Live Banner Preview
            </p>
            <div
              className={`rounded-2xl border backdrop-blur-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${previewToneClasses}`}
            >
              <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                <Sparkles className="w-4 h-4 text-[#F8F7F3] shrink-0" />
                <p className="text-xs sm:text-sm text-[#F8F7F3]">
                  {announcementTitle.trim() && (
                    <span className="font-display font-bold mr-2">
                      {announcementTitle.trim()}
                    </span>
                  )}
                  <span className="text-[#CDD2E1]">{announcementMessage.trim()}</span>
                </p>
              </div>
              {announcementCtaLabel.trim() && (
                <span className="px-3 py-1 rounded-lg glass-control text-xs font-bold text-[#F8F7F3] shrink-0">
                  {announcementCtaLabel.trim()}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F8F7F3]/10">
          <div className="min-h-[20px] flex items-center gap-2 text-xs">
            {savedSection === 'announcement' && (
              <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Announcement saved!</span>
              </span>
            )}
            {sectionError?.section === 'announcement' && (
              <span role="alert" className="text-[#FF9AA6] font-medium">
                {sectionError.message}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={saving || uploadingIntro}
            onClick={() => void handleSaveSection('announcement')}
            className="px-5 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {savingSection === 'announcement' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {savingSection === 'announcement' ? 'Saving...' : 'Save Announcement'}
            </span>
          </button>
        </div>
      </div>

      {/* Feature Flags */}
      <div className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F8F7F3]/10 pb-4">
          <AdminSectionHeader
            icon={SlidersHorizontal}
            accent="emerald"
            eyebrow="Controls"
            title="Feature Flags"
            description="Instantly switch major LIDLFLIX features on or off for every visitor without a redeploy."
          />
          <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl glass-control text-xs font-mono text-[#CDD2E1] shrink-0 tabular-nums">
            {[commentsEnabled, watchTogetherEnabled, referralsEnabled, bodyCamsEnabled].filter(Boolean).length}/4 enabled
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              id: 'comments',
              label: 'Viewer Comments',
              description: 'Comments on movie, TV episode and custom watch pages.',
              checked: commentsEnabled,
              onChange: setCommentsEnabled,
            },
            {
              id: 'together',
              label: 'Watch Together',
              description: 'Live synchronized watch parties and room creation.',
              checked: watchTogetherEnabled,
              onChange: setWatchTogetherEnabled,
            },
            {
              id: 'referrals',
              label: 'Referral Rewards',
              description: 'Referral links and the share & earn panel.',
              checked: referralsEnabled,
              onChange: setReferralsEnabled,
            },
            {
              id: 'bodycams',
              label: 'Body Cams',
              description: 'Police body cam browsing and watch routes.',
              checked: bodyCamsEnabled,
              onChange: setBodyCamsEnabled,
            },
          ].map((flag) => (
            <label
              key={flag.id}
              className="flex items-start justify-between gap-3 rounded-xl px-4 py-3 cursor-pointer select-none glass-control"
            >
              <span className="min-w-0 space-y-0.5">
                <span className="block text-sm font-semibold text-[#F8F7F3]">{flag.label}</span>
                <span className="block text-[11px] text-[#A9B0C4] leading-relaxed">
                  {flag.description}
                </span>
              </span>
              <span className="inline-flex items-center gap-2 shrink-0 pt-0.5">
                <span
                  className={`text-[10px] font-mono uppercase tracking-wider ${
                    flag.checked ? 'text-emerald-300' : 'text-[#7E8599]'
                  }`}
                >
                  {flag.checked ? 'On' : 'Off'}
                </span>
                <input
                  type="checkbox"
                  checked={flag.checked}
                  onChange={(e) => flag.onChange(e.target.checked)}
                  className="w-4 h-4 accent-[#34D399] cursor-pointer"
                />
              </span>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F8F7F3]/10">
          <div className="min-h-[20px] flex items-center gap-2 text-xs">
            {savedSection === 'features' && (
              <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Feature flags saved!</span>
              </span>
            )}
            {sectionError?.section === 'features' && (
              <span role="alert" className="text-[#FF9AA6] font-medium">
                {sectionError.message}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={saving || uploadingIntro}
            onClick={() => void handleSaveSection('features')}
            className="px-5 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {savingSection === 'features' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{savingSection === 'features' ? 'Saving...' : 'Save Feature Flags'}</span>
          </button>
        </div>
      </div>

      {/* Seasonal Holiday Theme Toggle */}
      <div className="glass-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <AdminSectionHeader
            icon={Snowflake}
            accent={holidayThemeEnabled ? 'sky' : 'neutral'}
            eyebrow="Seasonal"
            title="Seasonal Holiday Theme"
            description="Toggle snowfall, Santa hats, Christmas greeting banners, the Holiday Specials carousel, and festive Surprise Me copy site-wide."
          />

          <label
            className={`inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-xl border shrink-0 ${
              holidayThemeEnabled
                ? 'bg-[#FF3B4E]/25 border-[#F8F7F3]/45 text-[#F8F7F3]'
                : 'glass-control text-[#CDD2E1]'
            }`}
          >
            <input
              type="checkbox"
              checked={holidayThemeEnabled}
              onChange={(e) => setHolidayThemeEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#F8F7F3] cursor-pointer"
            />
            <span className="text-xs font-bold">
              {holidayThemeEnabled ? 'Holiday Theme ON' : 'Holiday Theme OFF'}
            </span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F8F7F3]/10">
          <div className="min-h-[20px] flex items-center gap-2 text-xs">
            {savedSection === 'holiday' && (
              <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Holiday theme saved!</span>
              </span>
            )}
            {sectionError?.section === 'holiday' && (
              <span role="alert" className="text-[#FF9AA6] font-medium">
                {sectionError.message}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={saving || uploadingIntro}
            onClick={() => void handleSaveSection('holiday')}
            className="px-5 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {savingSection === 'holiday' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {savingSection === 'holiday' ? 'Saving...' : 'Save Holiday Theme'}
            </span>
          </button>
        </div>
      </div>

      {/* Pre-Roll MP4 Intro Video */}
      <div className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F8F7F3]/10 pb-4">
          <AdminSectionHeader
            icon={Film}
            accent={introEnabled ? 'red' : 'neutral'}
            eyebrow="Bumper"
            title="Pre-Roll Intro Video (MP4)"
            description="Play a short MP4 bumper before every movie and TV episode starts."
          />

          <label
            className={`inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-xl border shrink-0 ${
              introEnabled
                ? 'bg-[#FF3B4E]/25 border-[#F8F7F3]/45 text-[#F8F7F3]'
                : 'glass-control text-[#CDD2E1]'
            }`}
          >
            <input
              type="checkbox"
              checked={introEnabled}
              onChange={(e) => {
                setIntroEnabled(e.target.checked);
                if (introUrlError) setIntroUrlError('');
              }}
              className="w-4 h-4 accent-[#F8F7F3] cursor-pointer"
            />
            <span className="text-xs font-bold">
              {introEnabled ? 'Intro Video ON' : 'Intro Video OFF'}
            </span>
          </label>
        </div>

        {/* Upload & Replace MP4 Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploadingIntro) setIsDraggingIntro(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDraggingIntro(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingIntro(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) {
              void handleUploadIntroFile(dropped);
            }
          }}
          className={`rounded-2xl border-2 border-dashed p-5 transition-all ${
            isDraggingIntro
              ? 'border-[#F8F7F3] bg-[#F8F7F3]/10'
              : 'border-[#F8F7F3]/15 bg-[#F8F7F3]/[0.02] hover:border-[#F8F7F3]/30'
          }`}
        >
          <input
            ref={introFileInputRef}
            type="file"
            accept="video/mp4,.mp4"
            disabled={uploadingIntro || restoringDefaultIntro}
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) {
                void handleUploadIntroFile(selected);
              }
            }}
            className="hidden"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl glass-control flex items-center justify-center shrink-0">
                {uploadingIntro ? (
                  <Loader2 className="w-5 h-5 text-[#F8F7F3] animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="w-5 h-5 text-[#F8F7F3]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-display font-bold text-[#F8F7F3]">
                  {uploadingIntro
                    ? `Uploading & saving intro... ${uploadProgressPct}%`
                    : 'Upload a New MP4 Intro (Replaces Current)'}
                </p>
                <p className="text-xs text-[#A9B0C4]">
                  {uploadingIntro
                    ? `${uploadBytesInfo} — uploading to server and activating live.`
                    : 'Drop an .mp4 file here or choose one from your device (up to 60 MB). For hosts that wipe disk on redeploy (like Render free tier), paste a permanent direct https:// MP4 URL below or mount a persistent disk via INTRO_STORAGE_DIR.'}
                </p>
                {!uploadingIntro && uploadedIntroMeta?.hasCustomUpload && (
                  <p className="text-[11px] font-mono text-emerald-300 truncate">
                    Current upload: {uploadedIntroMeta.originalFilename || 'custom-intro.mp4'}
                    {uploadedIntroMeta.sizeBytes
                      ? ` · ${formatFileSizeMb(uploadedIntroMeta.sizeBytes)}`
                      : ''}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={uploadingIntro || restoringDefaultIntro}
                onClick={() => introFileInputRef.current?.click()}
                className="px-4 py-2.5 rounded-xl glass-gold text-xs font-bold text-[#07080F] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {uploadingIntro
                    ? 'Uploading...'
                    : uploadedIntroMeta?.hasCustomUpload
                      ? 'Replace MP4'
                      : 'Upload MP4'}
                </span>
              </button>

              {(uploadedIntroMeta?.hasCustomUpload ||
                !isDefaultIntroVideoUrl(introVideoUrl)) && (
                <button
                  type="button"
                  disabled={uploadingIntro || restoringDefaultIntro}
                  onClick={() => void handleRestoreDefaultIntro()}
                  className="px-3.5 py-2.5 rounded-xl glass-control text-xs font-semibold text-[#CDD2E1] hover:text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {restoringDefaultIntro ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Restore Default</span>
                </button>
              )}
            </div>
          </div>

          {uploadingIntro && (
            <div className="mt-4 space-y-1.5">
              <div className="w-full h-2 rounded-full bg-[#F8F7F3]/10 overflow-hidden">
                <div
                  className="h-full bg-[#F8F7F3] transition-all duration-150 ease-out"
                  style={{ width: `${Math.max(4, uploadProgressPct)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="space-y-1.5 md:col-span-9">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="intro-video-url" className="text-xs font-semibold text-[#CDD2E1]">
                Active Intro Video Source (Uploaded MP4 or Direct HTTPS URL)
              </label>
              {uploadedIntroMeta?.hasCustomUpload && isUploadedIntroVideoUrl(introVideoUrl) ? (
                <span className="text-[11px] font-mono text-emerald-300">
                  Using uploaded MP4
                </span>
              ) : isDefaultIntroVideoUrl(introVideoUrl) ? (
                <span className="text-[11px] font-mono text-[#F8F7F3]">
                  Default LIDLFLIX intro
                </span>
              ) : null}
            </div>
            <input
              id="intro-video-url"
              type="text"
              maxLength={500}
              value={introVideoUrl}
              onChange={(e) => {
                setIntroVideoUrl(e.target.value);
                if (introUrlError) setIntroUrlError('');
                if (introUploadSuccess) setIntroUploadSuccess('');
              }}
              placeholder={DEFAULT_INTRO_VIDEO_URL}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
            />
          </div>

          <label className="block space-y-1.5 md:col-span-3">
            <span className="text-xs font-semibold text-[#CDD2E1]">
              Skip After (seconds)
            </span>
            <input
              type="number"
              min={0}
              max={60}
              value={introSkipAfterSeconds}
              onChange={(e) => setIntroSkipAfterSeconds(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] tabular-nums"
            />
          </label>
        </div>

        {introUploadSuccess && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-2.5 text-xs text-emerald-200 font-medium"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{introUploadSuccess}</span>
          </div>
        )}

        {introUrlError && (
          <p role="alert" className="text-xs font-medium text-[#FF9AA6]">
            {introUrlError}
          </p>
        )}

        <p className="text-[11px] text-[#A9B0C4]">
          Upload any MP4 file above or paste a direct <span className="text-[#F8F7F3] font-mono">https://</span> MP4 link, then click <span className="text-[#F8F7F3] font-semibold">Save Pre-Roll Intro</span> to confirm. Set Skip After to <span className="text-[#F8F7F3] font-mono">0</span> for instant skipping.
        </p>

        {isValidIntroVideoUrl(introVideoUrl) && (
          <div className="space-y-2">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#A9B0C4]">
              Intro Preview
            </p>
            <div className="max-w-md aspect-video rounded-xl overflow-hidden bg-black border border-[#F8F7F3]/15">
              <video
                key={resolvedIntroPreviewUrl}
                src={resolvedIntroPreviewUrl}
                controls
                muted
                playsInline
                preload="metadata"
                className="w-full h-full object-contain bg-black"
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F8F7F3]/10">
          <div className="min-h-[20px] flex items-center gap-2 text-xs">
            {savedSection === 'intro' && (
              <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Pre-roll intro saved!</span>
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={saving || uploadingIntro || restoringDefaultIntro}
            onClick={() => void handleSaveSection('intro')}
            className="px-5 py-2.5 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {savingSection === 'intro' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {savingSection === 'intro' ? 'Saving...' : 'Save Pre-Roll Intro'}
            </span>
          </button>
        </div>
      </div>

      {/* Website Maintenance Mode */}
      <div className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#F8F7F3]/10 pb-4">
          <AdminSectionHeader
            icon={Wrench}
            accent={maintenanceMode ? 'rose' : 'neutral'}
            eyebrow="Site Lock"
            title="Website Maintenance Mode"
            description="Temporarily lock public streaming access with a maintenance screen. Verified admins and #/admin always remain accessible."
          />

          <label
            className={`inline-flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2 rounded-xl border ${
              maintenanceMode
                ? 'bg-[#FF3B4E]/20 border-[#FF3B4E]/55 text-[#F8F7F3]'
                : 'glass-control text-[#CDD2E1]'
            }`}
          >
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
              className="w-4 h-4 accent-[#FF3B4E] cursor-pointer"
            />
            <span className="text-xs font-bold">
              {maintenanceMode ? 'Maintenance Mode ON' : 'Site Online'}
            </span>
          </label>
        </div>

        {maintenanceMode && (
          <div className="rounded-xl bg-[#FF3B4E]/15 border border-[#FF3B4E]/40 px-4 py-3 flex items-center gap-2.5 text-xs text-[#FF9AA6]">
            <AlertOctagon className="w-4 h-4 shrink-0" />
            <span>
              Non-admin visitors will immediately see the maintenance screen below once you click Save Maintenance Settings.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CDD2E1]">Maintenance Headline</span>
            <input
              type="text"
              maxLength={120}
              value={maintenanceTitle}
              onChange={(e) => setMaintenanceTitle(e.target.value)}
              placeholder="Scheduled Maintenance"
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CDD2E1]">
              Estimated Return / ETA (optional)
            </span>
            <input
              type="text"
              maxLength={80}
              value={maintenanceEta}
              onChange={(e) => setMaintenanceEta(e.target.value)}
              placeholder="e.g. Back online at 21:00 GMT"
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CDD2E1]">
              Scheduled Start Date & Time (Optional)
            </span>
            <input
              type="datetime-local"
              value={maintenanceStartsAt}
              onChange={(e) => setMaintenanceStartsAt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] bg-[#111320]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#CDD2E1]">
              Scheduled End Date & Time (Optional)
            </span>
            <input
              type="datetime-local"
              value={maintenanceEndsAt}
              onChange={(e) => setMaintenanceEndsAt(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] bg-[#111320]"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-[#CDD2E1]">Visitor Message</span>
          <textarea
            rows={3}
            maxLength={600}
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
            placeholder="Explain why the site is temporarily down..."
            className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#FF3B4E] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599]"
          />
        </label>

        {(savedSection === 'maintenance' || savedSection === 'all') && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-2.5 text-xs text-emerald-200 font-medium"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              {savedSection === 'all'
                ? 'All site settings saved!'
                : 'Maintenance settings saved!'}
            </span>
          </div>
        )}

        {(sectionError?.section === 'maintenance' || sectionError?.section === 'all') && (
          <p role="alert" className="text-xs font-medium text-[#FF9AA6]">
            {sectionError.message}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#F8F7F3]/10">
          <div className="flex items-center gap-2 text-xs text-[#A9B0C4]">
            <ShieldAlert className="w-4 h-4 text-[#F8F7F3] shrink-0" />
            <span>Changes sync instantaneously to all connected browsers.</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={saving || uploadingIntro}
              onClick={() => void handleSaveSection('maintenance')}
              className="px-4 py-2.5 rounded-xl glass-control text-xs font-bold text-[#F8F7F3] hover:!border-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {savingSection === 'maintenance' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-3.5 h-3.5 text-[#F8F7F3]" aria-hidden="true" />
              )}
              <span>
                {savingSection === 'maintenance' ? 'Saving...' : 'Save Maintenance'}
              </span>
            </button>

            <button
              type="submit"
              disabled={saving || uploadingIntro}
              className="px-6 py-2.5 rounded-xl glass-gold text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {savingSection === 'all' ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{savingSection === 'all' ? 'Saving All...' : 'Save All Site Settings'}</span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
