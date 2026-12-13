import { LogOut, Search, User as UserIcon } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';

export type NavTab = 'home' | 'movies' | 'tv' | 'search' | 'mylist';

interface NavbarProps {
  activeTab: NavTab;
  onNavigateTab: (tab: NavTab) => void;
}

export function Navbar({ activeTab, onNavigateTab }: NavbarProps) {
  const { user, authReady, authBusy, signInWithGoogle, signOutUser } = useLibrary();

  const linkClass = (tab: NavTab) =>
    `whitespace-nowrap shrink-0 cursor-pointer py-1.5 text-sm font-medium border-b-2 transition-colors ${
      activeTab === tab
        ? 'text-white border-[#FFF000]'
        : 'text-[#94A3B8] border-transparent hover:text-white hover:border-[#0050AA]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#07090F]/92 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Lidl-inspired Lidlflix Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigateTab('home')}
          className="font-display text-2xl font-extrabold tracking-tight whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFF000] rounded-sm"
          aria-label="Lidlflix Home"
        >
          <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#0050AA] border border-[#FFF000] leading-none">
            <span className="text-[#FFF000]">LIDL</span>
            <span className="text-white ml-0.5">FLIX</span>
            <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-[#E60A14]" aria-hidden="true" />
          </span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
          <button type="button" onClick={() => onNavigateTab('home')} className={linkClass('home')}>
            Home
          </button>
          <button type="button" onClick={() => onNavigateTab('movies')} className={linkClass('movies')}>
            Movies
          </button>
          <button type="button" onClick={() => onNavigateTab('tv')} className={linkClass('tv')}>
            TV Shows
          </button>
          <button type="button" onClick={() => onNavigateTab('mylist')} className={linkClass('mylist')}>
            My List
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('search')}
            className={`${linkClass('search')} inline-flex items-center gap-1.5`}
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Search</span>
          </button>
        </nav>

        {/* Zone 3: 1 Primary Account Action */}
        <div className="flex items-center gap-3 shrink-0">
          {!authReady ? (
            <span className="text-xs text-[#94A3B8] whitespace-nowrap shrink-0">Loading...</span>
          ) : user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              disabled={authBusy}
              className="px-4 py-2 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#0050AA] text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              title={`Signed in as ${user.displayName || user.email || 'Account'}`}
            >
              <UserIcon className="w-4 h-4 text-[#FFF000]" aria-hidden="true" />
              <span className="max-w-[120px] truncate">{user.displayName || 'Account'}</span>
              <LogOut className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={authBusy}
              className="px-4 py-2 rounded-lg bg-[#0050AA] hover:bg-[#0060CC] text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFF000]"
            >
              {authBusy ? 'Signing in...' : 'Sign In'}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Compact Navigation Row */}
      <div className="md:hidden border-t border-white/10 px-5 py-2 flex items-center justify-between gap-3 overflow-x-auto">
        {(['home', 'movies', 'tv', 'mylist', 'search'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => onNavigateTab(tab)}
            className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 px-2 rounded-md cursor-pointer ${
              activeTab === tab ? 'bg-[#0050AA] text-white' : 'text-[#94A3B8]'
            }`}
          >
            {tab === 'home'
              ? 'Home'
              : tab === 'movies'
                ? 'Movies'
                : tab === 'tv'
                  ? 'TV Shows'
                  : tab === 'mylist'
                    ? 'My List'
                    : 'Search'}
          </button>
        ))}
      </div>
    </header>
  );
}
