import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Film,
  Inbox,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  MessageSquare,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  Tv,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { sendEmailVerification } from 'firebase/auth';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { AdminBackupPlayerTab } from '../components/admin/AdminBackupPlayerTab';
import { AdminChartsAnalyticsTab } from '../components/admin/AdminChartsAnalyticsTab';
import { AdminFeaturedFilmsTab } from '../components/admin/AdminFeaturedFilmsTab';
import { AdminLiveAnalyticsTab } from '../components/admin/AdminLiveAnalyticsTab';
import { AdminMaintenanceTab } from '../components/admin/AdminMaintenanceTab';
import { AdminMessagesTab } from '../components/admin/AdminMessagesTab';
import { AdminSiteControlsTab } from '../components/admin/AdminSiteControlsTab';
import { AdminStreamReportsTab } from '../components/admin/AdminStreamReportsTab';
import { SendDmModal, type DmComposerContext } from '../components/admin/SendDmModal';
import { useAdmin } from '../context/AdminContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { ADMIN_BOOTSTRAP_EMAIL } from '../firebase';
import {
  addFeaturedFilmInFirestore,
  closeWatchPartyRoomAdmin,
  createAdminCatalogItemInFirestore,
  deleteAdminCatalogItemFromFirestore,
  deleteAdminSentMessageFromFirestore,
  deleteAdminUserFromFirestore,
  deleteFeaturedFilmFromFirestore,
  deleteFeedbackFromFirestore,
  deleteStreamReportFromFirestore,
  fetchAdminFeedbackFromFirestore,
  fetchAdminLiveTelemetry,
  fetchAdminSentMessagesFromFirestore,
  fetchAdminUsersFromFirestore,
  fetchStreamReportsFromFirestore,
  fetchTopWatchedMediaFromFirestore,
  fetchTotalRegisteredUsersCount,
  registerBootstrapAdminWithEmail,
  saveBackupPlayerOverrideInFirestore,
  saveSiteConfigInFirestore,
  signInAdminWithEmail,
  signInAdminWithGoogle,
  updateAdminUserInFirestore,
  updateFeaturedFilmInFirestore,
  updateFeedbackStatusInFirestore,
  updateStreamReportStatusInFirestore,
} from '../services/firebaseAdmin';
import { requestPasswordReset } from '../services/firebaseAccount';
import {
  getGenres,
  getMediaTitle,
  getMediaYear,
  getTmdbPosterUrl,
  searchMovies,
  searchTvShows,
} from '../services/tmdb';
import type {
  AdminCatalogItem,
  AdminLiveTelemetryResponse,
  AdminMediaType,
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
import type { MediaKind, TmdbGenre, TmdbMediaSummary } from '../types/tmdb';

interface AdminPageProps {
  onWatchCatalog: (mediaType: MediaKind, tmdbId: number, season?: number, episode?: number) => void;
  onSelectCatalogDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatchCustom: (customId: string) => void;
  onBackToSite: () => void;
}

type AdminTab =
  | 'overview'
  | 'analytics'
  | 'charts'
  | 'reports'
  | 'backup'
  | 'featured'
  | 'site'
  | 'maintenance'
  | 'inbox'
  | 'messages'
  | 'catalog'
  | 'users';
type InboxFilter = 'all' | 'pending' | 'added';
type UserFilter = 'all' | 'verified' | 'suspended';
type AddMode = 'search' | 'custom';

const CUSTOM_GENRE_OPTIONS = [
  'Action',
  'Adventure',
  'Animation',
  'Anime',
  'Comedy',
  'Crime',
  'Documentary',
  'Drama',
  'Family',
  'Fantasy',
  'Horror',
  'Mystery',
  'Romance',
  'Science Fiction',
  'Thriller',
  'True Crime',
];

function formatDate(ms: number): string {
  try {
    return new Date(ms).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '';
  }
}

function getHiddenDashboardUrl(): string {
  if (typeof window === 'undefined') return '#/admin';
  return `${window.location.origin}${window.location.pathname}#/admin`;
}

export function AdminPage({
  onWatchCatalog,
  onSelectCatalogDetails,
  onWatchCustom,
  onBackToSite,
}: AdminPageProps) {
  const {
    adminUser,
    adminAuthChecking,
    isAdminAuthenticated,
    clearAdminSession,
    refreshAdminStatus,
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

  // Firebase Admin auth gate state
  const [emailInput, setEmailInput] = useState(ADMIN_BOOTSTRAP_EMAIL);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [adminEmailMode, setAdminEmailMode] = useState<'signin' | 'signup'>('signin');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [copiedLink, setCopiedLink] = useState(false);

  // Inbox & Reports state
  const [feedbackList, setFeedbackList] = useState<FeedbackSubmission[]>([]);
  const [streamReports, setStreamReports] = useState<StreamReportItem[]>([]);
  const [sentMessages, setSentMessages] = useState<AdminSentMessageItem[]>([]);
  const [dmModalOpen, setDmModalOpen] = useState(false);
  const [dmContext, setDmContext] = useState<DmComposerContext | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('all');
  const [confirmDeleteFeedbackId, setConfirmDeleteFeedbackId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState('');
  const [actionError, setActionError] = useState('');

  // Live Telemetry & Analytics state
  const [liveTelemetry, setLiveTelemetry] = useState<AdminLiveTelemetryResponse | null>(null);
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetrySnapshot[]>([]);
  const [telemetryLoading, setTelemetryLoading] = useState(false);
  const [autoRefreshTelemetry, setAutoRefreshTelemetry] = useState(true);
  const [topMovies, setTopMovies] = useState<MediaWatchStatItem[]>([]);
  const [topShows, setTopShows] = useState<MediaWatchStatItem[]>([]);

  // Catalog Manager state
  const [addMode, setAddMode] = useState<AddMode>('search');
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');
  const [catalogSearchKind, setCatalogSearchKind] = useState<'both' | 'movie' | 'tv'>('both');
  const [searchResults, setSearchResults] = useState<TmdbMediaSummary[]>([]);
  const [searchingCatalog, setSearchingCatalog] = useState(false);
  const [genreMap, setGenreMap] = useState<Record<number, string>>({});
  const [addingItemKey, setAddingItemKey] = useState<string | null>(null);
  const [confirmDeleteCatalogId, setConfirmDeleteCatalogId] = useState<string | null>(null);

  // Custom Stream Form
  const [customType, setCustomType] = useState<AdminMediaType>('movie');
  const [customTitle, setCustomTitle] = useState('');
  const [customYear, setCustomYear] = useState(String(new Date().getFullYear()));
  const [customGenre, setCustomGenre] = useState('Drama');
  const [customRating, setCustomRating] = useState('8.0');
  const [customOverview, setCustomOverview] = useState('');
  const [customPosterUrl, setCustomPosterUrl] = useState('');
  const [customBackdropUrl, setCustomBackdropUrl] = useState('');
  const [customStreamUrl, setCustomStreamUrl] = useState('');
  const [submittingCustom, setSubmittingCustom] = useState(false);

  // Users Manager state
  const [totalRegisteredUsers, setTotalRegisteredUsers] = useState<number | null>(null);
  const [usersList, setUsersList] = useState<AdminUserSummary[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editVerified, setEditVerified] = useState(false);
  const [editSuspended, setEditSuspended] = useState(false);
  const [savingUserEdit, setSavingUserEdit] = useState(false);
  const [togglingSuspendId, setTogglingSuspendId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  const handleAuthError = useCallback((err: unknown) => {
    setActionError(err instanceof Error ? err.message : 'Admin request failed.');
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
        timeLabel: new Date(ts).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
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
      ] = await Promise.all([
        fetchAdminFeedbackFromFirestore(),
        fetchAdminUsersFromFirestore(),
        fetchTotalRegisteredUsersCount(),
        fetchStreamReportsFromFirestore(),
        fetchTopWatchedMediaFromFirestore('movie', 12),
        fetchTopWatchedMediaFromFirestore('tv', 12),
        fetchAdminSentMessagesFromFirestore(),
        refreshCustomCatalog(),
        refreshFeaturedFilms(),
        loadTelemetry(),
      ]);
      setFeedbackList(items);
      setUsersList(users);
      setTotalRegisteredUsers(exactUserCount);
      setStreamReports(reports);
      setTopMovies(moviesLeaderboard);
      setTopShows(showsLeaderboard);
      setSentMessages(sentDmHistory);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setDashboardLoading(false);
    }
  }, [
    handleAuthError,
    isAdminAuthenticated,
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

  useEffect(() => {
    if (!isAdminAuthenticated) return;
    let cancelled = false;
    Promise.all([getGenres('movie'), getGenres('tv')])
      .then(([movies, tv]) => {
        if (cancelled) return;
        const next: Record<number, string> = {};
        const assign = (g: TmdbGenre) => {
          if (!next[g.id]) next[g.id] = g.name;
        };
        movies.forEach(assign);
        tv.forEach(assign);
        setGenreMap(next);
      })
      .catch(() => {
        // Non-fatal
      });
    return () => {
      cancelled = true;
    };
  }, [isAdminAuthenticated]);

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

  const handleGoogleAdminSignIn = async () => {
    setAuthError('');
    setAuthNotice('');
    setAuthSubmitting(true);
    try {
      await signInAdminWithGoogle();
      await refreshAdminStatus();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleEmailAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');

    const cleanEmail = emailInput.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid admin email address.');
      return;
    }

    if (passwordInput.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    if (adminEmailMode === 'signup' && passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      if (adminEmailMode === 'signup') {
        await registerBootstrapAdminWithEmail(cleanEmail, passwordInput);
        setAuthNotice('Admin account created! Verify your email inbox link, then refresh below.');
      } else {
        await signInAdminWithEmail(cleanEmail, passwordInput);
      }
      await refreshAdminStatus();
      setPasswordInput('');
      setConfirmPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleForgotAdminPassword = async () => {
    const cleanEmail = emailInput.trim();
    if (!cleanEmail) {
      setAuthError('Enter your admin email above first.');
      return;
    }
    setAuthError('');
    setAuthNotice('');
    try {
      await requestPasswordReset(cleanEmail);
      setAuthNotice(`Password reset link sent to ${cleanEmail}.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not send reset email.');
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

  const executeCatalogSearch = useCallback(
    async (query: string, kind: 'both' | 'movie' | 'tv') => {
      const clean = query.trim();
      if (!clean) {
        setSearchResults([]);
        return;
      }
      setSearchingCatalog(true);
      setActionError('');
      try {
        if (kind === 'movie') {
          const res = await searchMovies(clean, 1);
          setSearchResults((res.results || []).map((r) => ({ ...r, media_type: 'movie' })));
        } else if (kind === 'tv') {
          const res = await searchTvShows(clean, 1);
          setSearchResults((res.results || []).map((r) => ({ ...r, media_type: 'tv' })));
        } else {
          const [movies, tv] = await Promise.all([searchMovies(clean, 1), searchTvShows(clean, 1)]);
          const mList = (movies.results || []).map((r) => ({ ...r, media_type: 'movie' as const }));
          const tList = (tv.results || []).map((r) => ({ ...r, media_type: 'tv' as const }));
          const combined: TmdbMediaSummary[] = [];
          const len = Math.max(mList.length, tList.length);
          for (let i = 0; i < len; i++) {
            if (mList[i]) combined.push(mList[i]);
            if (tList[i]) combined.push(tList[i]);
          }
          setSearchResults(combined.slice(0, 24));
        }
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Catalog search failed.');
      } finally {
        setSearchingCatalog(false);
      }
    },
    []
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeCatalogSearch(catalogSearchQuery, catalogSearchKind);
  };

  const handleFindFromRequest = (entry: FeedbackSubmission) => {
    const cleanHint = entry.message
      .replace(/please add|can you add|could you add|add movie|add show/gi, '')
      .replace(/[^\w\s:'-]/g, ' ')
      .trim()
      .slice(0, 60);
    setActiveTab('catalog');
    setAddMode('search');
    setCatalogSearchQuery(cleanHint);
    if (cleanHint) {
      void executeCatalogSearch(cleanHint, catalogSearchKind);
    }
  };

  const handleAddFromSearch = async (summary: TmdbMediaSummary) => {
    const mediaType: AdminMediaType = summary.media_type === 'tv' ? 'tv' : 'movie';
    const title = getMediaTitle(summary);
    const year = getMediaYear(summary);
    const firstGenreId = summary.genre_ids?.[0];
    const genre = (firstGenreId && genreMap[firstGenreId]) || 'Drama';
    const key = `${mediaType}_${summary.id}`;
    setAddingItemKey(key);
    setActionError('');
    setActionBanner('');

    try {
      await createAdminCatalogItemInFirestore({
        source: 'catalog',
        mediaType,
        tmdbId: summary.id,
        title,
        year,
        genre,
        overview: summary.overview || '',
        posterUrl: summary.poster_path || '',
        backdropUrl: summary.backdrop_path || summary.poster_path || '',
        voteAverage: summary.vote_average || 0,
      });
      await refreshCustomCatalog();
      setActionBanner(`Added "${title}" to Home, ${mediaType === 'tv' ? 'TV Shows' : 'Movies'}, and Search.`);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setAddingItemKey(null);
    }
  };

  const handleAddCustomSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError('');
    setActionBanner('');

    const title = customTitle.trim();
    const stream = customStreamUrl.trim();
    const poster = customPosterUrl.trim();
    const backdrop = customBackdropUrl.trim();

    if (!title) {
      setActionError('Please enter a title.');
      return;
    }
    try {
      const parsedStream = new URL(stream);
      if (parsedStream.protocol !== 'https:') {
        setActionError('Video stream or embed link must start with https://');
        return;
      }
    } catch {
      setActionError('Please enter a valid https:// video or embed URL.');
      return;
    }

    if (poster) {
      try {
        const parsedPoster = new URL(poster);
        if (parsedPoster.protocol !== 'https:') {
          setActionError('Poster image URL must start with https://');
          return;
        }
      } catch {
        setActionError('Please enter a valid https:// poster image URL or leave it blank.');
        return;
      }
    }

    if (backdrop) {
      try {
        const parsedBackdrop = new URL(backdrop);
        if (parsedBackdrop.protocol !== 'https:') {
          setActionError('Backdrop image URL must start with https://');
          return;
        }
      } catch {
        setActionError('Please enter a valid https:// backdrop image URL or leave it blank.');
        return;
      }
    }

    setSubmittingCustom(true);
    try {
      const created = await createAdminCatalogItemInFirestore({
        source: 'custom',
        mediaType: customType,
        title,
        year: /^\d{4}$/.test(customYear.trim()) ? customYear.trim() : '',
        genre: customGenre,
        overview: customOverview.trim(),
        posterUrl: poster,
        backdropUrl: backdrop || poster,
        streamUrl: stream,
        voteAverage: Number(customRating) || 0,
      });
      await refreshCustomCatalog();
      setActionBanner(
        `Published "${created.title}" across Home, ${customType === 'tv' ? 'TV Shows' : 'Movies'}, and Search.`
      );
      setCustomTitle('');
      setCustomOverview('');
      setCustomPosterUrl('');
      setCustomBackdropUrl('');
      setCustomStreamUrl('');
    } catch (err) {
      handleAuthError(err);
    } finally {
      setSubmittingCustom(false);
    }
  };

  const handleDeleteCatalogItem = async (item: AdminCatalogItem) => {
    setActionError('');
    try {
      await deleteAdminCatalogItemFromFirestore(item.id);
      await refreshCustomCatalog();
      setConfirmDeleteCatalogId(null);
      setActionBanner(`Removed "${item.title}" from Admin additions.`);
    } catch (err) {
      handleAuthError(err);
    }
  };

  const startEditingUser = (u: AdminUserSummary) => {
    setEditingUserId(u.id);
    setEditDisplayName(u.displayName);
    setEditVerified(Boolean(u.verified));
    setEditSuspended(Boolean(u.suspended));
    setConfirmDeleteUserId(null);
    setActionError('');
  };

  const handleSaveUserEdit = async (e: React.FormEvent, userItem: AdminUserSummary) => {
    e.preventDefault();
    const cleanName = editDisplayName.trim();

    if (!cleanName) {
      setActionError('Display name cannot be empty.');
      return;
    }

    setSavingUserEdit(true);
    setActionError('');
    try {
      const payload: { displayName?: string; verified?: boolean; suspended?: boolean } = {};
      if (cleanName !== userItem.displayName) {
        payload.displayName = cleanName;
      }
      if (editVerified !== Boolean(userItem.verified)) {
        payload.verified = editVerified;
      }
      if (editSuspended !== Boolean(userItem.suspended)) {
        payload.suspended = editSuspended;
      }
      if (
        payload.displayName === undefined &&
        payload.verified === undefined &&
        payload.suspended === undefined
      ) {
        setEditingUserId(null);
        setSavingUserEdit(false);
        return;
      }

      const updated = await updateAdminUserInFirestore(userItem.id, payload);
      setUsersList((prev) =>
        prev.map((u) =>
          u.id === userItem.id
            ? {
                ...u,
                displayName: updated.displayName,
                verified: Boolean(updated.verified),
                suspended: Boolean(updated.suspended),
                updatedAtMs: Date.now(),
              }
            : u
        )
      );
      setEditingUserId(null);
      setActionBanner(`Updated account settings for @${userItem.username}.`);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setSavingUserEdit(false);
    }
  };

  const handleQuickToggleSuspend = async (userItem: AdminUserSummary) => {
    const nextSuspended = !userItem.suspended;
    setTogglingSuspendId(userItem.id);
    setActionError('');
    try {
      const updated = await updateAdminUserInFirestore(userItem.id, {
        suspended: nextSuspended,
      });
      setUsersList((prev) =>
        prev.map((u) =>
          u.id === userItem.id
            ? { ...u, suspended: updated.suspended, updatedAtMs: Date.now() }
            : u
        )
      );
      setActionBanner(
        updated.suspended
          ? `Suspended @${userItem.username}. They are now blocked from streaming.`
          : `Reactivated @${userItem.username}.`
      );
    } catch (err) {
      handleAuthError(err);
    } finally {
      setTogglingSuspendId(null);
    }
  };

  const handleDeleteUser = async (userItem: AdminUserSummary) => {
    setActionError('');
    try {
      await deleteAdminUserFromFirestore(userItem.id);
      setUsersList((prev) => prev.filter((u) => u.id !== userItem.id));
      setTotalRegisteredUsers((prev) => (typeof prev === 'number' ? Math.max(0, prev - 1) : prev));
      setConfirmDeleteUserId(null);
      if (editingUserId === userItem.id) setEditingUserId(null);
      setActionBanner(`Deleted account @${userItem.username} and its saved library.`);
    } catch (err) {
      handleAuthError(err);
    }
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

  const openDmComposer = (ctx: DmComposerContext) => {
    setDmContext(ctx);
    setDmModalOpen(true);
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

  const filteredFeedback = useMemo(() => {
    if (inboxFilter === 'all') return feedbackList;
    return feedbackList.filter((f) => f.status === inboxFilter);
  }, [feedbackList, inboxFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearchQuery.trim().toLowerCase();
    return usersList.filter((u) => {
      if (userFilter === 'verified' && !u.verified) return false;
      if (userFilter === 'suspended' && !u.suspended) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q)
      );
    });
  }, [userFilter, userSearchQuery, usersList]);

  const existingCatalogKeys = useMemo(() => {
    const set = new Set<string>();
    for (const item of customCatalog) {
      if (item.source === 'catalog' && item.tmdbId) {
        set.add(`${item.mediaType}_${item.tmdbId}`);
      }
    }
    return set;
  }, [customCatalog]);

  const activeSectionLabel =
    activeTab === 'overview'
      ? 'Overview'
      : activeTab === 'analytics'
        ? 'Live Viewers & Popular Titles'
        : activeTab === 'charts'
          ? 'Analytics & Charts'
          : activeTab === 'reports'
            ? 'Failed Stream Reports'
            : activeTab === 'backup'
              ? 'Backup Player Overrides'
              : activeTab === 'featured'
                ? 'Homepage Featured Films'
                : activeTab === 'site'
                  ? 'Site & Announcements'
                  : activeTab === 'maintenance'
                    ? 'Scheduled Maintenance & Downtime'
                    : activeTab === 'inbox'
                      ? 'Requests & Feedback'
                      : activeTab === 'messages'
                        ? 'Direct Messages'
                        : activeTab === 'catalog'
                          ? 'Movies & TV Manager'
                          : 'User Accounts';

  // Locked View (Private Hidden Dashboard Sign-In via Firebase Auth)
  if (!isAdminAuthenticated) {
    const isAdminEmailUnverified = Boolean(
      adminUser &&
        adminUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL &&
        !adminUser.emailVerified
    );
    const isWrongSignedInUser = Boolean(
      adminUser && adminUser.email?.toLowerCase() !== ADMIN_BOOTSTRAP_EMAIL
    );

    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-md space-y-4">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8] hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to LIDLFLIX</span>
          </button>

          <div className="glass-elevated rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl glass-cobalt flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-[#FFF000]" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#FFF000]">
                  LIDLFLIX Private Dashboard
                </p>
                <h1 className="font-display text-2xl font-bold text-white">
                  Admin Dashboard Sign In
                </h1>
              </div>
            </div>

            {adminAuthChecking ? (
              <div className="h-28 rounded-xl glass-control animate-pulse" />
            ) : isAdminEmailUnverified && adminUser ? (
              <div className="space-y-4">
                <div className="rounded-xl glass-control !border-[#0050AA]/60 p-4 space-y-2">
                  <p className="text-xs font-semibold text-[#FFF000] inline-flex items-center gap-2">
                    <Mail className="w-4 h-4 shrink-0" />
                    <span>Verify {adminUser.email}</span>
                  </p>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    Click the verification link sent to your inbox, then press Check Status below.
                  </p>
                </div>

                {authNotice && <p className="text-xs text-emerald-300">{authNotice}</p>}
                {authError && (
                  <p role="alert" className="text-xs text-[#FCA5A5]">
                    {authError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void refreshAdminStatus()}
                  className="w-full px-5 py-3 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>I&apos;ve Verified — Unlock Dashboard</span>
                </button>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      void sendEmailVerification(adminUser)
                        .then(() => setAuthNotice('Verification email resent.'))
                        .catch((err) =>
                          setAuthError(
                            err instanceof Error ? err.message : 'Unable to resend email.'
                          )
                        );
                    }}
                    className="text-[#FFF000] hover:underline font-semibold cursor-pointer"
                  >
                    Resend Link
                  </button>
                  <button
                    type="button"
                    onClick={() => void clearAdminSession()}
                    className="text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            ) : isWrongSignedInUser && adminUser ? (
              <div className="space-y-4">
                <p className="text-xs text-[#FCA5A5] leading-relaxed">
                  Signed in as <span className="text-white font-semibold">{adminUser.email}</span>,
                  which does not have Admin access. Sign in with your Admin account (
                  <span className="font-mono text-[#FFF000]">{ADMIN_BOOTSTRAP_EMAIL}</span>) to
                  open this dashboard.
                </p>
                <button
                  type="button"
                  onClick={() => void clearAdminSession()}
                  className="w-full px-5 py-3 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] font-display font-bold text-sm cursor-pointer"
                >
                  Sign Out &amp; Switch Account
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  Secured by Google Firebase Auth — your admin access never resets when the site
                  redeploys.
                </p>

                <button
                  type="button"
                  disabled={authSubmitting}
                  onClick={() => void handleGoogleAdminSignIn()}
                  className="w-full px-5 py-3 rounded-xl glass-gold font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 active:scale-[0.99]"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{authSubmitting ? 'Connecting...' : 'Sign in with Google'}</span>
                </button>

                <div className="flex items-center gap-3 text-[11px] font-mono uppercase text-[#64748B]">
                  <span className="flex-1 h-px bg-white/10" aria-hidden="true" />
                  <span>or email &amp; password</span>
                  <span className="flex-1 h-px bg-white/10" aria-hidden="true" />
                </div>

                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl glass-control">
                  <button
                    type="button"
                    onClick={() => {
                      setAdminEmailMode('signin');
                      setAuthError('');
                    }}
                    className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      adminEmailMode === 'signin'
                        ? 'glass-cobalt text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminEmailMode('signup');
                      setAuthError('');
                    }}
                    className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                      adminEmailMode === 'signup'
                        ? 'glass-cobalt text-white'
                        : 'text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    First-Time Setup
                  </button>
                </div>

                <form onSubmit={handleEmailAdminSubmit} className="space-y-3.5" noValidate>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#CBD5E1]">Admin Email</span>
                    <input
                      type="email"
                      autoComplete="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#CBD5E1]">Password</label>
                      {adminEmailMode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => void handleForgotAdminPassword()}
                          className="text-[11px] text-[#FFF000] hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      autoComplete={
                        adminEmailMode === 'signup' ? 'new-password' : 'current-password'
                      }
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={
                        adminEmailMode === 'signup'
                          ? 'Choose password (6+ characters)'
                          : 'Enter password'
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                    />
                  </div>

                  {adminEmailMode === 'signup' && (
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#CBD5E1]">
                        Confirm Password
                      </span>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={confirmPasswordInput}
                        onChange={(e) => setConfirmPasswordInput(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                      />
                    </label>
                  )}

                  {authNotice && <p className="text-xs text-emerald-300">{authNotice}</p>}
                  {authError && (
                    <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full px-5 py-2.5 rounded-xl glass-cobalt text-white font-display font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {authSubmitting
                      ? 'Verifying...'
                      : adminEmailMode === 'signup'
                        ? 'Create Admin Login'
                        : 'Sign In with Email'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'analytics',
      label: 'Live & Popular',
      icon: Activity,
      count: liveTelemetry?.activeViewersCount,
    },
    {
      id: 'charts',
      label: 'Analytics Charts',
      icon: BarChart3,
    },
    { id: 'reports', label: 'Stream Reports', icon: AlertTriangle, count: openReportsCount },
    {
      id: 'backup',
      label: 'Backup Player',
      icon: Server,
      count: backupOverrides.filter((o) => o.enabled).length,
    },
    { id: 'featured', label: 'Featured Films', icon: Sparkles, count: featuredFilms.length },
    { id: 'site', label: 'Site & Alerts', icon: Megaphone },
    { id: 'maintenance', label: 'Maintenance', icon: Wrench },
    { id: 'inbox', label: 'Requests & Feedback', icon: Inbox, count: feedbackList.length },
    { id: 'messages', label: 'Direct Messages', icon: MessageSquare, count: sentMessages.length },
    { id: 'catalog', label: 'Movies & TV', icon: Film, count: customCatalog.length },
    { id: 'users', label: 'User Accounts', icon: Users, count: displayedTotalUsers },
  ];

  // Unlocked Admin Dashboard Workspace
  return (
    <div className="min-h-screen text-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 border-r border-white/10 glass-bar p-5 justify-between">
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center px-2.5 py-1 rounded bg-[#0050AA] border border-[#FFF000] font-display text-lg font-extrabold tracking-tight leading-none relative mt-3">
              {siteConfig.holidayThemeEnabled && (
                <span
                  className="absolute -top-4 -left-3 text-lg select-none pointer-events-none z-20 transform -rotate-12"
                  aria-hidden="true"
                >
                  🎅
                </span>
              )}
              <span className="text-[#FFF000]">LIDL</span>
              <span className="text-white ml-0.5">FLIX</span>
              <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-[#E60A14]" aria-hidden="true" />
            </div>
            <div className="flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.16em] text-[#94A3B8]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
              <span>Admin Dashboard</span>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Dashboard sections">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'glass-cobalt text-white'
                      : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FFF000]' : 'text-[#94A3B8]'}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="text-xs font-mono tabular-nums text-[#FFF000]">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onBackToSite}
            className="w-full px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-[#E2E8F0] inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to LIDLFLIX</span>
          </button>
          <button
            type="button"
            onClick={() => void clearAdminSession()}
            className="w-full px-3.5 py-2 rounded-xl glass-control hover:!border-[#E60A14]/70 text-xs font-semibold text-[#FCA5A5] hover:text-white inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lock Admin</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 glass-bar border-b border-white/12 px-5 sm:px-8 py-4">
          <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-xs font-mono text-[#94A3B8]">
                LIDLFLIX <span aria-hidden="true">/</span> Admin Dashboard{' '}
                <span aria-hidden="true">/</span>{' '}
                <span className="text-[#FFF000]">{activeSectionLabel}</span>
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                {activeSectionLabel}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyHiddenLink()}
                className="px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                title="Copy private dashboard link (#/admin)"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                    <span>Copy Hidden Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void loadDashboardData()}
                disabled={dashboardLoading}
                className="px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${dashboardLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                onClick={onBackToSite}
                className="lg:hidden px-3 py-2 rounded-xl glass-control text-xs font-semibold text-[#E2E8F0] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Site</span>
              </button>

              <button
                type="button"
                onClick={() => void clearAdminSession()}
                className="lg:hidden px-3 py-2 rounded-xl glass-control text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lock</span>
              </button>
            </div>
          </div>

          {/* Mobile Section Navigation */}
          <div className="lg:hidden mt-3 flex items-center gap-2 overflow-x-auto pb-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'glass-gold font-bold'
                      : 'glass-control text-[#CBD5E1]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                  {typeof item.count === 'number' && (
                    <span className="font-mono tabular-nums">({item.count})</span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        <div className="max-w-[1200px] w-full mx-auto px-5 sm:px-8 py-8 space-y-6 pb-20">
          {actionBanner && (
            <div
              role="status"
              className="px-4 py-3 rounded-xl bg-[#0050AA]/25 border border-[#0050AA] text-sm text-white flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#FFF000] shrink-0" />
                <span>{actionBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionBanner('')}
                className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {actionError && (
            <div
              role="alert"
              className="px-4 py-3 rounded-xl bg-[#E60A14]/15 border border-[#E60A14]/40 text-sm text-[#FCA5A5] flex items-center justify-between gap-3"
            >
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError('')}
                className="text-xs text-white hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <section className="space-y-8">
              {/* Site Status + Hidden Dashboard URL Notice */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="glass-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono uppercase tracking-wider text-[#FFF000]">
                      Site Controls Status
                    </p>
                    <p className="text-sm text-[#CBD5E1]">
                      Maintenance:{' '}
                      <span
                        className={`font-bold ${
                          siteConfig.maintenanceMode ? 'text-[#FCA5A5]' : 'text-emerald-300'
                        }`}
                      >
                        {siteConfig.maintenanceMode ? 'ON (Public Locked)' : 'OFF (Online)'}
                      </span>{' '}
                      · Announcement:{' '}
                      <span className="font-bold text-white">
                        {siteConfig.announcementEnabled ? 'Active' : 'Off'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('site')}
                    className="px-4 py-2 rounded-xl glass-control text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
                  >
                    <Wrench className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                    <span>Site &amp; Alerts</span>
                  </button>
                </div>

                <div className="glass-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono uppercase tracking-wider text-[#FFF000]">
                      Private Dashboard Link
                    </p>
                    <p className="text-sm text-[#CBD5E1]">
                      Bookmark{' '}
                      <code className="px-1.5 py-0.5 rounded glass-control font-mono text-xs text-white">
                        #/admin
                      </code>{' '}
                      to jump straight here anytime.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyHiddenLink()}
                    className="px-4 py-2 rounded-xl glass-cobalt text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                    <span>{copiedLink ? 'Copied' : 'Copy Dashboard URL'}</span>
                  </button>
                </div>
              </div>

              {/* 6 Real-Time KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className="text-left glass-surface-interactive rounded-2xl p-5 space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Total Registered Users</span>
                    <Users className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                  </div>
                  <p className="font-display text-3xl font-extrabold text-white tabular-nums">
                    {displayedTotalUsers.toLocaleString()}
                  </p>
                  <p className="text-xs text-[#94A3B8] tabular-nums">
                    {verifiedUsersCount} verified · {suspendedUsersCount} suspended
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('analytics')}
                  className="text-left glass-surface-interactive rounded-2xl p-5 space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Currently Active Viewers</span>
                    <Activity className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  </div>
                  <p className="font-display text-3xl font-extrabold text-white tabular-nums">
                    {liveTelemetry?.activeViewersCount ?? 0}
                  </p>
                  <p className="text-xs text-[#94A3B8] tabular-nums">
                    {liveTelemetry?.activeWatchingCount ?? 0} actively streaming right now
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('analytics')}
                  className="text-left glass-surface-interactive rounded-2xl p-5 space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Active Watch Together Rooms</span>
                    <Tv className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                  </div>
                  <p className="font-display text-3xl font-extrabold text-white tabular-nums">
                    {liveTelemetry?.activeRooms.length ?? 0}
                  </p>
                  <p className="text-xs text-[#94A3B8]">
                    Live synchronized viewing sessions
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('reports')}
                  className="text-left glass-surface-interactive rounded-2xl p-5 space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Open Stream Reports</span>
                    <AlertTriangle className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />
                  </div>
                  <p className="font-display text-3xl font-extrabold text-white tabular-nums">
                    {openReportsCount}
                  </p>
                  <p className="text-xs text-[#94A3B8] tabular-nums">
                    {streamReports.length} total stream reports logged
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('featured')}
                  className="text-left glass-surface-interactive rounded-2xl p-5 space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Homepage Featured Films</span>
                    <Sparkles className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                  </div>
                  <p className="font-display text-3xl font-extrabold text-white tabular-nums">
                    {featuredFilms.length}
                  </p>
                  <p className="text-xs text-[#94A3B8] tabular-nums">
                    {featuredFilms.filter((f) => f.spotlight).length} in Hero Spotlight
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('inbox')}
                  className="text-left glass-surface-interactive rounded-2xl p-5 space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Pending Title Requests</span>
                    <Inbox className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
                  </div>
                  <p className="font-display text-3xl font-extrabold text-white tabular-nums">
                    {pendingCount}
                  </p>
                  <p className="text-xs text-[#94A3B8] tabular-nums">
                    {feedbackList.length} total submissions · {customCatalog.length} catalog additions
                  </p>
                </button>
              </div>

              {/* Quick Insights Split */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Most Watched Snapshot */}
                <div className="glass-surface rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                    <h2 className="font-display text-base font-bold text-white">
                      Top Watched Films &amp; TV Shows
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('analytics')}
                      className="text-xs font-semibold text-[#FFF000] hover:underline cursor-pointer"
                    >
                      Open Live &amp; Popular
                    </button>
                  </div>

                  {topMovies.length === 0 && topShows.length === 0 ? (
                    <p className="text-xs text-[#94A3B8] py-4">
                      Playback rankings populate automatically as viewers watch films and TV episodes.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {topMovies.slice(0, 3).map((m, idx) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-3 text-xs"
                        >
                          <span className="truncate text-white font-semibold">
                            <span className="font-mono text-[#FFF000] mr-2">
                              Film #{idx + 1}
                            </span>
                            {m.title}
                          </span>
                          <span className="font-mono text-[#CBD5E1] tabular-nums shrink-0">
                            {m.watchCount} plays
                          </span>
                        </div>
                      ))}
                      {topShows.slice(0, 3).map((s, idx) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-3 text-xs"
                        >
                          <span className="truncate text-white font-semibold">
                            <span className="font-mono text-[#60A5FA] mr-2">
                              TV #{idx + 1}
                            </span>
                            {s.title}
                          </span>
                          <span className="font-mono text-[#CBD5E1] tabular-nums shrink-0">
                            {s.watchCount} plays
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Stream Reports + Accounts */}
                <div className="glass-surface rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                    <h2 className="font-display text-base font-bold text-white">
                      Recent Failed Stream Reports
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('reports')}
                      className="text-xs font-semibold text-[#FFF000] hover:underline cursor-pointer"
                    >
                      View All Reports
                    </button>
                  </div>

                  {streamReports.length === 0 ? (
                    <p className="text-xs text-[#94A3B8] py-4">
                      No broken stream reports submitted yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {streamReports.slice(0, 4).map((r) => (
                        <div
                          key={r.id}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">
                              {r.title} · Server {r.serverId}
                            </p>
                            <p className="text-[#FCA5A5] truncate">{r.errorSummary}</p>
                          </div>
                          <span
                            className={`font-mono uppercase shrink-0 ${
                              r.status === 'resolved' ? 'text-emerald-300' : 'text-[#FFF000]'
                            }`}
                          >
                            {r.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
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

          {/* TAB: Requests & Feedback Inbox */}
          {activeTab === 'inbox' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {(
                    [
                      { id: 'all', label: `All (${feedbackList.length})` },
                      { id: 'pending', label: `Pending (${pendingCount})` },
                      {
                        id: 'added',
                        label: `Added (${feedbackList.length - pendingCount})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setInboxFilter(tab.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                        inboxFilter === tab.id
                          ? 'glass-cobalt text-white'
                          : 'glass-control text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {dashboardLoading && feedbackList.length === 0 ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-28 rounded-2xl glass-surface animate-pulse" />
                  ))}
                </div>
              ) : filteredFeedback.length === 0 ? (
                <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
                  <p className="font-display text-lg font-semibold text-white">
                    {feedbackList.length === 0
                      ? 'No movie requests or feedback yet'
                      : 'No entries match this filter'}
                  </p>
                  <p className="text-sm text-[#94A3B8]">
                    Messages sent from the Welcome screen Contact form will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredFeedback.map((entry) => {
                    const isAdded = entry.status === 'added';
                    const confirmingDelete = confirmDeleteFeedbackId === entry.id;

                    return (
                      <article
                        key={entry.id}
                        className="glass-surface rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-2 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className={`font-mono font-semibold uppercase ${
                                isAdded ? 'text-emerald-300' : 'text-[#FFF000]'
                              }`}
                            >
                              {isAdded ? 'Added' : 'Pending'}
                            </span>
                            <span aria-hidden="true" className="text-[#64748B]">
                              ·
                            </span>
                            <span className="text-[#CBD5E1] font-medium">{entry.topic}</span>
                            <span aria-hidden="true" className="text-[#64748B]">
                              ·
                            </span>
                            <span className="font-semibold text-white">{entry.name}</span>
                            <span className="text-[#94A3B8]">({entry.email})</span>
                            <span className="font-mono text-[#64748B]">
                              · {formatDate(entry.createdAtMs)}
                            </span>
                          </div>

                          <p className="text-sm text-[#E2E8F0] leading-relaxed whitespace-pre-wrap break-words">
                            {entry.message}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {entry.topic === 'Title Request' && (
                            <button
                              type="button"
                              onClick={() => handleFindFromRequest(entry)}
                              className="px-3 py-1.5 rounded-lg glass-cobalt text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Search className="w-3.5 h-3.5" />
                              <span>Find &amp; Add</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              openDmComposer({
                                defaultTemplateId:
                                  entry.topic === 'Title Request'
                                    ? 'request_added'
                                    : entry.topic === 'Video Not Playing'
                                      ? 'stream_sorted'
                                      : 'custom',
                              })
                            }
                            className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#FFF000] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#FFF000]" />
                            <span>Send DM</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleToggleFeedbackStatus(entry)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                              isAdded
                                ? 'glass-control text-[#CBD5E1]'
                                : 'glass-gold font-bold'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isAdded ? 'Mark Pending' : 'Mark Added'}</span>
                          </button>

                          {confirmingDelete ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleDeleteFeedback(entry.id)}
                                className="px-3 py-1.5 rounded-lg bg-[#E60A14] text-white text-xs font-bold cursor-pointer"
                              >
                                Confirm Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFeedbackId(null)}
                                className="px-2.5 py-1.5 rounded-lg glass-control text-xs text-[#CBD5E1] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteFeedbackId(entry.id)}
                              className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#E60A14]/70 text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
                              aria-label={`Delete entry from ${entry.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
          )}

          {/* TAB: Direct Messages */}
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

          {/* TAB: Movies & TV Manager */}
          {activeTab === 'catalog' && (
            <section className="space-y-8">
              <div className="glass-surface rounded-2xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Add Movie or TV Show
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Search existing titles to feature them, or publish a custom stream URL.
                    </p>
                  </div>

                  <div className="inline-flex p-1 rounded-xl glass-control self-start">
                    <button
                      type="button"
                      onClick={() => setAddMode('search')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                        addMode === 'search'
                          ? 'glass-cobalt text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Search Catalog</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddMode('custom')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                        addMode === 'custom'
                          ? 'glass-cobalt text-white'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Custom Stream Link</span>
                    </button>
                  </div>
                </div>

                {addMode === 'search' ? (
                  <div className="space-y-5">
                    <form
                      onSubmit={handleSearchSubmit}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                    >
                      <div className="relative flex-1">
                        <Search
                          className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="search"
                          value={catalogSearchQuery}
                          onChange={(e) => setCatalogSearchQuery(e.target.value)}
                          placeholder="Search movie or TV show title..."
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                        />
                      </div>

                      <select
                        value={catalogSearchKind}
                        onChange={(e) =>
                          setCatalogSearchKind(e.target.value as 'both' | 'movie' | 'tv')
                        }
                        aria-label="Filter media type"
                        className="px-3.5 py-2.5 rounded-xl glass-control bg-[#0F1420] text-sm text-white"
                      >
                        <option value="both" className="bg-[#0F1420] text-white">Movies &amp; TV</option>
                        <option value="movie" className="bg-[#0F1420] text-white">Movies Only</option>
                        <option value="tv" className="bg-[#0F1420] text-white">TV Shows Only</option>
                      </select>

                      <button
                        type="submit"
                        disabled={searchingCatalog}
                        className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {searchingCatalog ? 'Searching...' : 'Search Titles'}
                      </button>
                    </form>

                    {searchResults.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        {searchResults.map((item) => {
                          const mediaType: AdminMediaType = item.media_type === 'tv' ? 'tv' : 'movie';
                          const key = `${mediaType}_${item.id}`;
                          const alreadyAdded = existingCatalogKeys.has(key);
                          const title = getMediaTitle(item);
                          const year = getMediaYear(item);
                          const poster = getTmdbPosterUrl(item.poster_path, 'w185');
                          const firstGenre =
                            (item.genre_ids?.[0] && genreMap[item.genre_ids[0]]) || 'Drama';

                          return (
                            <div
                              key={key}
                              className="glass-control rounded-xl p-3 flex items-center gap-3.5"
                            >
                              <div className="w-14 h-20 rounded-lg overflow-hidden bg-black/40 shrink-0">
                                {poster ? (
                                  <img
                                    src={poster}
                                    alt={title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-[#64748B]">
                                    {mediaType === 'tv' ? (
                                      <Tv className="w-5 h-5" />
                                    ) : (
                                      <Film className="w-5 h-5" />
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="flex-1 min-w-0 space-y-1">
                                <p className="font-display text-sm font-semibold text-white truncate">
                                  {title}
                                </p>
                                <p className="text-xs font-mono text-[#94A3B8] truncate tabular-nums">
                                  {year || 'TBA'} · {mediaType === 'tv' ? 'TV' : 'Movie'} · {firstGenre}
                                  {item.vote_average > 0 ? ` · ★ ${item.vote_average.toFixed(1)}` : ''}
                                </p>
                              </div>

                              <button
                                type="button"
                                disabled={alreadyAdded || addingItemKey === key}
                                onClick={() => void handleAddFromSearch(item)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-all ${
                                  alreadyAdded
                                    ? 'glass-control text-emerald-300 cursor-default'
                                    : 'glass-gold disabled:opacity-60'
                                }`}
                              >
                                {alreadyAdded ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Added</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>{addingItemKey === key ? 'Adding...' : 'Add'}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleAddCustomSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#CBD5E1]">Type</span>
                        <select
                          value={customType}
                          onChange={(e) => setCustomType(e.target.value as AdminMediaType)}
                          className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#0F1420] text-sm text-white"
                        >
                          <option value="movie" className="bg-[#0F1420] text-white">Movie</option>
                          <option value="tv" className="bg-[#0F1420] text-white">TV Show</option>
                        </select>
                      </label>

                      <label className="block space-y-1.5 sm:col-span-2">
                        <span className="text-xs font-semibold text-[#CBD5E1]">Title</span>
                        <input
                          type="text"
                          value={customTitle}
                          onChange={(e) => setCustomTitle(e.target.value)}
                          placeholder="e.g. Indie Feature Film"
                          className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                        />
                      </label>

                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#CBD5E1]">Release Year</span>
                        <input
                          type="text"
                          maxLength={4}
                          value={customYear}
                          onChange={(e) => setCustomYear(e.target.value)}
                          placeholder="2025"
                          className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white font-mono"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#CBD5E1]">Genre</span>
                        <select
                          value={customGenre}
                          onChange={(e) => setCustomGenre(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#0F1420] text-sm text-white"
                        >
                          {CUSTOM_GENRE_OPTIONS.map((g) => (
                            <option key={g} value={g} className="bg-[#0F1420] text-white">
                              {g}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#CBD5E1]">Rating (0–10)</span>
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.1}
                          value={customRating}
                          onChange={(e) => setCustomRating(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white font-mono"
                        />
                      </label>

                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#CBD5E1]">
                          Video / Embed URL (https://)
                        </span>
                        <input
                          type="url"
                          value={customStreamUrl}
                          onChange={(e) => setCustomStreamUrl(e.target.value)}
                          placeholder="https://example.com/embed/video"
                          className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#CBD5E1]">
                          Poster Image URL (optional https://)
                        </span>
                        <input
                          type="url"
                          value={customPosterUrl}
                          onChange={(e) => setCustomPosterUrl(e.target.value)}
                          placeholder="https://example.com/poster.jpg"
                          className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                        />
                      </label>

                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold text-[#CBD5E1]">
                          Backdrop Image URL (optional https://)
                        </span>
                        <input
                          type="url"
                          value={customBackdropUrl}
                          onChange={(e) => setCustomBackdropUrl(e.target.value)}
                          placeholder="https://example.com/backdrop.jpg"
                          className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[#CBD5E1]">Synopsis</span>
                      <textarea
                        rows={3}
                        value={customOverview}
                        onChange={(e) => setCustomOverview(e.target.value)}
                        placeholder="Short description shown on the watch page..."
                        className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={submittingCustom}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl glass-gold text-sm font-bold cursor-pointer disabled:opacity-60"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{submittingCustom ? 'Publishing...' : 'Publish to LIDLFLIX'}</span>
                    </button>
                  </form>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex items-baseline justify-between gap-4 border-b border-white/10 pb-3">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Published Admin Additions
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      Live in Home, Movies/TV pages, and Search.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
                    {customCatalog.length} {customCatalog.length === 1 ? 'title' : 'titles'}
                  </span>
                </div>

                {customCatalog.length === 0 ? (
                  <div className="glass-surface rounded-2xl p-8 text-center">
                    <p className="text-sm text-[#94A3B8]">
                      No movies or TV shows added by Admin yet. Use Search Catalog or Custom Stream Link above.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {customCatalog.map((item) => {
                      const poster = getTmdbPosterUrl(item.posterUrl, 'w185');
                      const confirmingDelete = confirmDeleteCatalogId === item.id;

                      return (
                        <article
                          key={item.id}
                          className="glass-surface rounded-2xl p-4 flex items-center gap-4"
                        >
                          <div className="w-14 h-20 rounded-lg overflow-hidden bg-black/40 shrink-0">
                            {poster ? (
                              <img
                                src={poster}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#64748B]">
                                {item.mediaType === 'tv' ? (
                                  <Tv className="w-5 h-5" />
                                ) : (
                                  <Film className="w-5 h-5" />
                                )}
                              </div>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 space-y-1">
                            <p className="text-[11px] font-mono text-[#94A3B8] tabular-nums truncate">
                              <span className="text-[#FFF000] uppercase">
                                {item.source === 'custom' ? 'Custom' : 'Catalog'}
                              </span>{' '}
                              · {item.mediaType === 'tv' ? 'TV' : 'Movie'} · {item.year || 'TBA'} ·{' '}
                              {item.genre}
                            </p>
                            <p className="font-display text-base font-bold text-white truncate">
                              {item.title}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (item.source === 'catalog' && item.tmdbId) {
                                  onWatchCatalog(item.mediaType, item.tmdbId);
                                } else {
                                  onWatchCustom(item.id);
                                }
                              }}
                              className="px-3 py-1.5 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>Watch</span>
                            </button>

                            {item.source === 'catalog' && item.tmdbId && (
                              <button
                                type="button"
                                onClick={() => onSelectCatalogDetails(item.mediaType, item.tmdbId!)}
                                className="px-2.5 py-1.5 rounded-lg glass-control text-xs font-semibold text-white cursor-pointer"
                              >
                                Details
                              </button>
                            )}

                            {confirmingDelete ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteCatalogItem(item)}
                                  className="px-2.5 py-1.5 rounded-lg bg-[#E60A14] text-white text-xs font-bold cursor-pointer"
                                >
                                  Remove
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCatalogId(null)}
                                  className="px-2 py-1.5 rounded-lg glass-control text-xs text-[#CBD5E1] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCatalogId(item.id)}
                                className="w-8 h-8 rounded-lg glass-control hover:!border-[#E60A14]/70 text-[#FCA5A5] flex items-center justify-center cursor-pointer"
                                title="Remove"
                                aria-label={`Remove ${item.title}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* TAB: User Accounts Management */}
          {activeTab === 'users' && (
            <section className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      placeholder="Search accounts by username or display name..."
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl glass-control focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    {(
                      [
                        { id: 'all', label: `All (${usersList.length})` },
                        { id: 'verified', label: `Verified (${verifiedUsersCount})` },
                        { id: 'suspended', label: `Suspended (${suspendedUsersCount})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setUserFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all tabular-nums ${
                          userFilter === tab.id
                            ? 'glass-cobalt text-white'
                            : 'glass-control text-[#CBD5E1]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-xs font-mono text-[#94A3B8] tabular-nums">
                  Total Registered: <span className="text-white font-bold">{displayedTotalUsers}</span> · Showing{' '}
                  {filteredUsers.length}
                </p>
              </div>

              {dashboardLoading && usersList.length === 0 ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-20 rounded-2xl glass-surface animate-pulse" />
                  ))}
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
                  <p className="font-display text-lg font-semibold text-white">
                    {usersList.length === 0
                      ? 'No registered viewer accounts yet'
                      : 'No accounts match your filter'}
                  </p>
                  <p className="text-sm text-[#94A3B8]">
                    Viewers who sign up from the top navbar or Welcome page will appear here with their saved counts.
                  </p>
                </div>
              ) : (
                <div className="glass-surface rounded-2xl divide-y divide-white/10 overflow-hidden">
                  {filteredUsers.map((userItem) => {
                    const isEditing = editingUserId === userItem.id;
                    const confirmingDelete = confirmDeleteUserId === userItem.id;
                    const togglingSuspend = togglingSuspendId === userItem.id;

                    return (
                      <div key={userItem.id} className="p-5 space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-base font-bold text-white truncate">
                                {userItem.displayName}
                              </span>
                              {userItem.verified && <VerifiedBadge />}
                              <span className="font-mono text-xs text-[#FFF000]">
                                @{userItem.username}
                              </span>
                              {userItem.suspended && (
                                <span className="font-mono text-[11px] uppercase text-[#FCA5A5]">
                                  · Suspended
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#94A3B8] font-mono tabular-nums">
                              {userItem.watchlistCount} in My List · {userItem.historyCount} in Continue Watching · Joined{' '}
                              {formatDate(userItem.createdAtMs)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                openDmComposer({
                                  recipientUid: userItem.id,
                                  recipientDisplayName: userItem.displayName,
                                  defaultTemplateId: 'custom',
                                  lockRecipient: true,
                                })
                              }
                              className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#FFF000] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <MessageSquare
                                className="w-3.5 h-3.5 text-[#FFF000]"
                                aria-hidden="true"
                              />
                              <span>Message</span>
                            </button>

                            <button
                              type="button"
                              disabled={togglingSuspend}
                              onClick={() => void handleQuickToggleSuspend(userItem)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                                userItem.suspended
                                  ? 'glass-cobalt text-white'
                                  : 'glass-control text-[#FCA5A5] hover:!border-[#E60A14]/60'
                              }`}
                            >
                              {userItem.suspended ? (
                                <>
                                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{togglingSuspend ? 'Saving...' : 'Reactivate'}</span>
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{togglingSuspend ? 'Saving...' : 'Suspend'}</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                isEditing ? setEditingUserId(null) : startEditingUser(userItem)
                              }
                              className="px-3 py-1.5 rounded-lg glass-control text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                              <span>{isEditing ? 'Close Editor' : 'Manage'}</span>
                            </button>

                            {confirmingDelete ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteUser(userItem)}
                                  className="px-3 py-1.5 rounded-lg bg-[#E60A14] text-white text-xs font-bold cursor-pointer"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="px-2.5 py-1.5 rounded-lg glass-control text-xs text-[#CBD5E1] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUserId(userItem.id)}
                                className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#E60A14]/70 text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1.5 cursor-pointer"
                                aria-label={`Delete account @${userItem.username}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditing && (
                          <form
                            onSubmit={(e) => void handleSaveUserEdit(e, userItem)}
                            className="space-y-4 pt-4 border-t border-white/10"
                          >
                            <label className="block space-y-1 max-w-md">
                              <span className="text-xs font-semibold text-[#CBD5E1]">
                                Display Name
                              </span>
                              <input
                                type="text"
                                maxLength={40}
                                value={editDisplayName}
                                onChange={(e) => setEditDisplayName(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg glass-control focus:border-[#FFF000] focus:outline-none text-sm text-white"
                              />
                            </label>

                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 glass-control rounded-xl px-4 py-3">
                              <div className="flex flex-wrap items-center gap-5">
                                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={editVerified}
                                    onChange={(e) => setEditVerified(e.target.checked)}
                                    className="w-4 h-4 accent-[#0EA5E9] rounded cursor-pointer"
                                  />
                                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white">
                                    <span>Verified account</span>
                                    <VerifiedBadge size="sm" />
                                  </span>
                                </label>

                                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={editSuspended}
                                    onChange={(e) => setEditSuspended(e.target.checked)}
                                    className="w-4 h-4 accent-[#E60A14] rounded cursor-pointer"
                                  />
                                  <span className="text-xs sm:text-sm font-semibold text-[#FCA5A5]">
                                    Suspend account
                                  </span>
                                </label>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="submit"
                                  disabled={savingUserEdit}
                                  className="px-4 py-2 rounded-lg glass-gold disabled:opacity-60 text-xs font-bold cursor-pointer whitespace-nowrap"
                                >
                                  {savingUserEdit ? 'Saving...' : 'Save Changes'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingUserId(null)}
                                  className="px-3 py-2 rounded-lg glass-control text-xs text-[#CBD5E1] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          </form>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      <SendDmModal
        isOpen={dmModalOpen}
        users={usersList}
        initialContext={dmContext}
        onClose={() => setDmModalOpen(false)}
        onSent={handleDmSent}
      />
    </div>
  );
}
