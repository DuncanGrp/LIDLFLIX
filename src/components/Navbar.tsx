import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  CalendarClock,
  ChevronDown,
  Clapperboard,
  Home,
  Layers,
  LogIn,
  Search,
  ShieldAlert,
  Shuffle,
  Snowflake,
  Tv,
  User,
  Users,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { Day1Badge } from './Day1Badge';
import { PrideBadge } from './PrideBadge';
import { ProfileAvatar } from './ProfileAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { useAccount } from '../context/AccountContext';
import { useAdmin } from '../context/AdminContext';
import { useMessages } from '../context/MessagesContext';
import { useProfile } from '../context/ProfileContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useWatchParty } from '../context/WatchPartyContext';

export type NavTab =
  | 'home'
  | 'platforms'
  | 'movies'
  | 'tv'
  | 'coming-soon'
  | 'bodycams'
  | 'surprise'
  | 'search'
  | 'mylist';

interface NavbarProps {
  activeTab: NavTab;
  onNavigateTab: (tab: NavTab) => void;
  onLogoClick?: () => void;
  onOpenActiveParty?: () => void;
  onOpenProfiles?: () => void;
}

export function Navbar({
  activeTab,
  onNavigateTab,
  onLogoClick,
  onOpenActiveParty,
  onOpenProfiles,
}: NavbarProps) {
  const { user, openAuthModal, openAccountModal } = useAccount();
  const { adminDay1Preview } = useAdmin();
  const { unreadCount } = useMessages();
  const { room, openJoinModal } = useWatchParty();
  const { profiles, activeProfile, setActiveProfile } = useProfile();
  const { siteConfig } = useSiteConfig();
  const isDay1ThemeActive = Boolean(
    (user?.emailVerified && user?.day1Blessed && user?.activeTheme === 'day1') || adminDay1Preview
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
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const activeMobileTabRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeMobileTabRef.current?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: 'smooth',
    });
  }, [activeTab]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [profileMenuOpen]);

  const linkClass = (tab: NavTab) =>
    `relative whitespace-nowrap shrink-0 cursor-pointer py-1.5 text-[13px] lg:text-sm tracking-[-0.01em] transition-colors ${
      activeTab === tab
        ? 'text-[#F8FAFC] font-semibold'
        : 'text-[#9CA3AF] font-medium hover:text-[#F8FAFC]'
    }`;

  const activeUnderline = (tab: NavTab) =>
    activeTab === tab ? (
      <motion.span
        layoutId="nav-active-underline"
        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
        className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#FFD100]"
      />
    ) : null;

  return (
    <header className="sticky top-0 z-40 glass-bar border-b border-white/[0.07]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-[64px] flex items-center justify-between gap-3 sm:gap-6">
        {/* Modern LIDLFLIX Emblem & Wordmark */}
        <button
          type="button"
          onClick={() => (onLogoClick ? onLogoClick() : onNavigateTab('home'))}
          className="relative whitespace-nowrap shrink-0 flex items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFD100] rounded-lg py-1"
          aria-label="LIDLFLIX Home"
        >
          {siteConfig.holidayThemeEnabled && (
            <span
              className="absolute -top-3.5 -left-2.5 text-lg sm:text-xl select-none pointer-events-none z-20 transform -rotate-12"
              aria-hidden="true"
            >
              🎅
            </span>
          )}
          <BrandMark size="md" />
        </button>

        {/* Clean Single-Line Navigation Links */}
        <nav className="hidden lg:flex items-center gap-5 xl:gap-6" aria-label="Main navigation">
          <button type="button" onClick={() => onNavigateTab('home')} className={linkClass('home')}>
            Home
            {activeUnderline('home')}
          </button>
          <button type="button" onClick={() => onNavigateTab('platforms')} className={linkClass('platforms')}>
            Platforms
            {activeUnderline('platforms')}
          </button>
          <button type="button" onClick={() => onNavigateTab('movies')} className={linkClass('movies')}>
            Movies
            {activeUnderline('movies')}
          </button>
          <button type="button" onClick={() => onNavigateTab('tv')} className={linkClass('tv')}>
            TV Shows
            {activeUnderline('tv')}
          </button>
          <button type="button" onClick={() => onNavigateTab('coming-soon')} className={linkClass('coming-soon')}>
            Coming Soon
            {activeUnderline('coming-soon')}
          </button>
          <button type="button" onClick={() => onNavigateTab('bodycams')} className={linkClass('bodycams')}>
            Body Cams
            {activeUnderline('bodycams')}
          </button>
          <button type="button" onClick={() => onNavigateTab('surprise')} className={linkClass('surprise')}>
            Surprise Me
            {activeUnderline('surprise')}
          </button>
          <button type="button" onClick={() => onNavigateTab('mylist')} className={linkClass('mylist')}>
            My List
            {activeUnderline('mylist')}
          </button>
        </nav>

        {/* Right Utility Cluster */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('search')}
            className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'search'
                ? 'bg-[#FFD100] text-[#090B10]'
                : 'text-[#A1A8B8] hover:text-[#F8FAFC] hover:bg-white/[0.08]'
            }`}
            aria-label="Search movies and TV shows"
            title="Search"
          >
            <Search className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          {room ? (
            <button
              type="button"
              onClick={() => onOpenActiveParty?.()}
              className="px-3 py-1.5 rounded-full glass-cobalt text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:brightness-110"
            >
              <Users className="w-3.5 h-3.5 text-[#FFD100]" aria-hidden="true" />
              <span className="font-mono">{room.code}</span>
              <span className="text-white/80 font-normal tabular-nums hidden sm:inline">
                ({room.members.length})
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openJoinModal()}
              className="px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-white/[0.1] hover:border-white/[0.24] text-[#F8FAFC] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title="Watch Together"
            >
              <Users className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Watch Party</span>
            </button>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => openAccountModal(unreadCount > 0 ? 'messages' : 'profile')}
              className={`relative px-3 py-1.5 rounded-full bg-white/[0.05] border border-white/[0.1] hover:border-white/[0.24] text-[#F8FAFC] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isWinterThemeActive
                  ? 'winter-avatar-halo hover:!border-[#FBCFE8]'
                  : isLgbtqThemeActive
                    ? 'lgbtq-avatar-halo hover:!border-[#C4B5FD]'
                    : ''
              }`}
              aria-label={
                unreadCount > 0
                  ? `Account settings for ${user.displayName} (${unreadCount} unread message${unreadCount === 1 ? '' : 's'})`
                  : `Account settings for ${user.displayName}`
              }
            >
              {isWinterThemeActive ? (
                <Snowflake className="w-3.5 h-3.5 text-[#F9A8D4] shrink-0" aria-hidden="true" />
              ) : isLgbtqThemeActive ? (
                <PrideBadge size="xs" />
              ) : (
                <User className="w-3.5 h-3.5 text-[#FFD100] shrink-0" aria-hidden="true" />
              )}
              <span className="hidden xl:inline max-w-[96px] truncate">{user.displayName}</span>
              {user.verified && <VerifiedBadge size="sm" />}
              {user.day1Blessed && <Day1Badge size="sm" />}
              {unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#E61E2A] text-white text-[10px] font-bold font-mono inline-flex items-center justify-center leading-none tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-4 py-1.5 rounded-full glass-gold text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          )}

          {/* Profile Switcher Avatar */}
          {user && (
            <div ref={profileMenuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((prev) => !prev)}
                className="p-0.5 pr-2 rounded-full bg-white/[0.06] border border-white/[0.14] hover:border-[#FFD100]/70 text-[#F8FAFC] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                aria-label={`Family profile: ${activeProfile.name}`}
              >
                <ProfileAvatar
                  profile={activeProfile}
                  size="xs"
                  className={`rounded-full ${isDay1ThemeActive ? 'day1-avatar-halo' : ''}`}
                />
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#9CA3AF] transition-transform ${
                    profileMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <AnimatePresence>
                {profileMenuOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: -6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 top-full mt-2 z-50 w-60 sm:w-64 rounded-2xl glass-elevated p-2 space-y-2 text-xs origin-top-right"
                  >
                    <div className="px-3 py-1.5 border-b border-white/[0.08] text-[11px] text-[#9CA3AF]">
                      Watching as <span className="font-bold text-[#F8FAFC]">{activeProfile.name}</span>
                    </div>

                    <div className="space-y-0.5">
                      {profiles.map((p) => {
                        const isCurrent = p.id === activeProfile.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setActiveProfile(p.id);
                              setProfileMenuOpen(false);
                            }}
                            className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                              isCurrent
                                ? 'glass-cobalt text-white font-bold'
                                : 'text-[#D1D5DB] hover:bg-white/[0.08] hover:text-white'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ProfileAvatar profile={p} size="xs" />
                              <span className="truncate">{p.name}</span>
                            </div>
                            {isCurrent && (
                              <span className="text-[10px] uppercase font-bold text-[#FFD100]">Active</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="border-t border-white/[0.08] pt-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onOpenProfiles?.();
                        }}
                        className="w-full px-2.5 py-2 rounded-xl text-left text-[#F8FAFC] hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer transition-colors font-semibold"
                      >
                        <Users className="w-3.5 h-3.5 text-[#FFD100]" />
                        <span>Switch / Manage Profiles</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onNavigateTab('mylist');
                        }}
                        className="w-full px-2.5 py-2 rounded-xl text-left text-[#D1D5DB] hover:bg-white/[0.08] hover:text-white flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <Bookmark className="w-3.5 h-3.5 text-[#FFD100]" />
                        <span>{activeProfile.name}&#39;s My List</span>
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* Tablet & Mobile Navigation Strip */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden border-t border-white/[0.06] px-3 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar mobile-nav-fade"
      >
        {(
          [
            { id: 'home', label: 'Home', icon: Home },
            { id: 'platforms', label: 'Platforms', icon: Layers },
            { id: 'movies', label: 'Movies', icon: Clapperboard },
            { id: 'tv', label: 'TV Shows', icon: Tv },
            { id: 'coming-soon', label: 'Soon', icon: CalendarClock },
            { id: 'bodycams', label: 'Body Cams', icon: ShieldAlert },
            { id: 'surprise', label: 'Surprise', icon: Shuffle },
            { id: 'mylist', label: 'My List', icon: Bookmark },
            { id: 'search', label: 'Search', icon: Search },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              ref={isActive ? activeMobileTabRef : null}
              type="button"
              onClick={() => onNavigateTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[36px] text-xs font-semibold whitespace-nowrap shrink-0 py-1.5 px-3 rounded-full inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.97] ${
                isActive
                  ? 'bg-[#FFD100] text-[#090B10] font-bold'
                  : 'text-[#D1D5DB] bg-white/[0.05] border border-white/[0.08] hover:text-white'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#090B10]' : 'text-[#60A5FA]'}`}
                aria-hidden="true"
              />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
