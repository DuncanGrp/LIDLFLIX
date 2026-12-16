import { useCallback, useEffect, useState } from 'react';
import { Coffee } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { AuthModal } from './components/AuthModal';
import { DonateModal } from './components/DonateModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { JoinPartyModal } from './components/JoinPartyModal';
import { Navbar, NavTab } from './components/Navbar';
import { AccountProvider, useAccount } from './context/AccountContext';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { ProfileProvider } from './context/ProfileContext';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { useWatchParty, WatchPartyProvider } from './context/WatchPartyContext';
import { AdminPage } from './pages/AdminPage';
import { CustomWatchPage } from './pages/CustomWatchPage';
import { ExplorePage } from './pages/ExplorePage';
import { HomePage } from './pages/HomePage';
import { LandingPage } from './pages/LandingPage';
import { MovieDetailsPage } from './pages/MovieDetailsPage';
import { PlatformsPage } from './pages/PlatformsPage';
import { ProfilesPage } from './pages/ProfilesPage';
import { SurpriseMePage } from './pages/SurpriseMePage';
import { TvDetailsPage } from './pages/TvDetailsPage';
import { WatchPage } from './pages/WatchPage';
import { MediaKind } from './types/tmdb';
import type { WatchPartyRoomState } from './types/watchParty';
import { WATCH_REGIONS, WatchRegionCode } from './utils/streamingPlatforms';

type AppRoute =
  | { view: 'landing' }
  | { view: 'profiles' }
  | { view: 'browse' }
  | { view: 'platforms'; provider?: string; mediaType?: MediaKind; region?: WatchRegionCode }
  | { view: 'movies'; genreId?: number }
  | { view: 'tv'; genreId?: number }
  | { view: 'surprise' }
  | { view: 'search'; query?: string }
  | { view: 'mylist' }
  | { view: 'admin' }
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

