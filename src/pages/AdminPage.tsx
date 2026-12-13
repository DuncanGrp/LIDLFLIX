import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Film,
  Inbox,
  Link2,
  Lock,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Tv,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import {
  AdminApiError,
  claimAdminPassword,
  createAdminCatalogItem,
  deleteAdminCatalogItem,
  deleteFeedback,
  fetchAdminFeedback,
  getAdminStatus,
  loginAdmin,
  updateFeedbackStatus,
} from '../services/admin';
import {
  getGenres,
  getMediaTitle,
  getMediaYear,
  getTmdbPosterUrl,
  searchMovies,
  searchTvShows,
} from '../services/tmdb';
import type {
  AdminAuthStatus,
  AdminCatalogItem,
  AdminMediaType,
  FeedbackStatus,
  FeedbackSubmission,
} from '../types/admin';
import type { MediaKind, TmdbGenre, TmdbMediaSummary } from '../types/tmdb';

interface AdminPageProps {
  onWatchCatalog: (mediaType: MediaKind, tmdbId: number) => void;
  onSelectCatalogDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatchCustom: (customId: string) => void;
}

type AdminTab = 'inbox' | 'catalog';
type InboxFilter = 'all' | 'pending' | 'added';
type AddMode = 'search' | 'custom';

const CUSTOM_GENRE_OPTIONS = [
  'Action',
  'Adventure',
  'Animation',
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

export function AdminPage({
  onWatchCatalog,
  onSelectCatalogDetails,
  onWatchCustom,
}: AdminPageProps) {
  const {
    adminToken,
    isAdminAuthenticated,
    setAdminSession,
    clearAdminSession,
    customCatalog,
    refreshCustomCatalog,
  } = useAdmin();

  // Auth gate state
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  // Dashboard tabs
  const [activeTab, setActiveTab] = useState<AdminTab>('inbox');

  // Inbox state
  const [feedbackList, setFeedbackList] = useState<FeedbackSubmission[]>([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('all');
  const [confirmDeleteFeedbackId, setConfirmDeleteFeedbackId] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState('');
  const [actionError, setActionError] = useState('');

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

  const handleAuthError = useCallback(
    (err: unknown) => {
      if (err instanceof AdminApiError && err.status === 401) {
        clearAdminSession();
        setAuthError('Your admin session expired. Please unlock again.');
        return;
      }
      setActionError(err instanceof Error ? err.message : 'Admin request failed.');
    },
    [clearAdminSession]
  );

  const checkAdminStatus = useCallback(async () => {
    if (isAdminAuthenticated) {
      setStatusLoading(false);
      return;
    }
    setStatusLoading(true);
    setAuthError('');
    try {
      const res = await getAdminStatus();
      setAuthStatus(res);
    } catch (err) {
      setAuthStatus(null);
      setAuthError(
        err instanceof Error ? err.message : 'Unable to reach Admin service.'
      );
    } finally {
      setStatusLoading(false);
    }
  }, [isAdminAuthenticated]);

  // Check initial Admin configuration status
  useEffect(() => {
    void checkAdminStatus();
  }, [checkAdminStatus]);

  const loadDashboardData = useCallback(async () => {
    if (!adminToken) return;
    setInboxLoading(true);
    setActionError('');
    try {
      const [items] = await Promise.all([
        fetchAdminFeedback(adminToken),
        refreshCustomCatalog(),
      ]);
      setFeedbackList(items);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setInboxLoading(false);
    }
  }, [adminToken, handleAuthError, refreshCustomCatalog]);

  useEffect(() => {
    if (isAdminAuthenticated && adminToken) {
      void loadDashboardData();
    }
  }, [adminToken, isAdminAuthenticated, loadDashboardData]);

  // Load genre lookup map for Search Catalog results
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

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (!passwordInput.trim()) {
      setAuthError('Please enter your admin password.');
      return;
    }

    if (authStatus?.needsSetup) {
      if (passwordInput.trim().length < 6) {
        setAuthError('Password must be at least 6 characters.');
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setAuthError('Passwords do not match.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const session = authStatus?.needsSetup
        ? await claimAdminPassword(passwordInput.trim())
        : await loginAdmin(passwordInput);
      setAdminSession(session.token, session.expiresAtMs);
      setPasswordInput('');
      setConfirmPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleToggleFeedbackStatus = async (entry: FeedbackSubmission) => {
    if (!adminToken) return;
    setActionError('');
    const nextStatus: FeedbackStatus = entry.status === 'added' ? 'pending' : 'added';
    try {
      const updated = await updateFeedbackStatus(adminToken, entry.id, nextStatus);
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
    if (!adminToken) return;
    setActionError('');
    try {
      await deleteFeedback(adminToken, id);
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
    if (!adminToken) return;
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
      await createAdminCatalogItem(adminToken, {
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
    if (!adminToken) return;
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
      const created = await createAdminCatalogItem(adminToken, {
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
      setActionBanner(`Published "${created.title}" across Home, ${customType === 'tv' ? 'TV Shows' : 'Movies'}, and Search.`);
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
    if (!adminToken) return;
    setActionError('');
    try {
      await deleteAdminCatalogItem(adminToken, item.id);
      await refreshCustomCatalog();
      setConfirmDeleteCatalogId(null);
      setActionBanner(`Removed "${item.title}" from Admin additions.`);
    } catch (err) {
      handleAuthError(err);
    }
  };

  const pendingCount = useMemo(
    () => feedbackList.filter((f) => f.status === 'pending').length,
    [feedbackList]
  );

  const filteredFeedback = useMemo(() => {
    if (inboxFilter === 'all') return feedbackList;
    return feedbackList.filter((f) => f.status === inboxFilter);
  }, [feedbackList, inboxFilter]);

  const existingCatalogKeys = useMemo(() => {
    const set = new Set<string>();
    for (const item of customCatalog) {
      if (item.source === 'catalog' && item.tmdbId) {
        set.add(`${item.mediaType}_${item.tmdbId}`);
      }
    }
    return set;
  }, [customCatalog]);

  // Locked View (Auth Gate)
  if (!isAdminAuthenticated) {
    return (
      <div className="max-w-md mx-auto px-5 py-16 sm:py-24">
        <div className="bg-[#0F1420] border border-white/15 rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#0050AA]/30 border border-[#0050AA] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-[#FFF000]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#FFF000]">
                LIDLFLIX Admin
              </p>
              <h1 className="font-display text-2xl font-bold text-white">
                {authStatus?.needsSetup ? 'Set Admin Password' : 'Admin Sign In'}
              </h1>
            </div>
          </div>

          {statusLoading ? (
            <div className="h-28 rounded-xl bg-[#07090F] animate-pulse" />
          ) : !authStatus ? (
            <div className="space-y-4">
              <p role="alert" className="text-xs text-[#FCA5A5] leading-relaxed">
                {authError || 'Could not reach the Admin service right now.'}
              </p>
              <button
                type="button"
                onClick={() => void checkAdminStatus()}
                className="w-full px-5 py-3 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Connection</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                {authStatus?.needsSetup
                  ? 'First-time setup: enter your chosen admin password below. It is hashed and stored securely on the server.'
                  : 'Enter your admin password to manage viewer requests and add movies or TV shows.'}
              </p>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#CBD5E1]">
                  {authStatus?.needsSetup ? 'New Admin Password' : 'Password'}
                </span>
                <input
                  type="password"
                  autoFocus
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                />
              </label>

              {authStatus?.needsSetup && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#CBD5E1]">Confirm Password</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmPasswordInput}
                    onChange={(e) => setConfirmPasswordInput(e.target.value)}
                    placeholder="Re-enter admin password"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                  />
                </label>
              )}

              {authError && (
                <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full px-5 py-3 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] font-display font-bold text-sm cursor-pointer disabled:opacity-60 transition-transform active:scale-[0.99]"
              >
                {authSubmitting
                  ? 'Verifying...'
                  : authStatus?.needsSetup
                    ? 'Save Password & Unlock'
                    : 'Unlock Admin'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // Unlocked Admin Console
  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10 space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-[#FFF000]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Admin Console</span>
          </div>
          <h1 className="font-display text-3xl font-bold text-white">
            Requests &amp; Catalog Manager
          </h1>
          <p className="text-xs font-mono text-[#94A3B8] tabular-nums">
            {pendingCount} pending {pendingCount === 1 ? 'request' : 'requests'} ·{' '}
            {customCatalog.length} published {customCatalog.length === 1 ? 'addition' : 'additions'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadDashboardData()}
            disabled={inboxLoading}
            className="px-3.5 py-2 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#0050AA] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${inboxLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={clearAdminSession}
            className="px-4 py-2 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#E60A14] text-xs font-semibold text-[#FCA5A5] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Lock Admin</span>
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('inbox')}
          className={`px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'inbox'
              ? 'bg-[#FFF000] text-[#07090F]'
              : 'bg-[#0F1420] border border-white/10 text-[#CBD5E1] hover:text-white'
          }`}
        >
          <Inbox className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Requests &amp; Feedback</span>
          <span
            className={`px-2 py-0.5 rounded-md text-xs font-mono tabular-nums ${
              activeTab === 'inbox'
                ? 'bg-[#07090F]/15 text-[#07090F]'
                : 'bg-[#07090F] text-[#FFF000]'
            }`}
          >
            {feedbackList.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('catalog')}
          className={`px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
            activeTab === 'catalog'
              ? 'bg-[#FFF000] text-[#07090F]'
              : 'bg-[#0F1420] border border-white/10 text-[#CBD5E1] hover:text-white'
          }`}
        >
          <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Movies &amp; TV Manager</span>
          <span
            className={`px-2 py-0.5 rounded-md text-xs font-mono tabular-nums ${
              activeTab === 'catalog'
                ? 'bg-[#07090F]/15 text-[#07090F]'
                : 'bg-[#07090F] text-[#FFF000]'
            }`}
          >
            {customCatalog.length}
          </span>
        </button>
      </div>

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

      {/* TAB 1: Requests & Feedback Inbox */}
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
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                    inboxFilter === tab.id
                      ? 'bg-[#0050AA] border-[#0050AA] text-white'
                      : 'bg-[#0F1420] border-white/10 text-[#CBD5E1] hover:border-white/30'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {inboxLoading && feedbackList.length === 0 ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-28 rounded-2xl bg-[#0F1420] animate-pulse" />
              ))}
            </div>
          ) : filteredFeedback.length === 0 ? (
            <div className="bg-[#0F1420] border border-white/10 rounded-2xl p-10 text-center space-y-2">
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
                    className="bg-[#0F1420] border border-white/10 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`px-2 py-0.5 rounded-md font-mono font-semibold uppercase ${
                            isAdded
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-[#FFF000]/15 text-[#FFF000] border border-[#FFF000]/30'
                          }`}
                        >
                          {isAdded ? 'Added' : 'Pending'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#07090F] border border-white/10 text-[#CBD5E1] font-medium">
                          {entry.topic}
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
                          className="px-3 py-1.5 rounded-lg bg-[#0050AA] hover:bg-[#0060CC] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Search className="w-3.5 h-3.5" />
                          <span>Find &amp; Add</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleToggleFeedbackStatus(entry)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          isAdded
                            ? 'bg-[#07090F] border-white/15 text-[#CBD5E1] hover:border-white/35'
                            : 'bg-[#FFF000] border-[#FFF000] text-[#07090F] hover:brightness-95'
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
                            className="px-2.5 py-1.5 rounded-lg bg-[#07090F] border border-white/15 text-xs text-[#CBD5E1] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteFeedbackId(entry.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#07090F] border border-white/15 hover:border-[#E60A14] text-xs font-semibold text-[#FCA5A5] inline-flex items-center gap-1 cursor-pointer"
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

      {/* TAB 2: Movies & TV Manager */}
      {activeTab === 'catalog' && (
        <section className="space-y-8">
          {/* Add Panel */}
          <div className="bg-[#0F1420] border border-white/10 rounded-2xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">
                  Add Movie or TV Show
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Search existing titles to feature them, or publish a custom stream URL.
                </p>
              </div>

              <div className="inline-flex p-1 rounded-xl bg-[#07090F] border border-white/10 self-start">
                <button
                  type="button"
                  onClick={() => setAddMode('search')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    addMode === 'search'
                      ? 'bg-[#0050AA] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Search Catalog</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddMode('custom')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    addMode === 'custom'
                      ? 'bg-[#0050AA] text-white'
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
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                    />
                  </div>

                  <select
                    value={catalogSearchKind}
                    onChange={(e) =>
                      setCatalogSearchKind(e.target.value as 'both' | 'movie' | 'tv')
                    }
                    aria-label="Filter media type"
                    className="px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 text-sm text-white"
                  >
                    <option value="both">Movies &amp; TV</option>
                    <option value="movie">Movies Only</option>
                    <option value="tv">TV Shows Only</option>
                  </select>

                  <button
                    type="submit"
                    disabled={searchingCatalog}
                    className="px-5 py-2.5 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] text-sm font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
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
                          className="bg-[#07090F] border border-white/10 rounded-xl p-3 flex items-center gap-3.5"
                        >
                          <div className="w-14 h-20 rounded-lg overflow-hidden bg-[#0F1420] shrink-0">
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
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                              alreadyAdded
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 cursor-default'
                                : 'bg-[#FFF000] hover:brightness-95 text-[#07090F] disabled:opacity-60'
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 text-sm text-white"
                    >
                      <option value="movie">Movie</option>
                      <option value="tv">TV Show</option>
                    </select>
                  </label>

                  <label className="block space-y-1.5 sm:col-span-2">
                    <span className="text-xs font-semibold text-[#CBD5E1]">Title</span>
                    <input
                      type="text"
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="e.g. Indie Feature Film"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white font-mono"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#CBD5E1]">Genre</span>
                    <select
                      value={customGenre}
                      onChange={(e) => setCustomGenre(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 text-sm text-white"
                    >
                      {CUSTOM_GENRE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white font-mono"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submittingCustom}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#FFF000] hover:brightness-95 text-[#07090F] text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{submittingCustom ? 'Publishing...' : 'Publish to LIDLFLIX'}</span>
                </button>
              </form>
            )}
          </div>

          {/* Published Additions List */}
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
              <div className="bg-[#0F1420] border border-white/10 rounded-2xl p-8 text-center">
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
                      className="bg-[#0F1420] border border-white/10 rounded-2xl p-4 flex items-center gap-4"
                    >
                      <div className="w-14 h-20 rounded-lg overflow-hidden bg-[#07090F] shrink-0">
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-[#07090F] border border-white/10 text-[10px] font-mono uppercase text-[#FFF000]">
                            {item.source === 'custom' ? 'Custom Stream' : 'Catalog'}
                          </span>
                          <span className="text-[11px] font-mono text-[#94A3B8] tabular-nums">
                            {item.mediaType === 'tv' ? 'TV' : 'Movie'} · {item.year || 'TBA'} ·{' '}
                            {item.genre}
                          </span>
                        </div>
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
                          className="px-3 py-1.5 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Watch</span>
                        </button>

                        {item.source === 'catalog' && item.tmdbId && (
                          <button
                            type="button"
                            onClick={() => onSelectCatalogDetails(item.mediaType, item.tmdbId!)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#07090F] border border-white/15 hover:border-[#0050AA] text-xs font-semibold text-white cursor-pointer"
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
                              className="px-2 py-1.5 rounded-lg bg-[#07090F] border border-white/15 text-xs text-[#CBD5E1] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCatalogId(item.id)}
                            className="w-8 h-8 rounded-lg bg-[#07090F] border border-white/15 hover:border-[#E60A14] text-[#FCA5A5] flex items-center justify-center cursor-pointer"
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
    </div>
  );
}
