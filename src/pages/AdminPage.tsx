import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Clapperboard,
  Copy,
  Eye,
  EyeOff,
  Film,
  Gavel,
  Inbox,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ScrollText,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trophy,
  Tv,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { AdminAuditLogTab } from '../components/admin/AdminAuditLogTab';
import { AdminAuthGate } from '../components/admin/AdminAuthGate';
import { AdminBackupPlayerTab } from '../components/admin/AdminBackupPlayerTab';
import { AdminBodyCamsTab } from '../components/admin/AdminBodyCamsTab';
import {
  AdminCatalogTab,
  type CatalogJumpRequest,
} from '../components/admin/AdminCatalogTab';
import { AdminChartsAnalyticsTab } from '../components/admin/AdminChartsAnalyticsTab';
import {
  AdminCommandPalette,
  type CommandPaletteAction,
  type CommandPaletteNavItem,
} from '../components/admin/AdminCommandPalette';
import { AdminFeaturedFilmsTab } from '../components/admin/AdminFeaturedFilmsTab';
import { AdminFeedbackTab } from '../components/admin/AdminFeedbackTab';
import { AdminLiveAnalyticsTab } from '../components/admin/AdminLiveAnalyticsTab';
import { AdminLiveRoomTab } from '../components/admin/AdminLiveRoomTab';
import { AdminMaintenanceTab } from '../components/admin/AdminMaintenanceTab';
import { AdminMarathonsTab } from '../components/admin/AdminMarathonsTab';
import { AdminMessagesTab } from '../components/admin/AdminMessagesTab';
import { AdminModerationTab } from '../components/admin/AdminModerationTab';
import { AdminSiteControlsTab } from '../components/admin/AdminSiteControlsTab';
import { AdminStreamReportsTab } from '../components/admin/AdminStreamReportsTab';
import {
  AdminIconTile,
  AdminPill,
  AdminSparkline,
  AdminStatCard,
} from '../components/admin/AdminUI';
import { AdminUsersTab } from '../components/admin/AdminUsersTab';
import { AdminUserDrawer } from '../components/admin/AdminUserDrawer';
import { SendDmModal, type DmComposerContext } from '../components/admin/SendDmModal';
import { useAdmin } from '../context/AdminContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import {
  addFeaturedFilmInFirestore,
  closeWatchPartyRoomAdmin,
  deleteAdminSentMessageFromFirestore,
  deleteFeaturedFilmFromFirestore,
  deleteFeedbackFromFirestore,
  deleteStreamReportFromFirestore,
  fetchAdminAuditLogFromFirestore,
  fetchAdminFeedbackFromFirestore,
  fetchAdminLiveTelemetry,
  fetchAdminSentMessagesFromFirestore,
  fetchAdminUidsFromFirestore,
  fetchAdminUsersFromFirestore,
  fetchStreamReportsFromFirestore,
  fetchTopWatchedMediaFromFirestore,
  fetchTotalRegisteredUsersCount,
  saveBackupPlayerOverrideInFirestore,
  saveSiteConfigInFirestore,
  updateFeaturedFilmInFirestore,
  updateFeedbackStatusInFirestore,
  updateStreamReportStatusInFirestore,
} from '../services/firebaseAdmin';
import { fetchAllCommentsForModeration } from '../services/firebaseComments';
import { getTmdbPosterUrl } from '../services/tmdb';
import { formatUkDateTime, formatUkNumber, formatUkTime } from '../utils/ukFormat';
import type {
  AdminAuditLogEntry,
  AdminLiveTelemetryResponse,
  AdminModerationComment,
  AdminSentMessageItem,
  AdminUserSummary,
  FeaturedFilmItem,
  FeedbackStatus,
  FeedbackSubmission,
  MediaWatchStatItem,
  SiteConfig,
  StreamReportItem,
  StreamReportStatus,
  TelemetrySnapshot,
} from '../types/admin';
import type { MediaKind } from '../types/tmdb';

interface AdminPageProps {
  onWatchCatalog: (mediaType: MediaKind, tmdbId: number, season?: number, episode?: number) => void;
  onSelectCatalogDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatchCustom: (customId: string) => void;
  onOpenKeysConsole: (targetUid?: string) => void;
  onBackToSite: () => void;
  onOpenLiveRoom: () => void;
  onOpenMarathons: () => void;
}

type AdminTab =
  | 'overview'
  | 'analytics'
  | 'charts'
  | 'reports'
  | 'backup'
  | 'featured'
  | 'live'
  | 'marathons'
  | 'bodycams'
  | 'site'
  | 'maintenance'
  | 'inbox'
  | 'messages'
  | 'moderation'
  | 'audit'
  | 'catalog'
  | 'users';

type NavIcon = React.ComponentType<{ className?: string }>;

const SECTION_META: Record<
  AdminTab,
  { label: string; description: string; icon: NavIcon }
> = {
  overview: {
    label: 'Overview',
    description: 'The live pulse of LIDLFLIX and everything that needs your attention.',
    icon: LayoutDashboard,
  },
  analytics: {
    label: 'Live & Popular',
    description: 'Who is watching right now, plus the most-played films and TV shows.',
    icon: Activity,
  },
  charts: {
    label: 'Analytics Charts',
    description: 'Session activity, streaming share, and catalogue trends over time.',
    icon: BarChart3,
  },
  reports: {
    label: 'Stream Reports',
    description: 'Broken streams reported by viewers — triage, enable backup player, reply.',
    icon: AlertTriangle,
  },
  backup: {
    label: 'Backup Player',
    description: 'Per-title and per-episode fallback player overrides.',
    icon: Server,
  },
  featured: {
    label: 'Featured Films',
    description: 'Curate the homepage hero spotlight and featured rail.',
    icon: Sparkles,
  },
  live: {
    label: 'Live Channels',
    description: 'Run 24/7 rooms, movie marathons, and scheduled live screenings.',
    icon: Radio,
  },
  marathons: {
    label: 'Movie Marathons',
    description: 'Build custom film universes that autoplay back-to-back on the Movie Marathon page.',
    icon: Clapperboard,
  },
  bodycams: {
    label: 'Body Cams',
    description: 'Manage Body Cams channels, tags, and visibility.',
    icon: ShieldAlert,
  },
  site: {
    label: 'Site & Alerts',
    description: 'Announcements, pre-roll intro, maintenance and global site controls.',
    icon: Megaphone,
  },
  maintenance: {
    label: 'Maintenance',
    description: 'Schedule downtime windows and notify waiting visitors.',
    icon: Wrench,
  },
  inbox: {
    label: 'Requests & Feedback',
    description: 'Title requests and feedback sent in by the LIDLFLIX community.',
    icon: Inbox,
  },
  messages: {
    label: 'Direct Messages',
    description: 'History of replies sent to viewers from the admin console.',
    icon: MessageSquare,
  },
  moderation: {
    label: 'Comment Moderation',
    description: 'Review and remove viewer comments across every title and episode.',
    icon: Gavel,
  },
  audit: {
    label: 'Activity Log',
    description: 'Audit trail of every admin action — actor, action, target and timestamp.',
    icon: ScrollText,
  },
  catalog: {
    label: 'Movies & TV',
    description: 'Add titles via TMDB search or publish a custom stream link.',
    icon: Film,
  },
  users: {
    label: 'User Accounts',
    description: 'Registered viewers, badges, private themes, and admin access.',
    icon: Users,
  },
};

function formatDate(ms: number): string {
  return formatUkDateTime(ms, { fallback: '' });
}

interface LiveAdminAlert {
  id: string;
  kind: 'report' | 'feedback';
  title: string;
  message: string;
  tab: AdminTab;
}

function getHiddenDashboardUrl(): string {
  if (typeof window === 'undefined') return '#/admin';
  return `${window.location.origin}${window.location.pathname}#/admin`;
}

