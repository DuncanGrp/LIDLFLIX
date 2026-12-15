import { LogIn, Search, User, Users } from 'lucide-react';
import { VerifiedBadge } from './VerifiedBadge';
import { useAccount } from '../context/AccountContext';
import { useWatchParty } from '../context/WatchPartyContext';

export type NavTab = 'home' | 'platforms' | 'movies' | 'tv' | 'surprise' | 'search' | 'mylist';

interface NavbarProps {
  activeTab: NavTab;
  onNavigateTab: (tab: NavTab) => void;
  onLogoClick?: () => void;
  onOpenActiveParty?: () => void;
}

export function Navbar({
  activeTab,
  onNavigateTab,
  onLogoClick,
  onOpenActiveParty,
}: NavbarProps) {
  const { user, openAuthModal, openAccountModal } = useAccount();
  const { room, openJoinModal } = useWatchParty();

  const linkClass = (tab: NavTab) =>
    `whitespace-nowrap shrink-0 cursor-pointer py-1.5 text-sm font-medium border-b-2 transition-colors ${
      activeTab === tab
        ? 'text-white border-[#FFF000]'
        : 'text-[#94A3B8] border-transparent hover:text-white hover:border-[#0050AA]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#07090F]/92 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4 sm:gap-6">
        {/* Lidl-inspired Lidlflix Brand Wordmark */}
        <button
          type="button"
          onClick={() => (onLogoClick ? onLogoClick() : onNavigateTab('home'))}
          className="font-display text-2xl font-extrabold tracking-tight whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFF000] rounded-sm py-2"
          aria-label="Lidlflix Welcome"
        >
          <div className="relative inline-flex">
            <span
              className="absolute -top-5 -left-3.5 text-xl sm:text-2xl select-none pointer-events-none z-20 transform -rotate-12"
              aria-hidden="true"
            >
              🎅
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#0050AA] border border-[#FFF000] leading-none">
              <span className="text-[#FFF000]">LIDL</span>
              <span className="text-white ml-0.5">FLIX</span>
              <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-[#E60A14]" aria-hidden="true" />
            </span>
          </div>
        </button>

        {/* Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Main navigation">
          <button type="button" onClick={() => onNavigateTab('home')} className={linkClass('home')}>
            Home
          </button>
          <button type="button" onClick={() => onNavigateTab('platforms')} className={linkClass('platforms')}>
            Platforms
          </button>
          <button type="button" onClick={() => onNavigateTab('movies')} className={linkClass('movies')}>
            Movies
          </button>
          <button type="button" onClick={() => onNavigateTab('tv')} className={linkClass('tv')}>
            TV Shows
          </button>
          <button type="button" onClick={() => onNavigateTab('surprise')} className={linkClass('surprise')}>
            Surprise Me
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

        {/* Zone 3: Account & Watch Together Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={openAccountModal}
              className="px-3 py-2 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#FFF000] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              aria-label={`Account settings for ${user.displayName}`}
            >
              <User className="w-3.5 h-3.5 text-[#FFF000] shrink-0" aria-hidden="true" />
              <span className="max-w-[110px] truncate">{user.displayName}</span>
              {user.verified && <VerifiedBadge size="sm" />}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-3 py-2 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#FFF000] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <LogIn className="w-3.5 h-3.5 text-[#FFF000] shrink-0" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          )}

          {room ? (
            <button
              type="button"
              onClick={() => onOpenActiveParty?.()}
              className="px-3.5 py-2 rounded-lg bg-[#0050AA] border border-[#FFF000] text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer hover:brightness-110"
            >
              <Users className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
              <span className="font-mono">{room.code}</span>
              <span className="text-[#CBD5E1] font-normal tabular-nums">({room.members.length})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openJoinModal()}
              className="px-3.5 sm:px-4 py-2 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Join Party</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Compact Navigation Row */}
      <div className="md:hidden border-t border-white/10 px-5 py-2 flex items-center justify-between gap-3 overflow-x-auto">
        {(['home', 'platforms', 'movies', 'tv', 'surprise', 'mylist', 'search'] as const).map((tab) => (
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
              : tab === 'platforms'
                ? 'Platforms'
                : tab === 'movies'
                  ? 'Movies'
                  : tab === 'tv'
                    ? 'TV Shows'
                    : tab === 'surprise'
                      ? 'Surprise Me'
                      : tab === 'mylist'
                        ? 'My List'
                        : 'Search'}
          </button>
        ))}
      </div>
    </header>
  );
}
