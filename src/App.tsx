import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import {
  AlertTriangle,
  Ban,
  Coffee,
  ExternalLink,
  LogIn,
  Megaphone,
  Sparkles,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { AccessKeyGate } from './components/AccessKeyGate';
import { AccountModal } from './components/AccountModal';
import { AuthModal } from './components/AuthModal';
import { BrandMark } from './components/BrandMark';
import { Day1BlessingModal } from './components/Day1BlessingModal';
import { DonateModal } from './components/DonateModal';
import { EmailLinkCompletionOverlay } from './components/EmailLinkCompletionOverlay';
import { ErrorBoundary } from './components/ErrorBoundary';
import { JoinPartyModal } from './components/JoinPartyModal';
import { LgbtqThemeParticles } from './components/LgbtqThemeParticles';
import { Navbar, NavTab } from './components/Navbar';
import { WinterThemeSnow } from './components/WinterThemeSnow';
import { WhatsNewBanner } from './components/WhatsNewBanner';
import { AccountProvider, useAccount } from './context/AccountContext';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { BodyCamsProvider } from './context/BodyCamsContext';
import { MessagesProvider } from './context/MessagesContext';
import { PresenceProvider, usePresence } from './context/PresenceContext';
import { ProfileProvider } from './context/ProfileContext';
import { SiteConfigProvider, useSiteConfig } from './context/SiteConfigContext';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { useWatchParty, WatchPartyProvider } from './context/WatchPartyContext';
import { AdminKeysPage } from './pages/AdminKeysPage';
import { AdminPage } from './pages/AdminPage';
import { BodyCamsPage } from './pages/BodyCamsPage';
import { BodyCamWatchPage } from './pages/BodyCamWatchPage';
import { ComingSoonPage } from './pages/ComingSoonPage';
import { CustomWatchPage } from './pages/CustomWatchPage';
import { ExplorePage } from './pages/ExplorePage';
import { HomePage } from './pages/HomePage';
import { CasinoPage } from './pages/CasinoPage';
import { LiveRoomPage } from './pages/LiveRoomPage';
import { MovieDetailsPage } from './pages/MovieDetailsPage';
import { MovieMarathonPage } from './pages/MovieMarathonPage';
import { PlatformsPage } from './pages/PlatformsPage';
import { ProfilesPage } from './pages/ProfilesPage';
import { ReferPage } from './pages/ReferPage';
import { SurpriseMePage } from './pages/SurpriseMePage';
import { TvDetailsPage } from './pages/TvDetailsPage';
import { WatchPage } from './pages/WatchPage';
import { submitMaintenanceSignupToFirestore } from './services/firebaseAdmin';
import { MediaKind } from './types/tmdb';
import type { WatchPartyRoomState } from './types/watchParty';
import { WATCH_REGIONS, WatchRegionCode } from './utils/streamingPlatforms';
import { isCasinoPageId, type CasinoPageId } from './types/casino';

type AppRoute =
  | { view: 'landing'; page?: CasinoPageId }
  | { view: 'profiles' }
  | { view: 'browse' }
  | {
      view: 'platforms';
      provider?: string;
      mediaType?: MediaKind;
      region?: WatchRegionCode;
      page?: number;
      genreId?: number;
      sortBy?: string;
      scope?: 'exclusives' | 'all';
    }
  | { view: 'movies'; genreId?: number; page?: number; sortBy?: string }
  | { view: 'tv'; genreId?: number; page?: number; sortBy?: string }
  | { view: 'coming-soon' }
  | { view: 'live' }
  | { view: 'marathons'; marathonId?: string }
  | { view: 'bodycams' }
  | { view: 'bodycams-watch'; videoId: string; partyCode?: string }
  | { view: 'party-invite'; partyCode: string }
  | { view: 'surprise' }
  | { view: 'search'; query?: string }
  | { view: 'mylist' }
  | { view: 'refer' }
  | { view: 'admin' }
  | { view: 'keys'; targetUid?: string }
  | { view: 'watch-custom'; customId: string }
  | { view: 'movie-details'; tmdbId: number }
  | { view: 'tv-details'; tmdbId: number }
  | {
      view: 'watch';
      mediaType: MediaKind;
      tmdbId: number;
      season?: number;
      episode?: number;
      partyCode?: string;
    };

const PENDING_PARTY_STORAGE_KEY = 'lidlflix_pending_party_code';

function normalizePartyCode(raw: string | null | undefined): string {
  const cleaned = (raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  return cleaned.length >= 4 ? cleaned : '';
}

function readStoredPendingInviteCode(): string {
  try {
    return normalizePartyCode(window.sessionStorage.getItem(PENDING_PARTY_STORAGE_KEY));
  } catch {
    return '';
  }
}

function writeStoredPendingInviteCode(code: string): void {
  try {
    if (code) {
      window.sessionStorage.setItem(PENDING_PARTY_STORAGE_KEY, code);
    } else {
      window.sessionStorage.removeItem(PENDING_PARTY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function getLocationParts(): {
  pathname: string;
  rawPathname: string;
  params: URLSearchParams;
} {
  const rawHash = window.location.hash;
  const rawPathname = window.location.pathname;
  let pathname = rawPathname;
  let hashSearch = '';

  if (rawHash && rawHash.startsWith('#')) {
    const stripped = rawHash.slice(1);
    const qIdx = stripped.indexOf('?');
    const hashPath = qIdx >= 0 ? stripped.slice(0, qIdx) : stripped;
    hashSearch = qIdx >= 0 ? stripped.slice(qIdx + 1) : '';
    pathname = hashPath.startsWith('/') ? hashPath : `/${hashPath}`;
  }

  // Merge query parameters from both window.location.search and hash query (hash takes precedence)
  const params = new URLSearchParams(window.location.search);
  if (hashSearch) {
    const hashParams = new URLSearchParams(hashSearch);
    hashParams.forEach((value, key) => {
      params.set(key, value);
    });
  }

  return { pathname, rawPathname, params };
}

function extractPartyCodeFromLocation(): string {
  const { pathname, rawPathname, params } = getLocationParts();
  const pathMatch =
    pathname.match(/\/party\/([a-zA-Z0-9_-]{4,12})\/?$/i) ||
    rawPathname.match(/\/party\/([a-zA-Z0-9_-]{4,12})\/?$/i);
  if (pathMatch) {
    const code = normalizePartyCode(pathMatch[1]);
    if (code) return code;
  }
  return normalizePartyCode(params.get('party'));
}

function getNormalizedBasePathname(): string {
  const cleaned = window.location.pathname.replace(/\/party\/[a-zA-Z0-9_-]+\/?$/i, '/');
  return cleaned || '/';
}

function parsePageParam(raw: string | null): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.min(500, Math.floor(num));
}

function parseLocationToRoute(): AppRoute {
  const { pathname, rawPathname, params } = getLocationParts();
  const queryPartyCode = normalizePartyCode(params.get('party'));

  const partyRouteMatch =
    pathname.match(/\/party\/([a-zA-Z0-9_-]{4,12})\/?$/i) ||
    rawPathname.match(/\/party\/([a-zA-Z0-9_-]{4,12})\/?$/i);
  if (partyRouteMatch) {
    const code = normalizePartyCode(partyRouteMatch[1]);
    if (code) {
      return { view: 'party-invite', partyCode: code };
    }
  }

  const movieMatch = pathname.match(/\/movie\/(\d+)\/?$/);
  if (movieMatch) {
    return { view: 'movie-details', tmdbId: Number(movieMatch[1]) };
  }

  const tvMatch = pathname.match(/\/tv\/(\d+)\/?$/);
  if (tvMatch) {
    return { view: 'tv-details', tmdbId: Number(tvMatch[1]) };
  }

  const watchMatch = pathname.match(/\/watch\/(movie|tv)\/(\d+)\/?$/);
  if (watchMatch) {
    const mediaType = watchMatch[1] as MediaKind;
    const tmdbId = Number(watchMatch[2]);
    const season = Number(params.get('s')) || 1;
    const episode = Number(params.get('e')) || 1;
    return {
      view: 'watch',
      mediaType,
      tmdbId,
      season: mediaType === 'tv' ? season : undefined,
      episode: mediaType === 'tv' ? episode : undefined,
      partyCode: queryPartyCode || undefined,
    };
  }

  const customWatchMatch = pathname.match(/\/watch\/custom\/([a-zA-Z0-9_-]+)\/?$/);
  if (customWatchMatch) {
    return { view: 'watch-custom', customId: customWatchMatch[1] };
  }

  if (pathname.endsWith('/profiles')) {
    return { view: 'profiles' };
  }
  if (pathname.endsWith('/browse')) {
    return { view: 'browse' };
  }
  if (pathname.endsWith('/platforms')) {
    const provider = params.get('provider') || undefined;
    const rawType = params.get('type');
    const mediaType: MediaKind | undefined =
      rawType === 'tv' || rawType === 'movie' ? rawType : undefined;
    const rawRegion = params.get('region')?.toUpperCase();
    const region = WATCH_REGIONS.some((r) => r.code === rawRegion)
      ? (rawRegion as WatchRegionCode)
      : undefined;
    const page = parsePageParam(params.get('page'));
    const genreId = Number(params.get('genre')) || 0;
    const sortBy = params.get('sort') || undefined;
    const rawScope = params.get('scope');
    const scope = rawScope === 'all' || rawScope === 'exclusives' ? rawScope : undefined;
    return { view: 'platforms', provider, mediaType, region, page, genreId, sortBy, scope };
  }
  if (pathname.endsWith('/movies')) {
    const genreId = Number(params.get('genre')) || 0;
    const page = parsePageParam(params.get('page'));
    const sortBy = params.get('sort') || undefined;
    return { view: 'movies', genreId, page, sortBy };
  }
  if (pathname.endsWith('/tv')) {
    const genreId = Number(params.get('genre')) || 0;
    const page = parsePageParam(params.get('page'));
    const sortBy = params.get('sort') || undefined;
    return { view: 'tv', genreId, page, sortBy };
  }
  const bodyCamWatchMatch = pathname.match(/\/bodycams\/watch\/([a-zA-Z0-9_-]{11})\/?$/);
  if (bodyCamWatchMatch) {
    return {
      view: 'bodycams-watch',
      videoId: bodyCamWatchMatch[1],
      partyCode: queryPartyCode || undefined,
    };
  }
  if (pathname.endsWith('/bodycams')) {
    return { view: 'bodycams' };
  }
  if (pathname.endsWith('/coming-soon')) {
    return { view: 'coming-soon' };
  }
  if (pathname.endsWith('/live')) {
    return { view: 'live' };
  }
  const marathonMatch = pathname.match(/\/marathons(?:\/([a-zA-Z0-9_-]+))?\/?$/);
  if (marathonMatch) {
    return { view: 'marathons', marathonId: marathonMatch[1] };
  }
  if (pathname.endsWith('/surprise')) {
    return { view: 'surprise' };
  }
  if (pathname.endsWith('/search')) {
    return { view: 'search', query: params.get('q') || '' };
  }
  if (pathname.endsWith('/my-list')) {
    return { view: 'mylist' };
  }
  if (pathname.endsWith('/refer')) {
    return { view: 'refer' };
  }
  if (/\/admin\/?$/.test(pathname)) {
    return { view: 'admin' };
  }
  if (/\/keys\/?$/.test(pathname)) {
    const targetUid = params.get('uid')?.trim() || undefined;
    return { view: 'keys', targetUid };
  }

  if (queryPartyCode) {
    return { view: 'party-invite', partyCode: queryPartyCode };
  }

  const casinoMatch = pathname.match(/\/([a-z-]+)\/?$/i);
  if (casinoMatch) {
    const slug = casinoMatch[1].toLowerCase();
    if (slug === 'live-casino') {
      return { view: 'landing', page: 'live' };
    }
    if (isCasinoPageId(slug)) {
      return { view: 'landing', page: slug };
    }
  }

  return { view: 'landing' };
}

function routeToHash(route: AppRoute): string {
  switch (route.view) {
    case 'landing':
      if (!route.page || route.page === 'home') return '#/';
      return route.page === 'live' ? '#/live-casino' : `#/${route.page}`;
    case 'profiles':
      return '#/profiles';
    case 'browse':
      return '#/browse';
    case 'platforms': {
      const qs = new URLSearchParams();
      if (route.provider) qs.set('provider', route.provider);
      if (route.mediaType) qs.set('type', route.mediaType);
      if (route.region) qs.set('region', route.region);
      if (route.genreId) qs.set('genre', String(route.genreId));
      if (route.sortBy && route.sortBy !== 'popularity.desc') qs.set('sort', route.sortBy);
      if (route.scope === 'all') qs.set('scope', 'all');
      if (route.page && route.page > 1) qs.set('page', String(route.page));
      const query = qs.toString();
      return query ? `#/platforms?${query}` : '#/platforms';
    }
    case 'movies': {
      const qs = new URLSearchParams();
      if (route.genreId) qs.set('genre', String(route.genreId));
      if (route.sortBy && route.sortBy !== 'popularity.desc') qs.set('sort', route.sortBy);
      if (route.page && route.page > 1) qs.set('page', String(route.page));
      const query = qs.toString();
      return query ? `#/movies?${query}` : '#/movies';
    }
    case 'tv': {
      const qs = new URLSearchParams();
      if (route.genreId) qs.set('genre', String(route.genreId));
      if (route.sortBy && route.sortBy !== 'popularity.desc') qs.set('sort', route.sortBy);
      if (route.page && route.page > 1) qs.set('page', String(route.page));
      const query = qs.toString();
      return query ? `#/tv?${query}` : '#/tv';
    }
    case 'coming-soon':
      return '#/coming-soon';
    case 'live':
      return '#/live';
    case 'marathons':
      return route.marathonId
        ? `#/marathons/${encodeURIComponent(route.marathonId)}`
        : '#/marathons';
    case 'bodycams':
      return '#/bodycams';
    case 'bodycams-watch':
      return `#/bodycams/watch/${encodeURIComponent(route.videoId)}`;
    case 'party-invite':
      return `#/party/${encodeURIComponent(route.partyCode)}`;
    case 'surprise':
      return '#/surprise';
    case 'search':
      return route.query ? `#/search?q=${encodeURIComponent(route.query)}` : '#/search';
    case 'mylist':
      return '#/my-list';
    case 'refer':
      return '#/refer';
    case 'admin':
      return '#/admin';
    case 'keys':
      return route.targetUid
        ? `#/keys?uid=${encodeURIComponent(route.targetUid)}`
        : '#/keys';
    case 'watch-custom':
      return `#/watch/custom/${route.customId}`;
    case 'movie-details':
      return `#/movie/${route.tmdbId}`;
    case 'tv-details':
      return `#/tv/${route.tmdbId}`;
    case 'watch':
      return route.mediaType === 'tv'
        ? `#/watch/tv/${route.tmdbId}?s=${route.season || 1}&e=${route.episode || 1}`
        : `#/watch/movie/${route.tmdbId}`;
  }
}

function LidlflixRouterShell() {
  const {
    user,
    authChecking,
    accessChecking,
    authModalMode,
    hasActiveAccessKey,
    openAuthModal,
    logout,
    updateThemePreference,
    markDay1BlessingSeen,
  } = useAccount();
  const { toastMessage, showToast, dismissToast, getHistoryEntry } = useLibrary();
  const {
    getCustomItemByNumericId,
    isAdminAuthenticated,
    adminAuthChecking,
    adminDay1Preview,
    setAdminDay1Preview,
  } = useAdmin();
  const { siteConfig, siteConfigLoaded } = useSiteConfig();
  const bodyCamsDisabled = siteConfig.bodyCamsEnabled === false;
  const referralsDisabled = siteConfig.referralsEnabled === false;
  const watchTogetherDisabled = siteConfig.watchTogetherEnabled === false;
  const { setCurrentView } = usePresence();
  const { room, accountDisplayName, openJoinModal, joinRoom } = useWatchParty();
  const [route, setRoute] = useState<AppRoute>(() => parseLocationToRoute());
  const [pendingInviteCode, setPendingInviteCode] = useState<string>(() => {
    const fromUrl = extractPartyCodeFromLocation();
    if (fromUrl) {
      writeStoredPendingInviteCode(fromUrl);
      return fromUrl;
    }
    return readStoredPendingInviteCode();
  });
  const [isAutoJoiningInvite, setIsAutoJoiningInvite] = useState(false);
  const [isDonateOpen, setIsDonateOpen] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifySubmitted, setNotifySubmitted] = useState(false);
  const [notifySubmitting, setNotifySubmitting] = useState(false);
  const [notifyError, setNotifyError] = useState('');
  const [dismissedAnnouncementVersion, setDismissedAnnouncementVersion] = useState<string>(() => {
    try {
      return window.localStorage.getItem('lidlflix_dismissed_announcement') || '';
    } catch {
      return '';
    }
  });
  const isMountedRef = useRef(true);
  const autoJoiningCodeRef = useRef<string | null>(null);
  const promptedInviteCodeRef = useRef<string | null>(null);
  const lastUnlockedRouteRef = useRef<AppRoute | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setCurrentView(route.view);
  }, [route.view, setCurrentView]);

  useEffect(() => {
    const onLocationChange = () => {
      setRoute(parseLocationToRoute());
      const urlPartyCode = extractPartyCodeFromLocation();
      if (urlPartyCode) {
        writeStoredPendingInviteCode(urlPartyCode);
        promptedInviteCodeRef.current = null;
        setPendingInviteCode(urlPartyCode);
      }
    };
    window.addEventListener('popstate', onLocationChange);
    window.addEventListener('hashchange', onLocationChange);
    return () => {
      window.removeEventListener('popstate', onLocationChange);
      window.removeEventListener('hashchange', onLocationChange);
    };
  }, []);

  const navigate = useCallback((nextRoute: AppRoute, replace = false) => {
    const nextHash = routeToHash(nextRoute);
    const nextUrl = `${getNormalizedBasePathname()}${nextHash}`;
    if (replace) {
      window.history.replaceState({}, '', nextUrl);
    } else {
      window.history.pushState({}, '', nextUrl);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setRoute(nextRoute);
  }, []);

  const handleNavigateTab = useCallback(
    (tab: NavTab) => {
      if (tab === 'home') navigate({ view: 'browse' });
      else if (tab === 'platforms') navigate({ view: 'platforms' });
      else if (tab === 'movies') navigate({ view: 'movies', genreId: 0 });
      else if (tab === 'tv') navigate({ view: 'tv', genreId: 0 });
      else if (tab === 'coming-soon') navigate({ view: 'coming-soon' });
      else if (tab === 'live') navigate({ view: 'live' });
      else if (tab === 'marathons') navigate({ view: 'marathons' });
      else if (tab === 'bodycams') navigate({ view: 'bodycams' });
      else if (tab === 'surprise') navigate({ view: 'surprise' });
      else if (tab === 'search') navigate({ view: 'search', query: '' });
      else if (tab === 'mylist') navigate({ view: 'mylist' });
      else if (tab === 'refer') navigate({ view: 'refer' });
    },
    [navigate]
  );

  const handleSelectDetails = useCallback(
    (mediaType: MediaKind, tmdbId: number) => {
      if (tmdbId < 0) {
        const custom = getCustomItemByNumericId(tmdbId);
        if (custom) {
          navigate({ view: 'watch-custom', customId: custom.id });
          return;
        }
      }
      navigate(
        mediaType === 'tv'
          ? { view: 'tv-details', tmdbId }
          : { view: 'movie-details', tmdbId }
      );
    },
    [getCustomItemByNumericId, navigate]
  );

  const handleWatch = useCallback(
    (mediaType: MediaKind, tmdbId: number, season?: number, episode?: number, replace = false) => {
      if (tmdbId < 0) {
        const custom = getCustomItemByNumericId(tmdbId);
        if (custom) {
          navigate({ view: 'watch-custom', customId: custom.id }, replace);
          return;
        }
      }
      if (mediaType === 'tv') {
        const hist = getHistoryEntry('tv', tmdbId);
        const targetSeason = season ?? (hist?.seasonNumber && hist.seasonNumber >= 1 ? hist.seasonNumber : 1);
        const targetEpisode = episode ?? (hist?.episodeNumber && hist.episodeNumber >= 1 ? hist.episodeNumber : 1);
        navigate({ view: 'watch', mediaType: 'tv', tmdbId, season: targetSeason, episode: targetEpisode }, replace);
      } else {
        navigate({ view: 'watch', mediaType: 'movie', tmdbId }, replace);
      }
    },
    [getCustomItemByNumericId, getHistoryEntry, navigate]
  );

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate({ view: 'browse' });
    }
  }, [navigate]);

  const clearPendingInvite = useCallback(() => {
    autoJoiningCodeRef.current = null;
    promptedInviteCodeRef.current = null;
    writeStoredPendingInviteCode('');
    setPendingInviteCode('');
    setIsAutoJoiningInvite(false);
  }, []);

  const handleJoinedPartyRoom = useCallback(
    (joinedRoom: WatchPartyRoomState, replace = false) => {
      clearPendingInvite();
      if (joinedRoom.mediaType === 'bodycam' && joinedRoom.videoId) {
        navigate({ view: 'bodycams-watch', videoId: joinedRoom.videoId }, replace);
        return;
      }
      if (joinedRoom.mediaType === 'bodycam') {
        navigate({ view: 'bodycams' }, replace);
        return;
      }
      navigate(
        {
          view: 'watch',
          mediaType: joinedRoom.mediaType,
          tmdbId: joinedRoom.tmdbId,
          season: joinedRoom.mediaType === 'tv' ? joinedRoom.season : undefined,
          episode: joinedRoom.mediaType === 'tv' ? joinedRoom.episode : undefined,
        },
        replace
      );
    },
    [clearPendingInvite, navigate]
  );

  const handleDismissInvite = useCallback(() => {
    if (!pendingInviteCode) return;
    clearPendingInvite();
    if (route.view === 'party-invite') {
      navigate({ view: 'browse' }, true);
    }
  }, [clearPendingInvite, navigate, pendingInviteCode, route.view]);

  // Website Maintenance & Access Key gate flags (evaluated before invite auto-join)
  const nowMs = Date.now();
  const isScheduledMaintenanceActive =
    Boolean(siteConfig.maintenanceStartsAtMs && siteConfig.maintenanceEndsAtMs) &&
    nowMs >= siteConfig.maintenanceStartsAtMs! &&
    nowMs <= siteConfig.maintenanceEndsAtMs!;
  const isMaintenanceActive = siteConfig.maintenanceMode || isScheduledMaintenanceActive;
  const isMaintenanceBlocked = Boolean(
    siteConfigLoaded &&
      isMaintenanceActive &&
      route.view !== 'admin' &&
      route.view !== 'keys' &&
      !adminAuthChecking &&
      !isAdminAuthenticated
  );
  const isSuspendedBlocked = Boolean(
    user?.suspended && route.view !== 'admin' && route.view !== 'keys' && !isAdminAuthenticated
  );
  const isAccessKeyBlocked = Boolean(
    (siteConfig.requireAccessKey ?? true) && !isAdminAuthenticated && !hasActiveAccessKey
  );
  const isAppUnlocked = Boolean(
    siteConfigLoaded &&
      !adminAuthChecking &&
      !authChecking &&
      !accessChecking &&
      !isMaintenanceBlocked &&
      !isSuspendedBlocked &&
      !isAccessKeyBlocked &&
      route.view !== 'admin' &&
      route.view !== 'keys'
  );

  // Seamlessly resolve shared Watch Together invite links once gates & auth settle
  useEffect(() => {
    if (!pendingInviteCode || !isAppUnlocked || watchTogetherDisabled) return;

    // An auto-join request for this exact code is already in flight
    if (autoJoiningCodeRef.current === pendingInviteCode) return;

    // Already connected to this invited room
    if (room?.code === pendingInviteCode) {
      clearPendingInvite();
      if (route.view === 'party-invite') {
        handleJoinedPartyRoom(room, true);
      }
      return;
    }

    // Signed-out visitor: prompt Sign In / Create Account while preserving pendingInviteCode
    if (!user || !accountDisplayName) {
      if (!authModalMode && promptedInviteCodeRef.current !== pendingInviteCode) {
        promptedInviteCodeRef.current = pendingInviteCode;
        openJoinModal(pendingInviteCode);
      }
      return;
    }

    // Signed-in visitor: auto-join and jump straight into the room's active stream
    const codeToJoin = pendingInviteCode;
    autoJoiningCodeRef.current = codeToJoin;
    setIsAutoJoiningInvite(true);

    void (async () => {
      try {
        const joinedRoom = await joinRoom(codeToJoin);
        if (!isMountedRef.current) return;
        handleJoinedPartyRoom(joinedRoom, true);
        showToast(`Joined Watch Party ${joinedRoom.code}`);
      } catch (err) {
        if (!isMountedRef.current) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Watch Together room not found or has expired.';
        clearPendingInvite();
        if (route.view === 'party-invite') {
          navigate({ view: 'browse' }, true);
        }
        openJoinModal(codeToJoin, message);
      }
    })();
  }, [
    accountDisplayName,
    authModalMode,
    clearPendingInvite,
    handleJoinedPartyRoom,
    isAppUnlocked,
    joinRoom,
    navigate,
    openJoinModal,
    pendingInviteCode,
    room,
    route.view,
    showToast,
    user,
    watchTogetherDisabled,
  ]);

  const toastEl = toastMessage ? (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm glass-elevated text-[#F8F7F3] px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-xs font-medium"
    >
      <span>{toastMessage}</span>
      <button
        type="button"
        onClick={dismissToast}
        className="text-[#CDD2E1] hover:text-[#F8F7F3] cursor-pointer"
        aria-label="Dismiss notification"
      >
        Dismiss
      </button>
    </div>
  ) : null;

  const isDay1ThemeActive = Boolean(
    (user?.emailVerified && user?.day1Blessed && user?.activeTheme === 'day1') ||
      (isAdminAuthenticated && adminDay1Preview)
  );
  const isWinterThemeActive = Boolean(
    !isDay1ThemeActive &&
      user?.emailVerified &&
      user?.winterBlessed &&
      user?.activeTheme === 'winter'
  );
  const isLgbtqThemeActive = Boolean(
    !isDay1ThemeActive &&
      !isWinterThemeActive &&
      user?.emailVerified &&
      user?.lgbtqBlessed &&
      user?.activeTheme === 'lgbtq'
  );

  useEffect(() => {
    const root = document.documentElement;
    if (isDay1ThemeActive) {
      root.classList.add('theme-day1');
    } else {
      root.classList.remove('theme-day1');
    }
    if (isWinterThemeActive) {
      root.classList.add('theme-winter');
    } else {
      root.classList.remove('theme-winter');
    }
    if (isLgbtqThemeActive) {
      root.classList.add('theme-lgbtq');
    } else {
      root.classList.remove('theme-lgbtq');
    }
    return () => {
      root.classList.remove('theme-day1');
      root.classList.remove('theme-winter');
      root.classList.remove('theme-lgbtq');
    };
  }, [isDay1ThemeActive, isWinterThemeActive, isLgbtqThemeActive]);

  useEffect(() => {
    if (route.view !== 'landing') {
      document.title = 'LIDLFLIX — Modern Movies, TV Shows & Watch Parties';
    }
  }, [route.view]);

  const lockToCover = useCallback(() => {
    if (route.view !== 'landing') {
      lastUnlockedRouteRef.current = route;
    }
    document.documentElement.classList.remove('player-pseudo-fullscreen');
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      void document.exitFullscreen().catch(() => {});
    }
    navigate({ view: 'landing' }, true);
    window.scrollTo({ top: 0 });
  }, [navigate, route]);

  // Global shortcuts: Shift + L toggles cover site lock/unlock; '/' jumps to Search when inside LIDLFLIX
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;

      // Couch/keyboard search shortcut inside LIDLFLIX
      if (!e.shiftKey && e.key === '/' && route.view !== 'landing' && route.view !== 'admin' && route.view !== 'keys') {
        e.preventDefault();
        navigate({ view: 'search' });
        return;
      }

      if (!e.shiftKey || e.key.toLowerCase() !== 'l') {
        return;
      }

      e.preventDefault();

      if (route.view === 'landing') {
        const resumeRoute =
          lastUnlockedRouteRef.current && lastUnlockedRouteRef.current.view !== 'landing'
            ? lastUnlockedRouteRef.current
            : user && !isAccessKeyBlocked
              ? ({ view: 'profiles' } as AppRoute)
              : ({ view: 'browse' } as AppRoute);
        navigate(resumeRoute);
        return;
      }

      lockToCover();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAccessKeyBlocked, lockToCover, navigate, route.view, user]);

  const showDay1BlessingModal = Boolean(
    user?.emailVerified &&
      user?.day1Blessed &&
      !user?.day1BlessingSeen &&
      !user?.suspended &&
      route.view !== 'landing' &&
      route.view !== 'admin' &&
      route.view !== 'keys' &&
      route.view !== 'watch' &&
      route.view !== 'watch-custom' &&
      !(siteConfig.maintenanceMode && !isAdminAuthenticated) &&
      !((siteConfig.requireAccessKey ?? true) && !isAdminAuthenticated && !hasActiveAccessKey)
  );

  const globalModals = (
    <>
      {!watchTogetherDisabled && (
        <JoinPartyModal
          onJoinedRoom={(joined) => handleJoinedPartyRoom(joined, route.view === 'party-invite')}
          onDismissInvite={handleDismissInvite}
        />
      )}
      <AuthModal />
      <EmailLinkCompletionOverlay />
      <AccountModal
        onOpenMyList={() => navigate({ view: 'mylist' })}
        onOpenAdminDashboard={() => navigate({ view: 'admin' })}
        onOpenAdminKeys={() => navigate({ view: 'keys' })}
      />
      <DonateModal isOpen={isDonateOpen} onClose={() => setIsDonateOpen(false)} />
      <Day1BlessingModal
        isOpen={showDay1BlessingModal}
        displayName={user?.displayName || user?.username || 'Founder'}
        onActivate={async () => {
          await updateThemePreference('day1', { markSeen: true });
          showToast('Day 1 Celestial theme activated.');
        }}
        onKeepClassic={async () => {
          await markDay1BlessingSeen();
        }}
      />
      {toastEl}
    </>
  );

  // Skip the "Who's Watching?" profiles route automatically if user is not logged in
  useEffect(() => {
    if (route.view === 'profiles' && !authChecking && !user) {
      navigate({ view: 'browse' }, true);
    }
  }, [authChecking, navigate, route.view, user]);

  // Only verified admins can open the Admin Panel (#/admin) or Key Panel (#/keys)
  useEffect(() => {
    if (
      (route.view === 'admin' || route.view === 'keys') &&
      !adminAuthChecking &&
      !isAdminAuthenticated
    ) {
      navigate({ view: 'browse' }, true);
    }
  }, [adminAuthChecking, isAdminAuthenticated, navigate, route.view]);

  // Feature flags: bounce visitors away from surfaces an admin has disabled
  useEffect(() => {
    if (bodyCamsDisabled && (route.view === 'bodycams' || route.view === 'bodycams-watch')) {
      navigate({ view: 'browse' }, true);
    }
    if (referralsDisabled && route.view === 'refer') {
      navigate({ view: 'browse' }, true);
    }
    if (watchTogetherDisabled && route.view === 'party-invite') {
      clearPendingInvite();
      navigate({ view: 'browse' }, true);
    }
  }, [
    bodyCamsDisabled,
    clearPendingInvite,
    navigate,
    referralsDisabled,
    route.view,
    watchTogetherDisabled,
  ]);

  const handleDismissAnnouncement = useCallback(() => {
    const ver = siteConfig.announcementVersion || 'v1';
    setDismissedAnnouncementVersion(ver);
    try {
      window.localStorage.setItem('lidlflix_dismissed_announcement', ver);
    } catch {
      // Ignore storage errors
    }
  }, [siteConfig.announcementVersion]);

  const overlayNav = route.view === 'browse';

  const announcementNowMs = Date.now();
  const announcementWindowActive =
    (!siteConfig.announcementStartsAtMs || announcementNowMs >= siteConfig.announcementStartsAtMs) &&
    (!siteConfig.announcementEndsAtMs || announcementNowMs <= siteConfig.announcementEndsAtMs);

  const showAnnouncementBanner =
    siteConfig.announcementEnabled &&
    announcementWindowActive &&
    Boolean(siteConfig.announcementTitle || siteConfig.announcementMessage) &&
    dismissedAnnouncementVersion !== (siteConfig.announcementVersion || 'v1');

  const announcementIsRed =
    siteConfig.announcementTone !== 'alert' && siteConfig.announcementTone !== 'gold';

  const announcementBannerEl = showAnnouncementBanner ? (
    <div className={`relative z-20 max-w-[1440px] w-full mx-auto px-5 sm:px-6 lg:px-10 pt-3 ${overlayNav ? 'mt-[60px] lg:mt-[68px]' : ''}`}>
      <div
        role="region"
        aria-label="Site announcement"
        className={`rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
          siteConfig.announcementTone === 'alert'
            ? 'glass-elevated !border-[#FF3B4E]/60'
            : siteConfig.announcementTone === 'gold'
              ? 'glass-elevated !border-[#F8F7F3]/60'
              : 'glass-cobalt'
        }`}
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-xl glass-control flex items-center justify-center shrink-0">
            {siteConfig.announcementTone === 'alert' ? (
              <AlertTriangle className="w-4 h-4 text-[#FF9AA6]" aria-hidden="true" />
            ) : (
              <Megaphone
                className={`w-4 h-4 ${announcementIsRed ? 'text-[#07080F]' : 'text-[#F8F7F3]'}`}
                aria-hidden="true"
              />
            )}
          </div>
          <div className="min-w-0 space-y-0.5">
            {siteConfig.announcementTitle && (
              <p
                className={`font-display text-sm font-bold truncate ${
                  announcementIsRed ? 'text-[#07080F]' : 'text-[#F8F7F3]'
                }`}
              >
                {siteConfig.announcementTitle}
              </p>
            )}
            {siteConfig.announcementMessage && (
              <p
                className={`text-xs sm:text-sm leading-snug ${
                  announcementIsRed ? 'text-[#07080F]/80' : 'text-[#CDD2E1]'
                }`}
              >
                {siteConfig.announcementMessage}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {siteConfig.announcementCtaLabel && siteConfig.announcementCtaUrl && (
            siteConfig.announcementCtaUrl.startsWith('#/') ? (
              <a
                href={siteConfig.announcementCtaUrl}
                className="px-3.5 py-1.5 rounded-xl glass-gold text-xs font-bold whitespace-nowrap"
              >
                {siteConfig.announcementCtaLabel}
              </a>
            ) : (
              <a
                href={siteConfig.announcementCtaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{siteConfig.announcementCtaLabel}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )
          )}
          <button
            type="button"
            onClick={handleDismissAnnouncement}
            aria-label="Dismiss announcement"
            className={`w-8 h-8 rounded-xl glass-control flex items-center justify-center cursor-pointer ${
              announcementIsRed
                ? 'text-[#07080F] hover:text-[#07080F]'
                : 'text-[#CDD2E1] hover:text-[#F8F7F3]'
            }`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  ) : null;

  // Public decoy corporate website — renders ahead of LIDLFLIX gates & banners so casual visitors explore a real multi-page site
  if (route.view === 'landing') {
    return (
      <>
        <CasinoPage
          page={route.page}
          onNavigate={(nextPage) =>
            navigate(nextPage === 'home' ? { view: 'landing' } : { view: 'landing', page: nextPage })
          }
          onEnterSite={() =>
            navigate(user && !isAccessKeyBlocked ? { view: 'profiles' } : { view: 'browse' })
          }
        />
        <EmailLinkCompletionOverlay />
      </>
    );
  }

  // Website Maintenance Mode Gate (always allow #/admin and verified admins)
  if (isMaintenanceBlocked) {
    return (
      <div className="min-h-screen relative text-[#F8F7F3] flex flex-col items-center justify-center px-5 py-12 selection:bg-[#F8F7F3] selection:text-[#07080F]">
        <div className="apple-glass-backdrop" aria-hidden="true" />
        <div className="relative z-10 w-full max-w-xl flex flex-col items-center text-center space-y-8">
          <BrandMark size="lg" />

          <p className="text-xs font-mono tracking-[0.2em] uppercase text-[#FF3B4E]">
            Service Temporarily Offline
          </p>

          <div className="space-y-3 max-w-lg">
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[#F8F7F3] tracking-[-0.02em]">
              We&apos;ll Be Right Back
            </h1>
            <p className="text-sm sm:text-base text-[#CDD2E1] leading-relaxed [text-wrap:balance]">
              {siteConfig.maintenanceMessage || 'LIDLFLIX is currently down for scheduled maintenance and platform upgrades. Your screening room will be back online shortly.'}
            </p>
          </div>

          <div className="w-full glass-elevated rounded-3xl p-6 sm:p-8 space-y-6 text-left border border-[#F8F7F3]/10 shadow-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl glass-control p-4 space-y-1.5">
                <p className="text-[10px] font-mono uppercase tracking-widest text-[#9BA2B6]">
                  Current Status
                </p>
                <p className="text-sm font-semibold text-[#F8F7F3]">Offline / Maintenance</p>
              </div>

              <div className="rounded-2xl glass-control p-4 space-y-1.5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-mono uppercase tracking-widest text-[#9BA2B6]">
                    Estimated Return
                  </p>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="text-[11px] font-bold text-[#F8F7F3] hover:underline cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#F8F7F3]">
                    {siteConfig.maintenanceEta || 'Updating Soon'}
                  </p>
                  <p className="text-[10px] text-[#9BA2B6] font-mono mt-0.5">Checked just now</p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#F8F7F3]/10 space-y-4">
              <div className="space-y-1">
                <p className="text-xs sm:text-sm font-bold text-[#F8F7F3]">
                  Want to know the second we&apos;re back?
                </p>
                <p className="text-xs text-[#9BA2B6]">
                  Drop your email to get notified when streams resume.
                </p>
              </div>

              {notifySubmitted ? (
                <div className="rounded-2xl bg-emerald-500/20 border border-emerald-500/40 p-4 text-center text-xs font-semibold text-emerald-300">
                  You&apos;re on the list! We&apos;ll notify you the moment LIDLFLIX comes back online.
                </div>
              ) : (
                <div className="space-y-2">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const trimmed = notifyEmail.trim();
                      if (!trimmed || notifySubmitting) return;
                      setNotifyError('');
                      setNotifySubmitting(true);
                      try {
                        await submitMaintenanceSignupToFirestore(trimmed);
                        setNotifySubmitted(true);
                        setNotifyEmail('');
                      } catch (err) {
                        setNotifyError(
                          err instanceof Error
                            ? err.message
                            : 'Could not save your email right now. Please try again.'
                        );
                      } finally {
                        setNotifySubmitting(false);
                      }
                    }}
                    className="flex flex-col sm:flex-row gap-2.5"
                  >
                    <input
                      type="email"
                      required
                      disabled={notifySubmitting}
                      value={notifyEmail}
                      onChange={(e) => {
                        setNotifyEmail(e.target.value);
                        if (notifyError) setNotifyError('');
                      }}
                      placeholder="Enter your email address..."
                      className="flex-1 px-4 py-3 rounded-xl glass-control focus:!border-[#F8F7F3] focus:outline-none text-sm text-[#F8F7F3] placeholder:text-[#7E8599] bg-[#07080F] disabled:opacity-60"
                    />
                    <button
                      type="submit"
                      disabled={notifySubmitting}
                      className="px-6 py-3 rounded-xl glass-gold text-sm font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {notifySubmitting ? 'Saving...' : 'Notify Me'}
                    </button>
                  </form>
                  {notifyError && (
                    <p className="text-xs text-[#FF9AA6] text-center sm:text-left">
                      {notifyError}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {!user && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="text-xs font-semibold text-[#9BA2B6] hover:text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            </div>
          )}
        </div>
        {globalModals}
      </div>
    );
  }

  // Suspended Account Gate
  if (isSuspendedBlocked && user) {
    return (
      <div className="min-h-screen relative text-[#F8F7F3] flex flex-col items-center justify-center px-5 py-12">
        <div className="apple-glass-backdrop" aria-hidden="true" />
        <div className="relative z-10 w-full max-w-md glass-elevated !border-[#FF3B4E]/50 rounded-3xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#FF3B4E]/20 border border-[#FF3B4E]/45 mx-auto flex items-center justify-center">
            <Ban className="w-6 h-6 text-[#FF9AA6]" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-[#F8F7F3]">Account Suspended</h1>
            <p className="text-sm text-[#CDD2E1] leading-relaxed">
              Your account (@{user.username}) is currently suspended by an administrator. Contact support if you believe this is a mistake.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full px-5 py-2.5 rounded-xl glass-gold font-bold text-sm cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (route.view === 'admin') {
    if (adminAuthChecking || !isAdminAuthenticated) {
      return (
        <div className="min-h-screen relative flex items-center justify-center">
          <div className="apple-glass-backdrop" aria-hidden="true" />
          <div className="relative z-10 w-10 h-10 rounded-full border-2 border-[#F8F7F3] border-t-transparent animate-spin" />
        </div>
      );
    }
    return (
      <div className="min-h-screen relative text-[#F8F7F3] flex flex-col">
        <div className="apple-glass-backdrop" aria-hidden="true" />
        <div className="relative z-10 flex-1 flex flex-col">
          <AdminPage
            onWatchCatalog={(kind, id, season, episode) => handleWatch(kind, id, season, episode)}
            onSelectCatalogDetails={handleSelectDetails}
            onWatchCustom={(customId) => navigate({ view: 'watch-custom', customId })}
            onOpenKeysConsole={(targetUid) => navigate({ view: 'keys', targetUid })}
            onOpenLiveRoom={() => navigate({ view: 'live' })}
            onOpenMarathons={() => navigate({ view: 'marathons' })}
            onBackToSite={() => navigate({ view: 'browse' })}
          />
        </div>
        {globalModals}
      </div>
    );
  }

  if (route.view === 'keys') {
    if (adminAuthChecking || !isAdminAuthenticated) {
      return (
        <div className="min-h-screen relative flex items-center justify-center">
          <div className="apple-glass-backdrop" aria-hidden="true" />
          <div className="relative z-10 w-10 h-10 rounded-full border-2 border-[#F8F7F3] border-t-transparent animate-spin" />
        </div>
      );
    }
    return (
      <div className="min-h-screen relative text-[#F8F7F3] flex flex-col">
        <div className="apple-glass-backdrop" aria-hidden="true" />
        <div className="relative z-10 flex-1 flex flex-col">
          <AdminKeysPage
            initialTargetUid={route.targetUid}
            onOpenAdminDashboard={() => navigate({ view: 'admin' })}
            onBackToSite={() => navigate({ view: 'browse' })}
          />
        </div>
        {globalModals}
      </div>
    );
  }

  // Wait cleanly before public routes load so gated visitors never see a catalog flash
  if (!siteConfigLoaded || adminAuthChecking) {
    return (
      <div className="min-h-screen relative flex items-center justify-center">
        <div className="apple-glass-backdrop" aria-hidden="true" />
        <div className="relative z-10 w-10 h-10 rounded-full border-2 border-[#F8F7F3] border-t-transparent animate-spin" />
        {globalModals}
      </div>
    );
  }

  // Website Access Key Gate (everyone except verified admins must hold an active pass)
  if (isAccessKeyBlocked) {
    return (
      <>
        <AccessKeyGate customMessage={siteConfig.accessGateMessage} />
        {globalModals}
      </>
    );
  }

  if (route.view === 'party-invite') {
    const inviteCode = pendingInviteCode || route.partyCode;
    const waitingForJoin = authChecking || accessChecking || isAutoJoiningInvite;
    return (
      <div className="min-h-screen relative text-[#F8F7F3] flex flex-col items-center justify-center px-5 py-12">
        <div className="apple-glass-backdrop" aria-hidden="true" />
        <div className="relative z-10 w-full max-w-md glass-elevated rounded-3xl p-7 text-center space-y-5 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl glass-cobalt mx-auto flex items-center justify-center">
            <Users className="w-6 h-6 text-[#FFC857]" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#F8F7F3]">Watch Together Invite</p>
            <h1 className="font-display text-2xl font-bold text-[#F8F7F3]">
              {waitingForJoin ? 'Joining Watch Party...' : 'Ready to Join Watch Party'}
            </h1>
            <p className="font-mono text-lg font-bold tracking-[0.22em] text-[#F8F7F3] tabular-nums pt-1">
              {inviteCode}
            </p>
          </div>

          {waitingForJoin ? (
            <div className="py-2 flex flex-col items-center gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-[#F8F7F3] border-t-transparent animate-spin" />
              <p className="text-xs text-[#CDD2E1]">
                Connecting you to your friend&apos;s live stream...
              </p>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => openJoinModal(inviteCode)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl glass-gold text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {user ? 'Join Watch Party' : 'Sign In & Join'}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearPendingInvite();
                  navigate({ view: 'browse' }, true);
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl glass-control text-xs font-semibold text-[#CDD2E1] hover:text-[#F8F7F3] cursor-pointer whitespace-nowrap"
              >
                Browse Home
              </button>
            </div>
          )}
        </div>
        {globalModals}
      </div>
    );
  }

  if (route.view === 'profiles') {
    if (authChecking) {
      return (
        <div className="min-h-screen relative flex items-center justify-center">
          <div className="apple-glass-backdrop" aria-hidden="true" />
          <div className="relative z-10 w-10 h-10 rounded-full border-2 border-[#F8F7F3] border-t-transparent animate-spin" />
        </div>
      );
    }
    if (user) {
      return (
        <div className="min-h-screen relative">
          <div className="apple-glass-backdrop" aria-hidden="true" />
          <div className="relative z-10">
            <ProfilesPage
              onSelectProfile={() => navigate({ view: 'browse' })}
              onBackToLanding={() => navigate({ view: 'landing' })}
            />
          </div>
          {globalModals}
        </div>
      );
    }
  }

  const activeNavTab: NavTab =
    route.view === 'platforms'
      ? 'platforms'
      : route.view === 'movies' || route.view === 'movie-details'
        ? 'movies'
        : route.view === 'tv' || route.view === 'tv-details'
          ? 'tv'
          : route.view === 'coming-soon'
            ? 'coming-soon'
            : route.view === 'live'
              ? 'live'
              : route.view === 'marathons'
                ? 'marathons'
                : route.view === 'bodycams' || route.view === 'bodycams-watch'
              ? 'bodycams'
              : route.view === 'surprise'
                ? 'surprise'
                : route.view === 'search'
                  ? 'search'
                  : route.view === 'mylist'
                    ? 'mylist'
                    : route.view === 'refer'
                      ? 'refer'
                      : 'home';

  return (
    <div className="min-h-screen relative text-[#F8F7F3] flex flex-col">
      <div className="apple-glass-backdrop" aria-hidden="true" />
      {isWinterThemeActive &&
        route.view !== 'watch' &&
        route.view !== 'watch-custom' &&
        route.view !== 'live' &&
        route.view !== 'bodycams-watch' && <WinterThemeSnow />}
      {isLgbtqThemeActive &&
        route.view !== 'watch' &&
        route.view !== 'watch-custom' &&
        route.view !== 'live' &&
        route.view !== 'bodycams-watch' && <LgbtqThemeParticles />}
      <Navbar
        activeTab={activeNavTab}
        onNavigateTab={handleNavigateTab}
        onLogoClick={() => navigate({ view: 'browse' })}
        onQuickLock={lockToCover}
        onOpenActiveParty={() => room && handleJoinedPartyRoom(room)}
        onOpenProfiles={() => navigate({ view: 'profiles' })}
        onOpenAdminDashboard={() => navigate({ view: 'admin' })}
        onOpenAdminKeys={() => navigate({ view: 'keys' })}
        overlayNav={overlayNav}
      />

      {siteConfig.maintenanceMode && isAdminAuthenticated && (
        <div className={`relative z-20 max-w-[1440px] w-full mx-auto px-5 sm:px-6 lg:px-10 pt-3 ${overlayNav ? 'mt-[60px] lg:mt-[68px]' : ''}`}>
          <div className="rounded-2xl glass-elevated !border-[#F8F7F3]/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="inline-flex items-center gap-2 text-[#F8F7F3] font-semibold">
              <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Maintenance Mode is currently ON (visible only to you as Admin).</span>
            </span>
            <button
              type="button"
              onClick={() => navigate({ view: 'admin' })}
              className="px-3 py-1 rounded-lg glass-cobalt text-[#07080F] font-semibold cursor-pointer whitespace-nowrap"
            >
              Manage in Admin
            </button>
          </div>
        </div>
      )}

      {isAdminAuthenticated && adminDay1Preview && (
        <div className={`relative z-20 max-w-[1440px] w-full mx-auto px-5 sm:px-6 lg:px-10 pt-3 ${overlayNav ? 'mt-[60px] lg:mt-[68px]' : ''}`}>
          <div className="rounded-2xl glass-elevated !border-[#E2B857]/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="inline-flex items-center gap-2 text-[#E2B857] font-semibold">
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Admin Preview (this browser only). To sync Day 1 across devices, bless your account in Admin Users and enable it in Account → Style.</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate({ view: 'admin' })}
                className="px-3 py-1 rounded-lg glass-control text-[#F8F7F3] font-semibold cursor-pointer whitespace-nowrap"
              >
                Admin Users
              </button>
              <button
                type="button"
                onClick={() => setAdminDay1Preview(false)}
                className="px-3 py-1 rounded-lg glass-gold text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Exit Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {!referralsDisabled &&
        route.view !== 'watch' &&
        route.view !== 'watch-custom' &&
        route.view !== 'live' &&
        route.view !== 'bodycams-watch' &&
        route.view !== 'refer' && (
          <WhatsNewBanner
            overlayNav={overlayNav}
            onOpenRefer={() => navigate({ view: 'refer' })}
          />
        )}

      {announcementBannerEl}

      <main className="flex-1 relative z-10">
        <motion.div
          key={route.view}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        >
        {(route.view === 'browse' || (route.view === 'profiles' && !user)) && (
          <HomePage
            onSelectDetails={handleSelectDetails}
            onWatch={(kind, id, s, e) => handleWatch(kind, id, s, e)}
            onOpenSearch={(q) => navigate({ view: 'search', query: q })}
            onBrowseGenre={(kind, genreId) =>
              navigate(kind === 'tv' ? { view: 'tv', genreId } : { view: 'movies', genreId })
            }
            onOpenSurprise={() => navigate({ view: 'surprise' })}
            onOpenPlatform={(platformId) =>
              navigate({ view: 'platforms', provider: platformId })
            }
            onOpenBodyCams={() => navigate({ view: 'bodycams' })}
            onWatchBodyCam={(videoId) => navigate({ view: 'bodycams-watch', videoId })}
          />
        )}

        {route.view === 'platforms' && (
          <PlatformsPage
            initialPlatformId={route.provider}
            initialMediaType={route.mediaType}
            initialRegion={route.region}
            initialPage={route.page}
            initialGenreId={route.genreId}
            initialSortBy={route.sortBy}
            initialScope={route.scope}
            onSyncRoute={(next) => navigate({ view: 'platforms', ...next }, true)}
            onSelectDetails={handleSelectDetails}
            onWatch={(kind, id) => handleWatch(kind, id)}
          />
        )}

        {route.view === 'coming-soon' && (
          <ComingSoonPage onSelectDetails={handleSelectDetails} />
        )}

        {route.view === 'live' && (
          <LiveRoomPage
            onBack={() => navigate({ view: 'browse' })}
            onOpenDetails={handleSelectDetails}
          />
        )}

        {route.view === 'marathons' && (
          <MovieMarathonPage
            marathonId={route.marathonId}
            onOpenMarathon={(marathonId, replace) =>
              navigate({ view: 'marathons', marathonId }, replace)
            }
            onSelectDetails={handleSelectDetails}
            onWatchTarget={(kind, id) => handleWatch(kind, id)}
          />
        )}

        {route.view === 'bodycams' && !bodyCamsDisabled && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6">
            <BodyCamsPage
              onSelectVideo={(videoId) => navigate({ view: 'bodycams-watch', videoId })}
            />
          </div>
        )}

        {route.view === 'bodycams-watch' && !bodyCamsDisabled && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6">
            <BodyCamWatchPage
              videoId={route.videoId}
              onBack={() => navigate({ view: 'bodycams' })}
              onSelectVideo={(videoId) => navigate({ view: 'bodycams-watch', videoId })}
              onSwitchToWatch={(kind, id, s, e, replace) => handleWatch(kind, id, s, e, replace)}
            />
          </div>
        )}

        {route.view === 'surprise' && (
          <SurpriseMePage
            onSelectDetails={handleSelectDetails}
            onWatch={(kind, id, s, e) => handleWatch(kind, id, s, e)}
          />
        )}

        {route.view === 'refer' && !referralsDisabled && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6">
            <ReferPage onBack={() => navigate({ view: 'browse' })} />
          </div>
        )}

        {(route.view === 'movies' ||
          route.view === 'tv' ||
          route.view === 'search' ||
          route.view === 'mylist') && (
          <ExplorePage
            mode={route.view}
            initialGenreId={route.view === 'movies' || route.view === 'tv' ? route.genreId : 0}
            initialPage={route.view === 'movies' || route.view === 'tv' ? route.page : 1}
            initialSortBy={
              route.view === 'movies' || route.view === 'tv' ? route.sortBy : 'popularity.desc'
            }
            initialQuery={route.view === 'search' ? route.query : ''}
            onSyncBrowseRoute={
              route.view === 'movies' || route.view === 'tv'
                ? (genreId, page, sortBy) =>
                    navigate({ view: route.view, genreId, page, sortBy }, true)
                : undefined
            }
            onSelectDetails={handleSelectDetails}
            onWatch={(kind, id) => handleWatch(kind, id)}
          />
        )}

        {route.view === 'movie-details' && (
          <MovieDetailsPage
            tmdbId={route.tmdbId}
            onBack={handleBack}
            onWatchMovie={(id) => handleWatch('movie', id)}
            onWatch={(kind, id) => handleWatch(kind, id)}
            onSelectDetails={handleSelectDetails}
            onBrowseGenre={(kind, genreId) =>
              navigate(kind === 'tv' ? { view: 'tv', genreId } : { view: 'movies', genreId })
            }
          />
        )}

        {route.view === 'tv-details' && (
          <TvDetailsPage
            tmdbId={route.tmdbId}
            onBack={handleBack}
            onWatchEpisode={(id, s, e) => handleWatch('tv', id, s, e)}
            onWatch={(kind, id) => handleWatch(kind, id)}
            onSelectDetails={handleSelectDetails}
            onBrowseGenre={(kind, genreId) =>
              navigate(kind === 'tv' ? { view: 'tv', genreId } : { view: 'movies', genreId })
            }
          />
        )}

        {route.view === 'watch' && (
          <WatchPage
            mediaType={route.mediaType}
            tmdbId={route.tmdbId}
            season={route.season}
            episode={route.episode}
            onReturnToDetails={handleSelectDetails}
            onSelectDetails={handleSelectDetails}
            onChangeWatchTarget={(kind, id, s, e, replace) =>
              handleWatch(kind, id, s, e, replace)
            }
            onOpenBodyCam={(videoId, replace) =>
              navigate({ view: 'bodycams-watch', videoId }, replace)
            }
          />
        )}

        {route.view === 'watch-custom' && (
          <CustomWatchPage customId={route.customId} onBack={handleBack} />
        )}
        </motion.div>
      </main>

      <footer className="relative z-10 border-t border-[#F8F7F3]/10 bg-[#07080F] pt-8 pb-24 lg:pb-10 px-4 sm:px-8 lg:px-12 text-[#7E8599]">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-[13px]">
          <button
            type="button"
            onClick={() => navigate({ view: 'browse' })}
            className="inline-flex items-center gap-2 cursor-pointer"
            aria-label="LIDLFLIX Home"
          >
            <BrandMark size="sm" />
          </button>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={() => navigate({ view: 'browse' })}
              className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'platforms' })}
              className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
            >
              Platforms
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'movies', genreId: 0 })}
              className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
            >
              Movies
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'tv', genreId: 0 })}
              className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
            >
              TV Shows
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'coming-soon' })}
              className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
            >
              Coming Soon
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'live' })}
              className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
            >
              Live Room
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'marathons' })}
              className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
            >
              Movie Marathon
            </button>
            {!bodyCamsDisabled && (
              <button
                type="button"
                onClick={() => navigate({ view: 'bodycams' })}
                className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
              >
                Body Cams
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate({ view: 'surprise' })}
              className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
            >
              Surprise Me
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'mylist' })}
              className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
            >
              My List
            </button>
            {!referralsDisabled && (
              <button
                type="button"
                onClick={() => navigate({ view: 'refer' })}
                className="hover:text-[#F8F7F3] cursor-pointer transition-colors"
              >
                Refer a Friend
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsDonateOpen(true)}
              className="inline-flex items-center gap-1.5 hover:text-[#F8F7F3] cursor-pointer transition-colors"
            >
              <Coffee className="w-3.5 h-3.5 shrink-0" />
              <span>Support LIDLFLIX</span>
            </button>
          </div>
        </div>
        <p className="max-w-[1440px] mx-auto mt-6 text-center text-[11px] tracking-wide text-[#7E8599]">
          LIDLFLIX · Streaming, together. · United Kingdom
        </p>
      </footer>

      {globalModals}
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AdminProvider>
          <SiteConfigProvider>
            <AccountProvider>
              <MessagesProvider>
                <PresenceProvider>
                  <ProfileProvider>
                    <LibraryProvider>
                      <BodyCamsProvider>
                        <WatchPartyProvider>
                          <LidlflixRouterShell />
                        </WatchPartyProvider>
                      </BodyCamsProvider>
                    </LibraryProvider>
                  </ProfileProvider>
                </PresenceProvider>
              </MessagesProvider>
            </AccountProvider>
          </SiteConfigProvider>
        </AdminProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