export function AdminPage({
  onWatchCatalog,
  onSelectCatalogDetails,
  onWatchCustom,
  onOpenKeysConsole,
  onBackToSite,
  onOpenLiveRoom,
  onOpenMarathons,
}: AdminPageProps) {
  const {
    adminUser,
    isAdminAuthenticated,
    isSiteOwner,
    adminDay1Preview,
    toggleAdminDay1Preview,
    clearAdminSession,
    customCatalog,
    refreshCustomCatalog,
  } = useAdmin();

  const {
    siteConfig,
    featuredFilms,
    refreshFeaturedFilms,
    backupOverrides,
    backupOverridesMap,
  } = useSiteConfig();

  // Shell state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [copiedLink, setCopiedLink] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<number | null>(null);
  const [catalogJump, setCatalogJump] = useState<CatalogJumpRequest | null>(null);

  // Comment moderation, audit log & User 360 drawer
  const [moderationComments, setModerationComments] = useState<AdminModerationComment[]>([]);
  const [auditLog, setAuditLog] = useState<AdminAuditLogEntry[]>([]);
  const [drawerUserId, setDrawerUserId] = useState<string | null>(null);

  // Inbox, reports & messaging state
  const [feedbackList, setFeedbackList] = useState<FeedbackSubmission[]>([]);
  const [streamReports, setStreamReports] = useState<StreamReportItem[]>([]);
  const [sentMessages, setSentMessages] = useState<AdminSentMessageItem[]>([]);
  const [dmModalOpen, setDmModalOpen] = useState(false);
  const [dmContext, setDmContext] = useState<DmComposerContext | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [confirmDeleteFeedbackId, setConfirmDeleteFeedbackId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState('');
  const [actionError, setActionError] = useState('');

  // Live telemetry & analytics state
  const [liveTelemetry, setLiveTelemetry] = useState<AdminLiveTelemetryResponse | null>(null);
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetrySnapshot[]>([]);
  const [telemetryLoading, setTelemetryLoading] = useState(false);
  const [autoRefreshTelemetry, setAutoRefreshTelemetry] = useState(true);
  const [topMovies, setTopMovies] = useState<MediaWatchStatItem[]>([]);
  const [topShows, setTopShows] = useState<MediaWatchStatItem[]>([]);

  // Users state (list lives here so Overview, nav counts and the Users tab share it)
  const [totalRegisteredUsers, setTotalRegisteredUsers] = useState<number | null>(null);
  const [usersList, setUsersList] = useState<AdminUserSummary[]>([]);
  const [adminUids, setAdminUids] = useState<Set<string>>(() => new Set());

  // Live alerts (new stream reports & feedback while the dashboard is open)
  const [liveAlerts, setLiveAlerts] = useState<LiveAdminAlert[]>([]);
  const [alertSoundEnabled, setAlertSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('lidlflix_admin_alert_sound') !== 'off';
    } catch {
      return true;
    }
  });
  const knownAlertIdsRef = useRef<Set<string>>(new Set());
  const alertsInitializedRef = useRef(false);

  const goToTab = useCallback((tab: AdminTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  }, []);

  const handleAuthError = useCallback((err: unknown) => {
    setActionError(err instanceof Error ? err.message : 'Admin request failed.');
  }, []);

  const playAlertChime = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      const ctx = new AudioCtor();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.34);
      window.setTimeout(() => void ctx.close().catch(() => {}), 600);
    } catch {
      // Non-fatal — audio may be blocked until the admin interacts with the page
    }
  }, []);

  const loadTelemetry = useCallback(async () => {
    if (!isAdminAuthenticated) return;
    setTelemetryLoading(true);
    try {
      const data = await fetchAdminLiveTelemetry();
      setLiveTelemetry(data);
      const ts = data.serverTimeMs || Date.now();
      const snap: TelemetrySnapshot = {
        timestampMs: ts,
        timeLabel: formatUkTime(ts),
        activeViewers: data.activeViewersCount,
        activeStreaming: data.activeWatchingCount,
        activeRooms: data.activeRooms.length,
      };
      setTelemetryHistory((prev) => [...prev, snap].slice(-24));
    } catch {
      // Non-fatal if server restarted mid-poll
    } finally {
      setTelemetryLoading(false);
    }
  }, [isAdminAuthenticated]);

  const loadDashboardData = useCallback(async () => {
    if (!isAdminAuthenticated) return;
    setDashboardLoading(true);
    setActionError('');
    try {
      const [
        items,
        users,
        exactUserCount,
        reports,
        moviesLeaderboard,
        showsLeaderboard,
        sentDmHistory,
        adminUidList,
        auditEntries,
        moderation,
      ] = await Promise.all([
        fetchAdminFeedbackFromFirestore(),
        fetchAdminUsersFromFirestore(),
        fetchTotalRegisteredUsersCount(),
        fetchStreamReportsFromFirestore(),
        fetchTopWatchedMediaFromFirestore('movie', 12),
        fetchTopWatchedMediaFromFirestore('tv', 12),
        fetchAdminSentMessagesFromFirestore(),
        isSiteOwner ? fetchAdminUidsFromFirestore().catch(() => []) : Promise.resolve([]),
        fetchAdminAuditLogFromFirestore().catch(() => []),
        fetchAllCommentsForModeration().catch(() => []),
        refreshCustomCatalog(),
        refreshFeaturedFilms(),
        loadTelemetry(),
      ]);
      setFeedbackList(items);
      setUsersList(users);
      setTotalRegisteredUsers(exactUserCount);
      setStreamReports(reports);
      setModerationComments(moderation);
      setAuditLog(auditEntries);
      setTopMovies(moviesLeaderboard);
      setTopShows(showsLeaderboard);
      setSentMessages(sentDmHistory);
      if (isSiteOwner) {
        setAdminUids(new Set(adminUidList));
      } else {
        setAdminUids(new Set());
      }
      reports.forEach((r) => knownAlertIdsRef.current.add(`report_${r.id}`));
      items.forEach((f) => knownAlertIdsRef.current.add(`feedback_${f.id}`));
      alertsInitializedRef.current = true;
      setLastRefreshedAt(Date.now());
    } catch (err) {
      handleAuthError(err);
    } finally {
      setDashboardLoading(false);
    }
  }, [
    handleAuthError,
    isAdminAuthenticated,
    isSiteOwner,
    loadTelemetry,
    refreshCustomCatalog,
    refreshFeaturedFilms,
  ]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      void loadDashboardData();
    }
  }, [isAdminAuthenticated, loadDashboardData]);

  useEffect(() => {
    if (!isAdminAuthenticated || !autoRefreshTelemetry) return;
    const timer = window.setInterval(() => {
      void loadTelemetry();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [autoRefreshTelemetry, isAdminAuthenticated, loadTelemetry]);

  // Persist the live alert sound preference
  useEffect(() => {
    try {
      window.localStorage.setItem('lidlflix_admin_alert_sound', alertSoundEnabled ? 'on' : 'off');
    } catch {
      // Non-fatal
    }
  }, [alertSoundEnabled]);

  // Poll for brand-new stream reports & feedback while the dashboard is open
  const pollForLiveAlerts = useCallback(async () => {
    if (!isAdminAuthenticated) return;
    try {
      const [reports, items] = await Promise.all([
        fetchStreamReportsFromFirestore(),
        fetchAdminFeedbackFromFirestore(),
      ]);
      setStreamReports(reports);
      setFeedbackList(items);
      if (!alertsInitializedRef.current) {
        alertsInitializedRef.current = true;
        reports.forEach((r) => knownAlertIdsRef.current.add(`report_${r.id}`));
        items.forEach((f) => knownAlertIdsRef.current.add(`feedback_${f.id}`));
        return;
      }
      const fresh: LiveAdminAlert[] = [];
      reports.forEach((r) => {
        const key = `report_${r.id}`;
        if (!knownAlertIdsRef.current.has(key)) {
          knownAlertIdsRef.current.add(key);
          fresh.push({
            id: key,
            kind: 'report',
            title: 'New stream report',
            message: `${r.reporterName} reported "${r.title}" · Server ${r.serverId}`,
            tab: 'reports',
          });
        }
      });
      items.forEach((f) => {
        const key = `feedback_${f.id}`;
        if (!knownAlertIdsRef.current.has(key)) {
          knownAlertIdsRef.current.add(key);
          fresh.push({
            id: key,
            kind: 'feedback',
            title: 'New feedback / request',
            message: `${f.name} · ${f.topic}: ${f.message.slice(0, 80)}${f.message.length > 80 ? '…' : ''}`,
            tab: 'inbox',
          });
        }
      });
      if (fresh.length > 0) {
        setLiveAlerts((prev) => [...fresh, ...prev].slice(0, 5));
        if (alertSoundEnabled) playAlertChime();
        fresh.forEach((alert) => {
          window.setTimeout(() => {
            setLiveAlerts((prev) => prev.filter((a) => a.id !== alert.id));
          }, 10_000);
        });
      }
    } catch {
      // Non-fatal — the next poll retries
    }
  }, [alertSoundEnabled, isAdminAuthenticated, playAlertChime]);

  useEffect(() => {
    if (!isAdminAuthenticated) return;
    const timer = window.setInterval(() => {
      void pollForLiveAlerts();
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [isAdminAuthenticated, pollForLiveAlerts]);

  // Refresh the audit log and moderation queue whenever their tabs are opened
  useEffect(() => {
    if (!isAdminAuthenticated || activeTab !== 'audit') return;
    let cancelled = false;
    void fetchAdminAuditLogFromFirestore()
      .then((entries) => {
        if (!cancelled) setAuditLog(entries);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab, isAdminAuthenticated]);

  useEffect(() => {
    if (!isAdminAuthenticated || activeTab !== 'moderation') return;
    let cancelled = false;
    void fetchAllCommentsForModeration()
      .then((items) => {
        if (!cancelled) setModerationComments(items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab, isAdminAuthenticated]);

  // Auto-dismiss success banners after a few seconds
  useEffect(() => {
    if (!actionBanner) return;
    const timer = window.setTimeout(() => setActionBanner(''), 6000);
    return () => window.clearTimeout(timer);
  }, [actionBanner]);

  // Global shortcuts: Ctrl/Cmd+K opens the command palette, Esc closes the mobile drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setMobileNavOpen((prev) => (prev ? false : prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCopyHiddenLink = async () => {
    const url = getHiddenDashboardUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setActionBanner(`Direct admin dashboard URL: ${url}`);
    }
  };

  const handleToggleFeedbackStatus = async (entry: FeedbackSubmission) => {
    setActionError('');
    const nextStatus: FeedbackStatus = entry.status === 'added' ? 'pending' : 'added';
    try {
      const updated = await updateFeedbackStatusInFirestore(entry.id, nextStatus);
      setFeedbackList((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setActionBanner(
        nextStatus === 'added'
          ? `Marked request from ${entry.name} as Added.`
          : `Moved request from ${entry.name} back to Pending.`
      );
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    setActionError('');
    try {
      await deleteFeedbackFromFirestore(id);
      setFeedbackList((prev) => prev.filter((f) => f.id !== id));
      setConfirmDeleteFeedbackId(null);
      setActionBanner('Feedback entry deleted.');
    } catch (err) {
      handleAuthError(err);
    }
  };

  const openDmComposer = (ctx: DmComposerContext) => {
    setDmContext(ctx);
    setDmModalOpen(true);
  };

  const handleMessageFromFeedback = (entry: FeedbackSubmission) => {
    openDmComposer({
      defaultTemplateId:
        entry.topic === 'Title Request'
          ? 'request_added'
          : entry.topic === 'Video Not Playing'
            ? 'stream_sorted'
            : 'custom',
    });
  };

  const handleFindFromRequest = (entry: FeedbackSubmission) => {
    const cleanHint = entry.message
      .replace(/please add|can you add|could you add|add movie|add show/gi, '')
      .replace(/[^\w\s:'-]/g, ' ')
      .trim()
      .slice(0, 60);
    setCatalogJump({ query: cleanHint, nonce: Date.now() });
    goToTab('catalog');
  };

  const handleUserPatched = (userId: string, patch: Partial<AdminUserSummary>) => {
    setUsersList((prev) => prev.map((u) => (u.id === userId ? { ...u, ...patch } : u)));
  };

  const handleUserDeleted = (userId: string) => {
    setUsersList((prev) => prev.filter((u) => u.id !== userId));
    setTotalRegisteredUsers((prev) =>
      typeof prev === 'number' ? Math.max(0, prev - 1) : prev
    );
    setDrawerUserId((prev) => (prev === userId ? null : prev));
  };

  const handleAdminUidAdded = (uid: string) => {
    setAdminUids((prev) => {
      const next = new Set(prev);
      next.add(uid);
      return next;
    });
  };

  const handleAdminUidRemoved = (uid: string) => {
    setAdminUids((prev) => {
      const next = new Set(prev);
      next.delete(uid);
      return next;
    });
  };

  const handleCloseWatchPartyRoom = async (code: string) => {
    setActionError('');
    try {
      await closeWatchPartyRoomAdmin(code);
      setActionBanner(`Closed Watch Together room ${code}.`);
      await loadTelemetry();
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleUpdateStreamReportStatus = async (id: string, status: StreamReportStatus) => {
    setActionError('');
    try {
      await updateStreamReportStatusInFirestore(id, status);
      setStreamReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      setActionBanner(
        status === 'resolved' ? 'Stream report marked as resolved.' : 'Stream report reopened.'
      );
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleDeleteStreamReport = async (id: string) => {
    setActionError('');
    try {
      await deleteStreamReportFromFirestore(id);
      setStreamReports((prev) => prev.filter((r) => r.id !== id));
      setActionBanner('Stream report deleted.');
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleToggleBackupFromReport = async (
    report: StreamReportItem,
    nextEnabled: boolean,
    fullSeason = false
  ) => {
    setActionError('');
    try {
      const useFullSeason = report.mediaType === 'tv' && fullSeason;
      await saveBackupPlayerOverrideInFirestore({
        mediaType: report.mediaType,
        tmdbId: report.tmdbId,
        seasonNumber: report.mediaType === 'tv' ? report.seasonNumber : 0,
        episodeNumber: report.mediaType === 'tv' ? (useFullSeason ? 0 : report.episodeNumber) : 0,
        title: report.title,
        posterPath: '',
        enabled: nextEnabled,
        note: report.errorSummary.slice(0, 240),
      });
      const epTag =
        report.mediaType === 'tv'
          ? useFullSeason
            ? ` (Full Season ${report.seasonNumber})`
            : ` S${String(report.seasonNumber).padStart(2, '0')}E${String(report.episodeNumber).padStart(2, '0')}`
          : '';
      setActionBanner(
        nextEnabled
          ? `Backup player enabled for "${report.title}"${epTag}.`
          : `Backup player disabled for "${report.title}"${epTag} (reverted to primary player).`
      );
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleMessageReporter = (report: StreamReportItem) => {
    const epTag =
      report.mediaType === 'tv' && report.seasonNumber >= 1
        ? report.episodeNumber >= 1
          ? `S${String(report.seasonNumber).padStart(2, '0')}E${String(report.episodeNumber).padStart(2, '0')}`
          : `Season ${report.seasonNumber}`
        : undefined;
    openDmComposer({
      recipientUid: report.reporterUid,
      recipientDisplayName: report.reporterName,
      relatedTitle: [report.title, epTag].filter(Boolean).join(' '),
      episodeTag: epTag,
      defaultTemplateId: epTag ? 'episode_sorted' : 'stream_sorted',
      reportIdToResolve: report.status === 'open' ? report.id : undefined,
      lockRecipient: true,
    });
  };

  const handleDmSent = async (sent: AdminSentMessageItem, resolvedReportId?: string) => {
    setSentMessages((prev) => [sent, ...prev.filter((m) => m.id !== sent.id)]);
    if (resolvedReportId) {
      try {
        await updateStreamReportStatusInFirestore(resolvedReportId, 'resolved');
        setStreamReports((prev) =>
          prev.map((r) => (r.id === resolvedReportId ? { ...r, status: 'resolved' } : r))
        );
      } catch (err) {
        handleAuthError(err);
      }
    }
    setActionBanner(
      resolvedReportId
        ? `Message sent to @${sent.recipientUsername} and report marked as resolved.`
        : `Message sent to @${sent.recipientUsername}.`
    );
  };

  const handleDeleteSentMessage = async (msg: AdminSentMessageItem) => {
    setActionError('');
    try {
      await deleteAdminSentMessageFromFirestore(msg);
      setSentMessages((prev) => prev.filter((m) => m.id !== msg.id));
      setActionBanner('Direct message deleted.');
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleAddFeaturedFilm = async (input: {
    mediaType: 'movie' | 'tv';
    tmdbId: number;
    customId?: string;
    title: string;
    year: string;
    overview: string;
    posterUrl: string;
    backdropUrl: string;
    voteAverage: number;
    spotlight?: boolean;
    order?: number;
  }) => {
    setActionError('');
    try {
      const added = await addFeaturedFilmInFirestore(input);
      await refreshFeaturedFilms();
      setActionBanner(`Featured "${added.title}" on the LIDLFLIX Homepage.`);
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleUpdateFeaturedFilm = async (
    item: FeaturedFilmItem,
    patch: { spotlight?: boolean; order?: number }
  ) => {
    setActionError('');
    try {
      await updateFeaturedFilmInFirestore(item, patch);
      await refreshFeaturedFilms();
      setActionBanner(`Updated homepage spotlight settings for "${item.title}".`);
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleDeleteFeaturedFilm = async (id: string) => {
    setActionError('');
    try {
      await deleteFeaturedFilmFromFirestore(id);
      await refreshFeaturedFilms();
      setActionBanner('Removed film from Homepage Featured list.');
    } catch (err) {
      handleAuthError(err);
    }
  };

  const handleSaveSiteConfig = async (next: Omit<SiteConfig, 'id' | 'updatedAtMs'>) => {
    setActionError('');
    try {
      await saveSiteConfigInFirestore(next);
      setActionBanner(
        next.maintenanceMode
          ? 'Site settings saved — Maintenance Mode is now ACTIVE for non-admin visitors.'
          : next.announcementEnabled
            ? 'Site settings saved — Announcement banner is live across LIDLFLIX.'
            : 'Site settings saved.'
      );
    } catch (err) {
      handleAuthError(err);
      throw err;
    }
  };

  const pendingCount = useMemo(
    () => feedbackList.filter((f) => f.status === 'pending').length,
    [feedbackList]
  );

  const openReportsCount = useMemo(
    () => streamReports.filter((r) => r.status === 'open').length,
    [streamReports]
  );

  const suspendedUsersCount = useMemo(
    () => usersList.filter((u) => u.suspended).length,
    [usersList]
  );

  const verifiedUsersCount = useMemo(
    () => usersList.filter((u) => u.verified).length,
    [usersList]
  );

  const displayedTotalUsers = totalRegisteredUsers ?? usersList.length;

  const drawerUser = useMemo(
    () => (drawerUserId ? usersList.find((u) => u.id === drawerUserId) ?? null : null),
    [drawerUserId, usersList]
  );

  const moderationTitleLookup = useMemo(() => {
    const lookup: Record<string, string> = {};
    for (const item of customCatalog) {
      lookup[`custom_${item.id}`] = item.title;
      if (item.id.startsWith('custom_')) lookup[item.id] = item.title;
      if (item.source === 'catalog' && item.tmdbId) {
        lookup[`${item.mediaType}_${item.tmdbId}`] = item.title;
      }
    }
    for (const film of featuredFilms) {
      const key = `${film.mediaType}_${film.tmdbId}`;
      if (!lookup[key]) lookup[key] = film.title;
      if (film.customId) {
        const customKey = film.customId.startsWith('custom_')
          ? film.customId
          : `custom_${film.customId}`;
        if (!lookup[customKey]) lookup[customKey] = film.title;
      }
    }
    return lookup;
  }, [customCatalog, featuredFilms]);

  // Locked View (Private Hidden Dashboard Sign-In via Firebase Auth)
  if (!isAdminAuthenticated) {
    return (
      <AdminAuthGate
        eyebrow="LIDLFLIX Private Dashboard"
        title="Admin Dashboard Sign In"
        onBackToSite={onBackToSite}
      />
    );
  }

  const activeMeta = SECTION_META[activeTab];
  const liveViewers = liveTelemetry?.activeViewersCount ?? 0;
  const liveStreaming = liveTelemetry?.activeWatchingCount ?? 0;
  const liveRooms = liveTelemetry?.activeRooms.length ?? 0;
  const viewerHistory = telemetryHistory.map((s) => s.activeViewers);
  const spotlightCount = featuredFilms.filter((f) => f.spotlight).length;
  const requireAccessKey = siteConfig.requireAccessKey ?? true;
  const lastRefreshedLabel = lastRefreshedAt ? formatUkTime(lastRefreshedAt) : null;
  const adminDisplayName =
    adminUser?.displayName || adminUser?.email?.split('@')[0] || 'Admin';
  const adminEmail = adminUser?.email || 'Signed-in admin';
  const adminInitial = adminDisplayName.slice(0, 1).toUpperCase();
  const hourNow = new Date().getHours();
  const greeting =
    hourNow < 12 ? 'Good morning' : hourNow < 18 ? 'Good afternoon' : 'Good evening';
  const posterFor = (stat: MediaWatchStatItem): string =>
    stat.posterPath ? getTmdbPosterUrl(stat.posterPath, 'w185') : '';

  type NavItem = {
    id: AdminTab;
    label: string;
    icon: NavIcon;
    count?: number;
  };

  const navGroups: Array<{ title: string; items: NavItem[] }> = [
    {
      title: 'Monitor',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        {
          id: 'analytics',
          label: 'Live & Popular',
          icon: Activity,
          count: liveTelemetry?.activeViewersCount,
        },
        { id: 'charts', label: 'Analytics Charts', icon: BarChart3 },
        { id: 'reports', label: 'Stream Reports', icon: AlertTriangle, count: openReportsCount },
      ],
    },
    {
      title: 'Catalogue',
      items: [
        { id: 'featured', label: 'Featured Films', icon: Sparkles, count: featuredFilms.length },
        { id: 'live', label: 'Live Channels', icon: Radio },
        { id: 'marathons', label: 'Movie Marathons', icon: Clapperboard },
        { id: 'catalog', label: 'Movies & TV', icon: Film, count: customCatalog.length },
        { id: 'bodycams', label: 'Body Cams', icon: ShieldAlert },
        {
          id: 'backup',
          label: 'Backup Player',
          icon: Server,
          count: backupOverrides.filter((o) => o.enabled).length,
        },
      ],
    },
    {
      title: 'Community',
      items: [
        { id: 'users', label: 'User Accounts', icon: Users, count: displayedTotalUsers },
        { id: 'inbox', label: 'Requests & Feedback', icon: Inbox, count: feedbackList.length },
        { id: 'messages', label: 'Direct Messages', icon: MessageSquare, count: sentMessages.length },
        {
          id: 'moderation',
          label: 'Comment Moderation',
          icon: Gavel,
          count: moderationComments.length,
        },
      ],
    },
    {
      title: 'Site',
      items: [
        { id: 'site', label: 'Site & Alerts', icon: Megaphone },
        { id: 'maintenance', label: 'Maintenance', icon: Wrench },
        { id: 'audit', label: 'Activity Log', icon: ScrollText, count: auditLog.length },
      ],
    },
  ];

  const paletteNavItems: CommandPaletteNavItem[] = navGroups.flatMap((group) =>
    group.items.map((item) => ({ ...item, group: group.title }))
  );

  const paletteActions: CommandPaletteAction[] = [
    {
      id: 'refresh',
      label: 'Refresh all dashboard data',
      description: 'Reload inbox, users, reports, telemetry and site config',
      icon: RefreshCw,
      keywords: 'reload sync',
      onRun: () => void loadDashboardData(),
    },
    {
      id: 'new_dm',
      label: 'Compose new direct message',
      description: 'Send a DM to a registered viewer',
      icon: MessageSquare,
      keywords: 'message inbox dm',
      onRun: () => openDmComposer({ defaultTemplateId: 'stream_sorted' }),
    },
    {
      id: 'keys',
      label: 'Open Access Keys console',
      description: 'Generate or manage timed and lifetime keys',
      icon: KeyRound,
      keywords: 'access key pass lifetime',
      onRun: () => onOpenKeysConsole(),
    },
    {
      id: 'day1',
      label: adminDay1Preview ? 'Exit Day 1 theme preview' : 'Preview Day 1 theme',
      description: 'Toggle the Day 1 Celestial Gold theme for this browser tab',
      icon: Eye,
      keywords: 'theme gold preview',
      onRun: toggleAdminDay1Preview,
    },
    {
      id: 'copy_link',
      label: 'Copy private admin link',
      description: 'Copy the hidden #/admin URL to the clipboard',
      icon: Copy,
      keywords: 'share url',
      onRun: () => void handleCopyHiddenLink(),
    },
    {
      id: 'custom_link',
      label: 'Publish a custom stream link',
      description: 'Open Movies & TV in Custom Stream Link mode',
      icon: Film,
      keywords: 'catalogue catalog add title',
      onRun: () => goToTab('catalog'),
    },
  ];

  const paletteUserActions: CommandPaletteAction[] = usersList.slice(0, 80).map((u) => ({
    id: `user_${u.id}`,
    label: u.displayName || u.username,
    description: `@${u.username} · ${
      u.suspended ? 'Suspended' : u.verified ? 'Verified' : 'Viewer'
    } · Account 360`,
    icon: Users,
    keywords: `${u.username} ${u.displayName} ${u.id} account 360 user`,
    group: 'Accounts',
    searchOnly: true,
    onRun: () => {
      goToTab('users');
      setDrawerUserId(u.id);
    },
  }));

  const paletteCatalogActions: CommandPaletteAction[] = customCatalog
    .slice(0, 80)
    .map((item) => ({
      id: `catalog_${item.id}`,
      label: item.title,
      description: `${item.mediaType === 'tv' ? 'TV Show' : 'Movie'}${
        item.year ? ` · ${item.year}` : ''
      } · ${item.source === 'custom' ? 'Custom stream' : 'TMDB catalogue'}`,
      icon: item.mediaType === 'tv' ? Tv : Film,
      keywords: `${item.title} ${item.genre} ${item.year} catalogue catalog title`,
      group: 'Catalogue',
      searchOnly: true,
      onRun: () => {
        setCatalogJump({ query: item.title, nonce: Date.now() });
        goToTab('catalog');
      },
    }));

  const paletteAllActions: CommandPaletteAction[] = [
    ...paletteActions,
    ...paletteUserActions,
    ...paletteCatalogActions,
  ];

  const renderSidebarBody = (onNavigate?: () => void) => (
    <>
      <div className="p-5 space-y-5 flex-1 min-h-0 overflow-y-auto admin-scroll">
        {/* Brand + close button (drawer only) */}
        <div className="flex items-start justify-between gap-3">
          <div className="relative inline-flex items-center mt-1.5">
            {siteConfig.holidayThemeEnabled && (
              <span
                className="absolute -top-3.5 -left-2.5 text-lg select-none pointer-events-none z-20 transform -rotate-12"
                aria-hidden="true"
              >
                🎅
              </span>
            )}
            <BrandMark size="md" />
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              className="w-9 h-9 rounded-xl glass-control flex items-center justify-center text-[#CDD2E1] hover:text-[#F8F7F3] cursor-pointer shrink-0"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Signed-in admin identity */}
        <div className="glass-control rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-full glass-cobalt flex items-center justify-center font-display text-sm font-extrabold text-[#07080F] shrink-0"
              aria-hidden="true"
            >
              {adminInitial}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#F8F7F3] truncate">{adminDisplayName}</p>
              <p className="text-[11px] font-mono text-[#A9B0C4] truncate">{adminEmail}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <AdminPill tone={isSiteOwner ? 'gold' : 'neutral'}>
              {isSiteOwner ? 'Site Owner' : 'Administrator'}
            </AdminPill>
            <AdminPill tone="success" dot pulse>
              Live
            </AdminPill>
          </div>
        </div>

        {/* Live telemetry widget */}
        <div className="glass-surface rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#A9B0C4]">
              Live right now
            </span>
            <span
              className={`w-2 h-2 rounded-full ${
                autoRefreshTelemetry ? 'bg-emerald-400 animate-pulse' : 'bg-[#7E8599]'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="font-display text-lg font-extrabold text-[#F8F7F3] tabular-nums leading-none">
                {liveViewers}
              </p>
              <p className="text-[10px] text-[#A9B0C4] mt-1">Viewers</p>
            </div>
            <div>
              <p className="font-display text-lg font-extrabold text-[#F8F7F3] tabular-nums leading-none">
                {liveStreaming}
              </p>
              <p className="text-[10px] text-[#A9B0C4] mt-1">Streaming</p>
            </div>
            <div>
              <p className="font-display text-lg font-extrabold text-[#F8F7F3] tabular-nums leading-none">
                {liveRooms}
              </p>
              <p className="text-[10px] text-[#A9B0C4] mt-1">Rooms</p>
            </div>
          </div>
          <AdminSparkline values={viewerHistory} height={30} stroke="#34D399" />
        </div>

        {/* Grouped navigation */}
        <nav className="space-y-4" aria-label="Dashboard sections">
          {navGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-2 text-[10px] font-mono uppercase tracking-[0.18em] text-[#7E8599]">
                {group.title}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      onNavigate?.();
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full px-3 py-2 rounded-xl text-[13px] font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'glass-cobalt text-[#07080F]'
                        : 'text-[#CDD2E1] hover:bg-[#F8F7F3]/10 hover:text-[#F8F7F3]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[#07080F]' : 'text-[#A9B0C4]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums leading-none ${
                          isActive
                            ? 'bg-[#07080F]/15 text-[#07080F]'
                            : item.id === 'reports' && item.count > 0
                              ? 'bg-[#FF3B4E]/20 text-[#FF9AA6]'
                              : 'bg-[#F8F7F3]/10 text-[#CDD2E1]'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Footer actions */}
      <div className="shrink-0 space-y-2 border-t border-[#F8F7F3]/10 p-4">
        <button
          type="button"
          onClick={toggleAdminDay1Preview}
          className={`w-full px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            adminDay1Preview
              ? 'glass-gold text-[#07080F]'
              : 'glass-control text-[#E2B857] hover:!border-[#E2B857]/60'
          }`}
        >
          {adminDay1Preview ? (
            <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">
            {adminDay1Preview ? 'Exit Day 1 Preview' : 'Preview Day 1 Theme'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => onOpenKeysConsole()}
          className="w-full px-3.5 py-2 rounded-xl glass-gold text-xs font-bold text-[#07080F] inline-flex items-center gap-2 cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Access Keys (#/keys)</span>
        </button>
        <button
          type="button"
          onClick={onBackToSite}
          className="w-full px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-[#CDD2E1] inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to LIDLFLIX</span>
        </button>
        <button
          type="button"
          onClick={() => void clearAdminSession()}
          className="w-full px-3.5 py-2 rounded-xl glass-control hover:!border-[#FF3B4E]/70 text-xs font-semibold text-[#FF9AA6] hover:text-[#F8F7F3] inline-flex items-center gap-2 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Lock Admin</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="admin-shell min-h-screen text-[#F8F7F3] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[272px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-[#F8F7F3]/10 admin-sidebar">
        {renderSidebarBody()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation"
        >
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <div className="admin-drawer absolute inset-y-0 left-0 w-[300px] max-w-[86vw] flex flex-col admin-sidebar border-r border-[#F8F7F3]/12">
            {renderSidebarBody(() => setMobileNavOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 glass-bar border-b border-[#F8F7F3]/12">
          <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden w-10 h-10 rounded-xl glass-control flex items-center justify-center text-[#F8F7F3] cursor-pointer shrink-0"
                aria-label="Open dashboard navigation"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="min-w-0">
                <p className="text-[11px] font-mono text-[#A9B0C4] truncate">
                  LIDLFLIX <span aria-hidden="true">/</span> Admin Dashboard{' '}
                  <span aria-hidden="true">/</span>{' '}
                  <span className="text-[#F8F7F3]">{activeMeta.label}</span>
                </p>
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F8F7F3] leading-tight">
                    {activeMeta.label}
                  </h1>
                  {lastRefreshedLabel && (
                    <span className="hidden xl:inline text-[11px] font-mono text-[#7E8599] tabular-nums">
                      Synced {lastRefreshedLabel}
                    </span>
                  )}
                </div>
                <p className="hidden sm:block text-xs text-[#A9B0C4] mt-0.5 truncate">
                  {activeMeta.description}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <span
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl glass-control text-[11px] font-mono text-[#CDD2E1] tabular-nums"
                title="Active viewers right now"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    autoRefreshTelemetry ? 'bg-emerald-400 animate-pulse' : 'bg-[#7E8599]'
                  }`}
                  aria-hidden="true"
                />
                {liveViewers} live
              </span>

              <button
                type="button"
                onClick={() => setAlertSoundEnabled((prev) => !prev)}
                className="min-h-[40px] w-10 rounded-xl glass-control text-[#CDD2E1] hover:text-[#F8F7F3] inline-flex items-center justify-center cursor-pointer"
                title={alertSoundEnabled ? 'Live alert sound: On' : 'Live alert sound: Off'}
                aria-label={
                  alertSoundEnabled ? 'Turn live alert sound off' : 'Turn live alert sound on'
                }
              >
                {alertSoundEnabled ? (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="min-h-[40px] px-3 rounded-xl glass-control text-xs font-semibold text-[#CDD2E1] hover:text-[#F8F7F3] inline-flex items-center gap-2 cursor-pointer"
                aria-label="Open command palette (Ctrl K)"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Quick jump</span>
                <span className="hidden md:inline-flex items-center gap-1">
                  <span className="admin-kbd">Ctrl</span>
                  <span className="admin-kbd">K</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyHiddenLink()}
                className="min-h-[40px] w-10 sm:w-auto sm:px-3.5 rounded-xl glass-control text-xs font-semibold text-[#F8F7F3] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                title="Copy private dashboard link (#/admin)"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span className="hidden sm:inline">Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#F8F7F3]" aria-hidden="true" />
                    <span className="hidden sm:inline">Copy Admin Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void loadDashboardData()}
                disabled={dashboardLoading}
                className="min-h-[40px] w-10 sm:w-auto sm:px-3.5 rounded-xl glass-control text-xs font-semibold text-[#F8F7F3] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                title={
                  lastRefreshedLabel
                    ? `Last synced ${lastRefreshedLabel}`
                    : 'Refresh dashboard data'
                }
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${dashboardLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </div>
        </header>

        <div className="max-w-[1400px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 space-y-6">
          {actionBanner && (
            <div
              role="status"
              className="px-4 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/35 text-sm text-emerald-100 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span className="min-w-0">{actionBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionBanner('')}
                className="text-xs text-emerald-200/80 hover:text-[#F8F7F3] cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="px-4 py-3 rounded-2xl bg-[#FF3B4E]/15 border border-[#FF3B4E]/45 text-sm text-[#FF9AA6] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0">{actionError}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionError('')}
                className="text-xs text-[#F8F7F3] hover:underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          <div key={activeTab} className="admin-rise">
            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <section className="space-y-6">
                {/* Hero welcome + live pulse */}
                <div className="glass-surface rounded-3xl p-5 sm:p-6 relative overflow-hidden">
                  <div
                    className="absolute inset-0 pointer-events-none bg-[radial-gradient(620px_220px_at_0%_0%,rgba(255, 59, 78,0.2),transparent_65%)]"
                    aria-hidden="true"
                  />
                  <div className="relative flex flex-col xl:flex-row xl:items-start justify-between gap-5">
                    <div className="space-y-2.5 min-w-0">
                      <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#A9B0C4]">
                        {greeting} · {formatUkDateTime(Date.now(), { fallback: '' })}
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#F8F7F3] leading-tight">
                        {adminDisplayName}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <AdminPill tone={siteConfig.maintenanceMode ? 'danger' : 'success'} dot>
                          {siteConfig.maintenanceMode ? 'Maintenance ON' : 'Site Online'}
                        </AdminPill>
                        <AdminPill tone={siteConfig.announcementEnabled ? 'info' : 'neutral'} dot>
                          {siteConfig.announcementEnabled
                            ? 'Announcement Live'
                            : 'Announcement Off'}
                        </AdminPill>
                        <AdminPill tone={requireAccessKey ? 'gold' : 'success'} dot>
                          {requireAccessKey
                            ? 'Access Gate: Key Required'
                            : 'Access Gate: Open Public'}
                        </AdminPill>
                        <AdminPill tone={adminDay1Preview ? 'violet' : 'neutral'}>
                          {adminDay1Preview ? 'Day 1 Preview ON' : 'Modern Theme'}
                        </AdminPill>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void loadDashboardData()}
                        disabled={dashboardLoading}
                        className="min-h-[40px] px-4 py-2 rounded-xl glass-cobalt text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${dashboardLoading ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Refresh All</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => goToTab('site')}
                        className="min-h-[40px] px-4 py-2 rounded-xl glass-control text-xs font-bold text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Site &amp; Alerts</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenKeysConsole()}
                        className="min-h-[40px] px-4 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Keys Console</span>
                      </button>
                    </div>
                  </div>

                  <div className="relative mt-5 pt-5 border-t border-[#F8F7F3]/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="relative flex w-2.5 h-2.5 shrink-0" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 animate-ping" />
                        <span className="relative inline-flex rounded-full w-2.5 h-2.5 bg-emerald-400" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#A9B0C4]">
                          Live right now
                        </p>
                        <p className="text-sm sm:text-base font-bold text-[#F8F7F3] tabular-nums">
                          {liveViewers} viewers · {liveStreaming} streaming · {liveRooms}{' '}
                          {liveRooms === 1 ? 'room' : 'rooms'}
                        </p>
                        <p className="text-[11px] text-[#7E8599]">
                          {autoRefreshTelemetry
                            ? 'Telemetry auto-refreshes every 15 seconds.'
                            : 'Auto-refresh paused — use Refresh to pull the latest snapshot.'}
                        </p>
                      </div>
                    </div>

                    <div className="w-full lg:w-[280px] shrink-0">
                      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E8599] mb-1">
                        <span>Viewers trend</span>
                        <span className="tabular-nums">
                          {telemetryHistory.length > 0
                            ? telemetryHistory[telemetryHistory.length - 1].timeLabel
                            : '—'}
                        </span>
                      </div>
                      <AdminSparkline values={viewerHistory} height={44} stroke="#34D399" />
                    </div>
                  </div>
                </div>

                {/* 6 Real-Time KPI Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  <AdminStatCard
                    accent="sky"
                    icon={Users}
                    label="Total Registered Users"
                    value={formatUkNumber(displayedTotalUsers)}
                    hint={`${verifiedUsersCount} verified · ${suspendedUsersCount} suspended`}
                    onClick={() => goToTab('users')}
                  />
                  <AdminStatCard
                    accent="emerald"
                    icon={Activity}
                    label="Currently Active Viewers"
                    value={liveViewers}
                    hint={`${liveStreaming} actively streaming right now`}
                    badge={
                      <AdminPill
                        tone={autoRefreshTelemetry ? 'success' : 'neutral'}
                        dot
                        pulse={autoRefreshTelemetry}
                      >
                        Live
                      </AdminPill>
                    }
                    onClick={() => goToTab('analytics')}
                  />
                  <AdminStatCard
                    accent="violet"
                    icon={Tv}
                    label="Active Watch Together Rooms"
                    value={liveRooms}
                    hint="Live synchronized viewing sessions"
                    onClick={() => goToTab('analytics')}
                  />
                  <AdminStatCard
                    accent="rose"
                    icon={AlertTriangle}
                    label="Open Stream Reports"
                    value={openReportsCount}
                    hint={`${streamReports.length} total stream reports logged`}
                    badge={
                      openReportsCount > 0 ? (
                        <AdminPill tone="danger" dot>
                          Needs triage
                        </AdminPill>
                      ) : undefined
                    }
                    onClick={() => goToTab('reports')}
                  />
                  <AdminStatCard
                    accent="gold"
                    icon={Sparkles}
                    label="Homepage Featured Films"
                    value={featuredFilms.length}
                    hint={`${spotlightCount} in Hero Spotlight`}
                    onClick={() => goToTab('featured')}
                  />
                  <AdminStatCard
                    accent="sky"
                    icon={Inbox}
                    label="Pending Title Requests"
                    value={pendingCount}
                    hint={`${feedbackList.length} total submissions · ${customCatalog.length} catalog additions`}
                    onClick={() => goToTab('inbox')}
                  />
                </div>

                {/* Insights: Top Watched / Recent Reports / Action Centre */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                  {/* Top Watched */}
                  <div className="glass-surface rounded-2xl p-5 space-y-4 flex flex-col">
                    <div className="flex items-center justify-between gap-3 border-b border-[#F8F7F3]/10 pb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AdminIconTile icon={Trophy} accent="gold" size="sm" />
                        <h2 className="font-display text-base font-bold text-[#F8F7F3] truncate">
                          Top Watched
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => goToTab('analytics')}
                        className="text-xs font-semibold text-[#F8F7F3] hover:underline cursor-pointer shrink-0"
                      >
                        Live &amp; Popular
                      </button>
                    </div>

                    {topMovies.length === 0 && topShows.length === 0 ? (
                      <p className="text-xs text-[#A9B0C4] py-2 leading-relaxed">
                        Playback rankings populate automatically as viewers watch films and TV
                        episodes.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {topMovies.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#7E8599]">
                              Films
                            </p>
                            {topMovies.slice(0, 3).map((m, idx) => (
                              <div key={m.id} className="flex items-center gap-3 min-w-0">
                                <span className="w-6 text-center font-display text-lg font-extrabold text-[#F8F7F3] tabular-nums shrink-0">
                                  {idx + 1}
                                </span>
                                <div className="w-9 h-12 rounded-md overflow-hidden bg-black/40 shrink-0">
                                  {posterFor(m) ? (
                                    <img
                                      src={posterFor(m)}
                                      alt=""
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-[#7E8599]">
                                      <Film className="w-4 h-4" aria-hidden="true" />
                                    </div>
                                  )}
                                </div>
                                <p className="text-xs font-semibold text-[#F8F7F3] truncate flex-1 min-w-0">
                                  {m.title}
                                </p>
                                <span className="font-mono text-[11px] text-[#CDD2E1] tabular-nums shrink-0">
                                  {m.watchCount} plays
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                        {topShows.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#7E8599]">
                              TV Shows
                            </p>
                            {topShows.slice(0, 3).map((s, idx) => (
                              <div key={s.id} className="flex items-center gap-3 min-w-0">
                                <span className="w-6 text-center font-display text-lg font-extrabold text-[#F8F7F3] tabular-nums shrink-0">
                                  {idx + 1}
                                </span>
                                <div className="w-9 h-12 rounded-md overflow-hidden bg-black/40 shrink-0">
                                  {posterFor(s) ? (
                                    <img
                                      src={posterFor(s)}
                                      alt=""
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-[#7E8599]">
                                      <Tv className="w-4 h-4" aria-hidden="true" />
                                    </div>
                                  )}
                                </div>
                                <p className="text-xs font-semibold text-[#F8F7F3] truncate flex-1 min-w-0">
                                  {s.title}
                                </p>
                                <span className="font-mono text-[11px] text-[#CDD2E1] tabular-nums shrink-0">
                                  {s.watchCount} plays
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Recent Stream Reports */}
                  <div className="glass-surface rounded-2xl p-5 space-y-4 flex flex-col">
                    <div className="flex items-center justify-between gap-3 border-b border-[#F8F7F3]/10 pb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AdminIconTile icon={AlertTriangle} accent="rose" size="sm" />
                        <h2 className="font-display text-base font-bold text-[#F8F7F3] truncate">
                          Recent Stream Reports
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => goToTab('reports')}
                        className="text-xs font-semibold text-[#F8F7F3] hover:underline cursor-pointer shrink-0"
                      >
                        View All
                      </button>
                    </div>

                    {streamReports.length === 0 ? (
                      <p className="text-xs text-[#A9B0C4] py-2 leading-relaxed">
                        No broken stream reports submitted yet. When viewers report an issue it
                        will show up here for triage.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#F8F7F3]/10 -my-1">
                        {streamReports.slice(0, 4).map((r) => (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => goToTab('reports')}
                            className="w-full text-left py-2.5 flex items-start justify-between gap-3 cursor-pointer group"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#F8F7F3] truncate group-hover:underline">
                                {r.title} · Server {r.serverId}
                              </p>
                              <p className="text-[11px] text-[#FF9AA6] truncate mt-0.5">
                                {r.errorSummary}
                              </p>
                              <p className="text-[10px] font-mono text-[#7E8599] mt-1 truncate">
                                {r.reporterName} · {formatDate(r.createdAtMs)}
                              </p>
                            </div>
                            <AdminPill
                              tone={r.status === 'resolved' ? 'success' : 'danger'}
                              dot
                              className="shrink-0"
                            >
                              {r.status}
                            </AdminPill>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Action Centre */}
                  <div className="glass-surface rounded-2xl p-5 space-y-4 flex flex-col">
                    <div className="flex items-center justify-between gap-3 border-b border-[#F8F7F3]/10 pb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AdminIconTile icon={Sparkles} accent="sky" size="sm" />
                        <h2 className="font-display text-base font-bold text-[#F8F7F3] truncate">
                          Action Centre
                        </h2>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {[
                        {
                          icon: AlertTriangle,
                          accent: 'rose' as const,
                          label: 'Open stream reports',
                          value: String(openReportsCount),
                          onClick: () => goToTab('reports'),
                        },
                        {
                          icon: Inbox,
                          accent: 'sky' as const,
                          label: 'Pending title requests',
                          value: String(pendingCount),
                          onClick: () => goToTab('inbox'),
                        },
                        {
                          icon: Users,
                          accent: 'violet' as const,
                          label: 'Suspended accounts',
                          value: String(suspendedUsersCount),
                          onClick: () => goToTab('users'),
                        },
                        {
                          icon: Wrench,
                          accent: siteConfig.maintenanceMode
                            ? ('red' as const)
                            : ('emerald' as const),
                          label: 'Maintenance mode',
                          value: siteConfig.maintenanceMode ? 'ON' : 'Off',
                          onClick: () => goToTab('maintenance'),
                        },
                        {
                          icon: KeyRound,
                          accent: requireAccessKey ? ('gold' as const) : ('emerald' as const),
                          label: 'Access gate',
                          value: requireAccessKey ? 'Key Required' : 'Open Public',
                          onClick: () => onOpenKeysConsole(),
                        },
                      ].map((row) => {
                        const RowIcon = row.icon;
                        return (
                          <button
                            key={row.label}
                            type="button"
                            onClick={row.onClick}
                            className="w-full px-3 py-2.5 rounded-xl glass-control text-left flex items-center justify-between gap-3 cursor-pointer transition-colors"
                          >
                            <span className="inline-flex items-center gap-2.5 min-w-0">
                              <AdminIconTile icon={RowIcon} accent={row.accent} size="sm" />
                              <span className="text-xs font-semibold text-[#CDD2E1] truncate">
                                {row.label}
                              </span>
                            </span>
                            <span className="text-[11px] font-mono font-bold text-[#F8F7F3] tabular-nums shrink-0">
                              {row.value}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-auto pt-3 border-t border-[#F8F7F3]/10 space-y-2">
                      <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#7E8599]">
                        Quick actions
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openDmComposer({ defaultTemplateId: 'stream_sorted' })
                          }
                          className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#F8F7F3] text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>New DM</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => goToTab('featured')}
                          className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#F8F7F3] text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Feature a film</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => goToTab('catalog')}
                          className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#F8F7F3] text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add title</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* LIVE & POPULAR TAB */}
            {activeTab === 'analytics' && (
              <AdminLiveAnalyticsTab
                telemetry={liveTelemetry}
                telemetryLoading={telemetryLoading}
                autoRefresh={autoRefreshTelemetry}
                onToggleAutoRefresh={() => setAutoRefreshTelemetry((prev) => !prev)}
                onRefreshTelemetry={() => void loadTelemetry()}
                onCloseRoom={handleCloseWatchPartyRoom}
                topMovies={topMovies}
                topShows={topShows}
                analyticsLoading={dashboardLoading}
                onWatchCatalog={onWatchCatalog}
                onWatchCustom={onWatchCustom}
              />
            )}

            {/* ANALYTICS CHARTS (RECHARTS) TAB */}
            {activeTab === 'charts' && (
              <AdminChartsAnalyticsTab
                telemetry={liveTelemetry}
                telemetryHistory={telemetryHistory}
                telemetryLoading={telemetryLoading}
                analyticsLoading={dashboardLoading}
                autoRefresh={autoRefreshTelemetry}
                onToggleAutoRefresh={() => setAutoRefreshTelemetry((prev) => !prev)}
                onRefreshAll={() => void loadDashboardData()}
                topMovies={topMovies}
                topShows={topShows}
                onWatchCatalog={onWatchCatalog}
                onWatchCustom={onWatchCustom}
              />
            )}

            {/* STREAM REPORTS TAB */}
            {activeTab === 'reports' && (
              <AdminStreamReportsTab
                reports={streamReports}
                loading={dashboardLoading}
                backupOverridesMap={backupOverridesMap}
                onToggleBackupOverride={handleToggleBackupFromReport}
                onUpdateStatus={handleUpdateStreamReportStatus}
                onDeleteReport={handleDeleteStreamReport}
                onWatchCatalog={onWatchCatalog}
                onWatchCustom={onWatchCustom}
                onMessageReporter={handleMessageReporter}
                formatDate={formatDate}
              />
            )}

            {/* BACKUP PLAYER OVERRIDES TAB */}
            {activeTab === 'backup' && (
              <AdminBackupPlayerTab
                overrides={backupOverrides}
                onWatchCatalog={onWatchCatalog}
                onStatusBanner={(msg) => setActionBanner(msg)}
                onError={(msg) => setActionError(msg)}
                formatDate={formatDate}
              />
            )}

            {/* FEATURED FILMS TAB */}
            {activeTab === 'featured' && (
              <AdminFeaturedFilmsTab
                featuredFilms={featuredFilms}
                customCatalog={customCatalog}
                onAddFeaturedFilm={handleAddFeaturedFilm}
                onUpdateFeaturedFilm={handleUpdateFeaturedFilm}
                onDeleteFeaturedFilm={handleDeleteFeaturedFilm}
                onWatchCatalog={onWatchCatalog}
                onSelectCatalogDetails={onSelectCatalogDetails}
                onWatchCustom={onWatchCustom}
              />
            )}

            {/* LIVE PUBLIC MOVIE ROOM TAB */}
            {activeTab === 'live' && (
              <AdminLiveRoomTab
                onBanner={setActionBanner}
                onError={setActionError}
                onOpenLiveRoom={onOpenLiveRoom}
              />
            )}

            {/* MOVIE MARATHONS TAB */}
            {activeTab === 'marathons' && (
              <AdminMarathonsTab
                onBanner={setActionBanner}
                onError={setActionError}
                onOpenMarathons={onOpenMarathons}
              />
            )}

            {/* POLICE BODY CAMS TAB */}
            {activeTab === 'bodycams' && <AdminBodyCamsTab />}

            {/* SITE CONTROLS (ANNOUNCEMENTS & ALERTS) TAB */}
            {activeTab === 'site' && (
              <AdminSiteControlsTab
                siteConfig={siteConfig}
                onSaveSiteConfig={handleSaveSiteConfig}
              />
            )}

            {/* MAINTENANCE & DOWNTIME TAB */}
            {activeTab === 'maintenance' && (
              <AdminMaintenanceTab
                siteConfig={siteConfig}
                onSaveSiteConfig={handleSaveSiteConfig}
              />
            )}

            {/* REQUESTS & FEEDBACK INBOX TAB */}
            {activeTab === 'inbox' && (
              <AdminFeedbackTab
                feedbackList={feedbackList}
                loading={dashboardLoading}
                confirmDeleteId={confirmDeleteFeedbackId}
                onRequestDelete={setConfirmDeleteFeedbackId}
                onFindFromRequest={handleFindFromRequest}
                onSendDm={handleMessageFromFeedback}
                onToggleStatus={handleToggleFeedbackStatus}
                onDelete={handleDeleteFeedback}
                formatDate={formatDate}
              />
            )}

            {/* DIRECT MESSAGES TAB */}
            {activeTab === 'messages' && (
              <AdminMessagesTab
                sentMessages={sentMessages}
                loading={dashboardLoading}
                onOpenComposer={() =>
                  openDmComposer({ defaultTemplateId: 'stream_sorted' })
                }
                onDeleteSentMessage={handleDeleteSentMessage}
                formatDate={formatDate}
              />
            )}

            {/* COMMENT MODERATION TAB */}
            {activeTab === 'moderation' && (
              <AdminModerationTab
                comments={moderationComments}
                titleLookup={moderationTitleLookup}
                loading={dashboardLoading}
                formatDate={formatDate}
                onCommentDeleted={(commentId) =>
                  setModerationComments((prev) => prev.filter((c) => c.id !== commentId))
                }
                onBanner={setActionBanner}
              />
            )}

            {/* ACTIVITY LOG / AUDIT TRAIL TAB */}
            {activeTab === 'audit' && (
              <AdminAuditLogTab
                entries={auditLog}
                loading={dashboardLoading}
                formatDate={formatDate}
              />
            )}

            {/* MOVIES & TV MANAGER TAB */}
            {activeTab === 'catalog' && (
              <AdminCatalogTab
                jumpRequest={catalogJump}
                onWatchCatalog={onWatchCatalog}
                onSelectCatalogDetails={onSelectCatalogDetails}
                onWatchCustom={onWatchCustom}
                onBanner={setActionBanner}
                formatDate={formatDate}
              />
            )}

            {/* USER ACCOUNTS MANAGEMENT TAB */}
            {activeTab === 'users' && (
              <AdminUsersTab
                usersList={usersList}
                loading={dashboardLoading}
                totalRegisteredUsers={totalRegisteredUsers}
                isSiteOwner={isSiteOwner}
                currentOwnerUid={adminUser?.uid}
                adminUids={adminUids}
                onUserPatched={handleUserPatched}
                onUserDeleted={handleUserDeleted}
                onAdminUidAdded={handleAdminUidAdded}
                onAdminUidRemoved={handleAdminUidRemoved}
                onOpenUser={(user) => setDrawerUserId(user.id)}
                onOpenKeysConsole={onOpenKeysConsole}
                onOpenDm={openDmComposer}
                onBanner={setActionBanner}
                formatDate={formatDate}
              />
            )}
          </div>
        </div>
      </div>

      <AdminCommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        navItems={paletteNavItems}
        activeNavId={activeTab}
        onNavigate={(id) => goToTab(id as AdminTab)}
        actions={paletteAllActions}
      />

      <SendDmModal
        isOpen={dmModalOpen}
        users={usersList}
        initialContext={dmContext}
        onClose={() => setDmModalOpen(false)}
        onSent={handleDmSent}
      />

      <AdminUserDrawer
        user={drawerUser}
        isSiteOwner={isSiteOwner}
        currentOwnerUid={adminUser?.uid}
        adminUids={adminUids}
        reports={streamReports}
        feedback={feedbackList}
        formatDate={formatDate}
        onOpenDm={openDmComposer}
        onOpenKeysConsole={(targetUid) => onOpenKeysConsole(targetUid)}
        onClose={() => setDrawerUserId(null)}
      />

      {/* Live alert toasts for new stream reports & feedback */}
      {liveAlerts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-[95] flex flex-col gap-2 w-[min(360px,calc(100vw-2rem))]"
          aria-live="polite"
        >
          {liveAlerts.map((alert) => (
            <div
              key={alert.id}
              className="glass-elevated rounded-2xl p-3.5 flex items-start gap-3 admin-rise"
            >
              <AdminIconTile
                icon={alert.kind === 'report' ? AlertTriangle : Inbox}
                accent={alert.kind === 'report' ? 'rose' : 'sky'}
                size="sm"
              />
              <button
                type="button"
                onClick={() => {
                  setLiveAlerts((prev) => prev.filter((a) => a.id !== alert.id));
                  goToTab(alert.tab);
                }}
                className="min-w-0 flex-1 text-left cursor-pointer"
              >
                <span className="block text-xs font-bold text-[#F8F7F3]">{alert.title}</span>
                <span className="block text-[11px] text-[#CDD2E1] leading-relaxed break-words">
                  {alert.message}
                </span>
                <span className="block text-[10px] font-mono uppercase tracking-wider text-[#7E8599] mt-1">
                  Open {SECTION_META[alert.tab].label}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setLiveAlerts((prev) => prev.filter((a) => a.id !== alert.id))
                }
                aria-label="Dismiss alert"
                className="w-6 h-6 rounded-md glass-control flex items-center justify-center text-[#A9B0C4] hover:text-[#F8F7F3] cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
