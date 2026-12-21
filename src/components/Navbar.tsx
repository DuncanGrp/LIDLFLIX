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
import { Day1Badge } from './Day1Badge';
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
    `relative whitespace-nowrap shrink-0 cursor-pointer py-1.5 text-sm font-medium transition-colors ${
      activeTab === tab ? 'text-white' : 'text-[#94A3B8] hover:text-white'
    }`;

  const activeUnderline = (tab: NavTab) =>
    activeTab === tab ? (
      <motion.span
        layoutId="nav-active-underline"
        transition={{ type: 'spring', stiffness: 460, damping: 34 }}
        className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#FFF000]"
      />
    ) : null;

  return (
    <header className="sticky top-0 z-40 glass-bar border-b border-white/15">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-2.5 sm:gap-6">
        {/* Lidl-inspired Lidlflix Brand Wordmark */}
        <button
          type="button"
          onClick={() => (onLogoClick ? onLogoClick() : onNavigateTab('home'))}
          className="font-display text-xl sm:text-2xl font-extrabold tracking-tight whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFF000] rounded-sm py-2"
          aria-label="Lidlflix Welcome"
        >
          <div className="relative inline-flex">
            {siteConfig.holidayThemeEnabled && (
              <span
                className="absolute -top-5 -left-3.5 text-xl sm:text-2xl select-none pointer-events-none z-20 transform -rotate-12"
                aria-hidden="true"
              >
                🎅
              </span>
            )}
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
          <button
            type="button"
            onClick={() => onNavigateTab('search')}
            className={`${linkClass('search')} inline-flex items-center gap-1.5`}
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Search</span>
            {activeUnderline('search')}
          </button>
        </nav>

        {/* Zone 3: Family Profile & Account & Watch Together Actions */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Family Profile Switcher Button & Dropdown (logged-in accounts only) */}
          {user && (
            <div ref={profileMenuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              className="px-2 sm:px-2.5 py-1.5 rounded-lg sm:rounded-xl glass-control hover:border-[#FFF000] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={`Family profile: ${activeProfile.name}`}
            >
              <ProfileAvatar
                profile={activeProfile}
                size="xs"
                className={isDay1ThemeActive ? 'day1-avatar-halo' : ''}
              />
              <span className="max-w-[70px] sm:max-w-[100px] truncate">{activeProfile.name}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#94A3B8] transition-transform ${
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
                  <div className="px-3 py-1.5 border-b border-white/10 text-[11px] text-[#94A3B8]">
                    Watching as <span className="font-bold text-white">{activeProfile.name}</span>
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
                              : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ProfileAvatar profile={p} size="xs" />
                            <span className="truncate">{p.name}</span>
                          </div>
                          {isCurrent && (
                            <span className="text-[10px] uppercase font-bold text-[#FFF000]">Active</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-white/10 pt-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onOpenProfiles?.();
                      }}
                      className="w-full px-2.5 py-2 rounded-xl text-left text-white hover:bg-white/10 flex items-center gap-2 cursor-pointer transition-colors font-semibold"
                    >
                      <Users className="w-3.5 h-3.5 text-[#FFF000]" />
                      <span>Switch / Manage Profiles</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        onNavigateTab('mylist');
                      }}
                      className="w-full px-2.5 py-2 rounded-xl text-left text-[#CBD5E1] hover:bg-white/10 hover:text-white flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-[#FFF000]" />
                      <span>{activeProfile.name}&#39;s My List</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            </div>
          )}

          {user ? (
            <button
              type="button"
              onClick={() => openAccountModal(unreadCount > 0 ? 'messages' : 'profile')}
              className={`relative px-2.5 sm:px-3 py-2 rounded-lg glass-control hover:border-[#FFF000] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isWinterThemeActive ? 'winter-avatar-halo hover:!border-[#FBCFE8]' : ''
              }`}
              aria-label={
                unreadCount > 0
                  ? `Account settings for ${user.displayName} (${unreadCount} unread message${unreadCount === 1 ? '' : 's'})`
                  : `Account settings for ${user.displayName}`
              }
            >
              {isWinterThemeActive ? (
                <Snowflake className="w-3.5 h-3.5 text-[#F9A8D4] shrink-0" aria-hidden="true" />
              ) : (
                <User className="w-3.5 h-3.5 text-[#FFF000] shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline max-w-[100px] truncate">{user.displayName}</span>
              {user.verified && <VerifiedBadge size="sm" />}
              {user.day1Blessed && <Day1Badge size="sm" />}
              {unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#E60A14] text-white text-[10px] font-bold font-mono inline-flex items-center justify-center leading-none tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-2.5 sm:px-3 py-2 rounded-lg glass-control hover:border-[#FFF000] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[#FFF000] shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}

          {room ? (
            <button
              type="button"
              onClick={() => onOpenActiveParty?.()}
              className="px-3 py-2 rounded-lg glass-cobalt border-[#FFF000]/70 text-white text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer hover:brightness-110"
            >
              <Users className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
              <span className="font-mono">{room.code}</span>
              <span className="text-[#CBD5E1] font-normal tabular-nums hidden sm:inline">({room.members.length})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openJoinModal()}
              className="px-3 sm:px-4 py-2 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Watch Party</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Liquid Glass Icon Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-white/10 px-2 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar mobile-nav-fade"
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
              className={`min-h-[36px] text-xs font-semibold whitespace-nowrap shrink-0 py-1.5 px-3 rounded-xl inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.97] ${
                isActive
                  ? 'glass-cobalt text-white'
                  : 'text-[#CBD5E1] bg-white/[0.04] border border-white/10 hover:bg-white/[0.09] hover:text-white'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#FFF000]' : 'text-[#94A3B8]'}`}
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