function parseLocationToRoute(): AppRoute {
  const rawHash = window.location.hash;
  let pathname = window.location.pathname;
  let search = window.location.search;

  if (rawHash && rawHash.startsWith('#')) {
    const stripped = rawHash.slice(1);
    const [hashPath, hashSearch = ''] = stripped.split('?');
    pathname = hashPath.startsWith('/') ? hashPath : `/${hashPath}`;
    search = hashSearch ? `?${hashSearch}` : '';
  }

  const params = new URLSearchParams(search);

  const movieMatch = pathname.match(/\/movie\/(\d+)$/);
  if (movieMatch) {
    return { view: 'movie-details', tmdbId: Number(movieMatch[1]) };
  }

  const tvMatch = pathname.match(/\/tv\/(\d+)$/);
  if (tvMatch) {
    return { view: 'tv-details', tmdbId: Number(tvMatch[1]) };
  }

  const watchMatch = pathname.match(/\/watch\/(movie|tv)\/(\d+)$/);
  if (watchMatch) {
    const mediaType = watchMatch[1] as MediaKind;
    const tmdbId = Number(watchMatch[2]);
    const season = Number(params.get('s')) || 1;
    const episode = Number(params.get('e')) || 1;
    const partyCode = (params.get('party') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return {
      view: 'watch',
      mediaType,
      tmdbId,
      season: mediaType === 'tv' ? season : undefined,
      episode: mediaType === 'tv' ? episode : undefined,
      partyCode: partyCode || undefined,
    };
  }

  const customWatchMatch = pathname.match(/\/watch\/custom\/([a-zA-Z0-9_-]+)$/);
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
    return { view: 'platforms', provider, mediaType, region };
  }
  if (pathname.endsWith('/movies')) {
    const genreId = Number(params.get('genre')) || 0;
    return { view: 'movies', genreId };
  }
  if (pathname.endsWith('/tv')) {
    const genreId = Number(params.get('genre')) || 0;
    return { view: 'tv', genreId };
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
  if (/\/admin\/?$/.test(pathname)) {
    return { view: 'admin' };
  }

  return { view: 'landing' };
}

function routeToHash(route: AppRoute): string {
  switch (route.view) {
    case 'landing':
      return '#/';
    case 'profiles':
      return '#/profiles';
    case 'browse':
      return '#/browse';
    case 'platforms': {
      const qs = new URLSearchParams();
      if (route.provider) qs.set('provider', route.provider);
      if (route.mediaType) qs.set('type', route.mediaType);
      if (route.region) qs.set('region', route.region);
      const query = qs.toString();
      return query ? `#/platforms?${query}` : '#/platforms';
    }
    case 'movies':
      return route.genreId ? `#/movies?genre=${route.genreId}` : '#/movies';
    case 'tv':
      return route.genreId ? `#/tv?genre=${route.genreId}` : '#/tv';
    case 'surprise':
      return '#/surprise';
    case 'search':
      return route.query ? `#/search?q=${encodeURIComponent(route.query)}` : '#/search';
    case 'mylist':
      return '#/my-list';
    case 'admin':
      return '#/admin';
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
  const { user, authChecking } = useAccount();
  const { toastMessage, dismissToast, getHistoryEntry } = useLibrary();
  const { getCustomItemByNumericId } = useAdmin();
  const { room, openJoinModal } = useWatchParty();
  const [route, setRoute] = useState<AppRoute>(() => parseLocationToRoute());
  const [isDonateOpen, setIsDonateOpen] = useState(false);

  useEffect(() => {
    const onLocationChange = () => {
      setRoute(parseLocationToRoute());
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
    const nextUrl = `${window.location.pathname}${nextHash}`;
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
      else if (tab === 'surprise') navigate({ view: 'surprise' });
      else if (tab === 'search') navigate({ view: 'search', query: '' });
      else if (tab === 'mylist') navigate({ view: 'mylist' });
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

  // Auto-prompt nickname modal when opening a shared Watch Together invite URL (?party=CODE)
  useEffect(() => {
    if (route.view === 'watch' && route.partyCode && room?.code !== route.partyCode) {
      openJoinModal(route.partyCode);
    }
  }, [openJoinModal, room?.code, route]);

  const handleJoinedPartyRoom = useCallback(
    (joinedRoom: WatchPartyRoomState) => {
      navigate(
        {
          view: 'watch',
          mediaType: joinedRoom.mediaType,
          tmdbId: joinedRoom.tmdbId,
          season: joinedRoom.mediaType === 'tv' ? joinedRoom.season : undefined,
          episode: joinedRoom.mediaType === 'tv' ? joinedRoom.episode : undefined,
        },
        false
      );
    },
    [navigate]
  );

  const toastEl = toastMessage ? (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#0F1420] border border-[#0050AA] text-white px-4 py-3 rounded-xl shadow-2xl flex items-center justify-between gap-3 text-xs font-medium"
    >
      <span>{toastMessage}</span>
      <button
        type="button"
        onClick={dismissToast}
        className="text-[#94A3B8] hover:text-white cursor-pointer"
        aria-label="Dismiss notification"
      >
        Dismiss
      </button>
    </div>
  ) : null;

  const globalModals = (
    <>
      <JoinPartyModal onJoinedRoom={handleJoinedPartyRoom} />
      <AuthModal />
      <AccountModal onOpenMyList={() => navigate({ view: 'mylist' })} />
      <DonateModal isOpen={isDonateOpen} onClose={() => setIsDonateOpen(false)} />
      {toastEl}
    </>
  );

  // Skip the "Who's Watching?" profiles route automatically if user is not logged in
  useEffect(() => {
    if (route.view === 'profiles' && !authChecking && !user) {
      navigate({ view: 'browse' }, true);
    }
  }, [authChecking, navigate, route.view, user]);

  if (route.view === 'landing') {
    return (
      <>
        <LandingPage
          onStartWatching={() => navigate(user ? { view: 'profiles' } : { view: 'browse' })}
          onJoinParty={() => openJoinModal()}
          onSurpriseMe={() => navigate({ view: 'surprise' })}
          onBrowseMovies={() => navigate({ view: 'movies', genreId: 0 })}
          onBrowseTv={() => navigate({ view: 'tv', genreId: 0 })}
          onOpenSearch={() => navigate({ view: 'search', query: '' })}
          onOpenMyList={() => navigate({ view: 'mylist' })}
          onOpenDonate={() => setIsDonateOpen(true)}
        />
        {globalModals}
      </>
    );
  }

  if (route.view === 'profiles') {
    if (authChecking) {
      return (
        <div className="min-h-screen bg-[#07090F] flex items-center justify-center">
          <div className="w-10 h-10 rounded-full border-2 border-[#FFF000] border-t-transparent animate-spin" />
        </div>
      );
    }
    if (user) {
      return (
        <>
          <ProfilesPage
            onSelectProfile={() => navigate({ view: 'browse' })}
            onBackToLanding={() => navigate({ view: 'landing' })}
          />
          {globalModals}
        </>
      );
    }
  }

  if (route.view === 'admin') {
    return (
      <div className="min-h-screen bg-[#07090F] text-[#F8FAFC] flex flex-col">
        <AdminPage
          onWatchCatalog={(kind, id) => handleWatch(kind, id)}
          onSelectCatalogDetails={handleSelectDetails}
          onWatchCustom={(customId) => navigate({ view: 'watch-custom', customId })}
          onBackToSite={() => navigate({ view: 'browse' })}
        />
        {globalModals}
      </div>
    );
  }

  const activeNavTab: NavTab =
    route.view === 'platforms'
      ? 'platforms'
      : route.view === 'movies' || route.view === 'movie-details'
        ? 'movies'
        : route.view === 'tv' || route.view === 'tv-details'
          ? 'tv'
          : route.view === 'surprise'
            ? 'surprise'
            : route.view === 'search'
              ? 'search'
              : route.view === 'mylist'
                ? 'mylist'
                : 'home';

  return (
    <div className="min-h-screen bg-[#07090F] text-[#F8FAFC] flex flex-col">
      <Navbar
        activeTab={activeNavTab}
        onNavigateTab={handleNavigateTab}
        onLogoClick={() => navigate({ view: 'landing' })}
        onOpenActiveParty={() => room && handleJoinedPartyRoom(room)}
        onOpenProfiles={() => navigate({ view: 'profiles' })}
      />

      <main className="flex-1">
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
          />
        )}

        {route.view === 'platforms' && (
          <PlatformsPage
            initialPlatformId={route.provider}
            initialMediaType={route.mediaType}
            initialRegion={route.region}
            onSyncRoute={(provider, mediaType, region) =>
              navigate({ view: 'platforms', provider, mediaType, region }, true)
            }
            onSelectDetails={handleSelectDetails}
            onWatch={(kind, id) => handleWatch(kind, id)}
          />
        )}

        {route.view === 'surprise' && (
          <SurpriseMePage
            onSelectDetails={handleSelectDetails}
            onWatch={(kind, id, s, e) => handleWatch(kind, id, s, e)}
          />
        )}

        {(route.view === 'movies' ||
          route.view === 'tv' ||
          route.view === 'search' ||
          route.view === 'mylist') && (
          <ExplorePage
            mode={route.view}
            initialGenreId={route.view === 'movies' || route.view === 'tv' ? route.genreId : 0}
            initialQuery={route.view === 'search' ? route.query : ''}
            onSelectDetails={handleSelectDetails}
            onWatch={(kind, id) => handleWatch(kind, id)}
          />
        )}

        {route.view === 'movie-details' && (
          <MovieDetailsPage
            tmdbId={route.tmdbId}
            onBack={handleBack}
            onWatchMovie={(id) => handleWatch('movie', id)}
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
          />
        )}

        {route.view === 'watch-custom' && (
          <CustomWatchPage customId={route.customId} onBack={handleBack} />
        )}
      </main>

      <footer className="border-t border-white/10 py-8 px-5 sm:px-6 lg:px-10">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <p>
            <span className="font-display font-bold text-[#FFF000]">LIDL</span>
            <span className="font-display font-bold text-white">FLIX</span> — Movies &amp; TV Series Streaming.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setIsDonateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF000]/10 hover:bg-[#FFF000]/20 border border-[#FFF000]/30 text-[#FFF000] font-semibold transition-colors cursor-pointer"
            >
              <Coffee className="w-3.5 h-3.5 shrink-0" />
              <span>Feel free to donate</span>
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'browse' })}
              className="hover:text-white cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'platforms' })}
              className="hover:text-white cursor-pointer"
            >
              Platforms
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'movies', genreId: 0 })}
              className="hover:text-white cursor-pointer"
            >
              Movies
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'tv', genreId: 0 })}
              className="hover:text-white cursor-pointer"
            >
              TV Shows
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'surprise' })}
              className="hover:text-white cursor-pointer"
            >
              Surprise Me
            </button>
            <button
              type="button"
              onClick={() => navigate({ view: 'mylist' })}
              className="hover:text-white cursor-pointer"
            >
              My List
            </button>
          </div>
        </div>
      </footer>

      {globalModals}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AdminProvider>
        <AccountProvider>
          <ProfileProvider>
            <LibraryProvider>
              <WatchPartyProvider>
                <LidlflixRouterShell />
              </WatchPartyProvider>
            </LibraryProvider>
          </ProfileProvider>
        </AccountProvider>
      </AdminProvider>
    </ErrorBoundary>
  );
}
