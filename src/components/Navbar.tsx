import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  CalendarClock,
  ChevronDown,
  Clapperboard,
  Home,
  KeyRound,
  Layers,
  LayoutGrid,
  Lock,
  LogIn,
  Search,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  Snowflake,
  Tv,
  User,
  Users,
  X,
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
  onQuickLock?: () => void;
  onOpenActiveParty?: () => void;
  onOpenProfiles?: () => void;
  onOpenAdminDashboard?: () => void;
  onOpenAdminKeys?: () => void;
}

export function Navbar({
  activeTab,
  onNavigateTab,
  onLogoClick,
  onQuickLock,
  onOpenActiveParty,
  onOpenProfiles,
  onOpenAdminDashboard,
  onOpenAdminKeys,
}: NavbarProps) {
  const { user, openAuthModal, openAccountModal } = useAccount();
  const { isAdminAuthenticated, adminDay1Preview } = useAdmin();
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
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const logoTapCountRef = useRef(0);
  const logoTapResetRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (logoTapResetRef.current !== null) {
        window.clearTimeout(logoTapResetRef.current);
      }
    };
  }, []);

  const handleBrandLogoTap = () => {
    if (onQuickLock) {
      logoTapCountRef.current += 1;
      if (logoTapResetRef.current !== null) {
        window.clearTimeout(logoTapResetRef.current);
      }
      if (logoTapCountRef.current >= 3) {
        logoTapCountRef.current = 0;
        logoTapResetRef.current = null;
        setMoreSheetOpen(false);
        setProfileMenuOpen(false);
        onQuickLock();
        return;
      }
      logoTapResetRef.current = window.setTimeout(() => {
        logoTapCountRef.current = 0;
        logoTapResetRef.current = null;
      }, 1100);
    }
    if (onLogoClick) {
      onLogoClick();
    } else {
      onNavigateTab('home');
    }
  };

  useEffect(() => {
    setMoreSheetOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!moreSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreSheetOpen]);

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

  const isMoreTabActive =
    moreSheetOpen ||
    activeTab === 'movies' ||
    activeTab === 'tv' ||
    activeTab === 'coming-soon' ||
    activeTab === 'bodycams' ||
    activeTab === 'surprise';

  return (
    <>
    <header className="sticky top-0 z-40 glass-bar border-b border-white/[0.07]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-[60px] lg:h-[64px] flex items-center justify-between gap-3 sm:gap-6">
        {/* Modern LIDLFLIX Emblem & Wordmark (Triple-tap to lock back to cover) */}
        <button
          type="button"
          onClick={handleBrandLogoTap}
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
          {isAdminAuthenticated && (
            <div className="hidden md:flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAdminDashboard?.()}
                className="px-2.5 py-1.5 rounded-full bg-[#FFD100]/12 border border-[#FFD100]/35 hover:border-[#FFD100]/70 text-[#FFD100] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                aria-label="Open Admin Panel"
                title="Admin Panel"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">Admin</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAdminKeys?.()}
                className="px-2.5 py-1.5 rounded-full bg-[#FFD100]/12 border border-[#FFD100]/35 hover:border-[#FFD100]/70 text-[#FFD100] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                aria-label="Open Key Panel"
                title="Key Panel"
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden xl:inline">Keys</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigateTab('search')}
            className={`hidden lg:flex w-9 h-9 rounded-full items-center justify-center transition-colors cursor-pointer ${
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

                    {isAdminAuthenticated && (
                      <div className="border-t border-white/[0.08] pt-1 space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onOpenAdminDashboard?.();
                          }}
                          className="w-full px-2.5 py-2 rounded-xl text-left text-[#FFD100] hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer transition-colors font-semibold"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Admin Panel</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onOpenAdminKeys?.();
                          }}
                          className="w-full px-2.5 py-2 rounded-xl text-left text-[#FFD100] hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer transition-colors font-semibold"
                        >
                          <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Key Panel</span>
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
    </header>

    {/* Mobile Slide-Up Explore Sheet (Movies, TV, Coming Soon, Body Cams, Surprise Me, Watch Party) */}
    <AnimatePresence>
      {moreSheetOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={() => setMoreSheetOpen(false)}
          className="lg:hidden mobile-bottom-nav fixed inset-0 z-40 bg-black/65 backdrop-blur-sm flex items-end"
        >
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl glass-elevated border-b-0 px-4 pt-3 pb-24 space-y-3.5 shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" aria-hidden="true" />
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-base font-bold text-white">Browse LIDLFLIX</h2>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="w-8 h-8 rounded-xl glass-control text-[#CBD5E1] hover:text-white flex items-center justify-center cursor-pointer"
                aria-label="Close browse menu"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'movies', label: 'Movies', desc: 'Feature films', icon: Clapperboard },
                  { id: 'tv', label: 'TV Shows', desc: 'Series & seasons', icon: Tv },
                  { id: 'coming-soon', label: 'Coming Soon', desc: 'Upcoming drops', icon: CalendarClock },
                  { id: 'bodycams', label: 'Body Cams', desc: 'Real footage', icon: ShieldAlert },
                  { id: 'surprise', label: 'Surprise Me', desc: 'Movie Tinder', icon: Shuffle },
                ] as const
              ).map(({ id, label, desc, icon: Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setMoreSheetOpen(false);
                      onNavigateTab(id);
                    }}
                    className={`p-3.5 rounded-2xl text-left flex items-center gap-3 transition-all active:scale-[0.97] cursor-pointer ${
                      isActive
                        ? 'glass-cobalt !border-[#FFD100]/80 text-white'
                        : 'glass-control text-white'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-[#FFD100] text-[#090B10]' : 'bg-white/[0.06] text-[#FFD100]'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold truncate">{label}</p>
                      <p className="text-[11px] text-[#94A3B8] truncate">{desc}</p>
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  if (room) {
                    onOpenActiveParty?.();
                  } else {
                    openJoinModal();
                  }
                }}
                className={`p-3.5 rounded-2xl text-left flex items-center gap-3 transition-all active:scale-[0.97] cursor-pointer ${
                  room ? 'glass-cobalt text-white' : 'glass-control text-white'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-white/[0.06] text-[#60A5FA] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold truncate">
                    {room ? `Room ${room.code}` : 'Watch Party'}
                  </p>
                  <p className="text-[11px] text-[#94A3B8] truncate">
                    {room ? `${room.members.length} watching` : 'Watch together'}
                  </p>
                </div>
              </button>

              {isAdminAuthenticated && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreSheetOpen(false);
                      onOpenAdminDashboard?.();
                    }}
                    className="p-3.5 rounded-2xl text-left flex items-center gap-3 transition-all active:scale-[0.97] cursor-pointer glass-control !border-[#FFD100]/45 text-white"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#FFD100]/15 text-[#FFD100] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold truncate text-[#FFD100]">
                        Admin Panel
                      </p>
                      <p className="text-[11px] text-[#94A3B8] truncate">Site dashboard</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreSheetOpen(false);
                      onOpenAdminKeys?.();
                    }}
                    className="p-3.5 rounded-2xl text-left flex items-center gap-3 transition-all active:scale-[0.97] cursor-pointer glass-control !border-[#FFD100]/45 text-white"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#FFD100]/15 text-[#FFD100] flex items-center justify-center shrink-0">
                      <KeyRound className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold truncate text-[#FFD100]">
                        Key Panel
                      </p>
                      <p className="text-[11px] text-[#94A3B8] truncate">Access keys</p>
                    </div>
                  </button>
                </>
              )}

              {onQuickLock && (
                <button
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false);
                    onQuickLock();
                  }}
                  className="col-span-2 p-3 rounded-2xl text-left flex items-center justify-between gap-3 transition-all active:scale-[0.98] cursor-pointer glass-control text-white"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white/[0.06] text-[#94A3B8] flex items-center justify-center shrink-0">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-white truncate">
                        Lock Screen
                      </p>
                      <p className="text-[11px] text-[#94A3B8] truncate">
                        Return to cover site · or triple-tap logo
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-[#94A3B8] shrink-0">Shift+L</span>
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

    {/* Native-Style Fixed Mobile Bottom Navigation Bar */}
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden mobile-bottom-nav mobile-bottom-nav-safe fixed inset-x-0 bottom-0 z-40 glass-bar border-t border-white/[0.1]"
    >
      <div className="grid grid-cols-5 h-[58px] px-1.5 max-w-xl mx-auto">
        {(
          [
            { id: 'home', label: 'Home', icon: Home },
            { id: 'platforms', label: 'Platforms', icon: Layers },
            { id: 'search', label: 'Search', icon: Search },
            { id: 'mylist', label: 'My List', icon: Bookmark },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const isActive = !moreSheetOpen && activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMoreSheetOpen(false);
                onNavigateTab(id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 rounded-xl transition-colors active:scale-95 cursor-pointer ${
                isActive ? 'text-[#FFD100]' : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="mobile-bottom-nav-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute top-0.5 w-7 h-[2.5px] rounded-full bg-[#FFD100]"
                />
              )}
              <Icon className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
              <span className="text-[10px] font-semibold tracking-tight leading-none">
                {label}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreSheetOpen((prev) => !prev)}
          aria-expanded={moreSheetOpen}
          className={`relative flex flex-col items-center justify-center gap-1 rounded-xl transition-colors active:scale-95 cursor-pointer ${
            isMoreTabActive ? 'text-[#FFD100]' : 'text-[#9CA3AF] hover:text-white'
          }`}
        >
          {isMoreTabActive && (
            <motion.span
              layoutId="mobile-bottom-nav-pill"
              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
              className="absolute top-0.5 w-7 h-[2.5px] rounded-full bg-[#FFD100]"
            />
          )}
          <LayoutGrid className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
          <span className="text-[10px] font-semibold tracking-tight leading-none">
            Browse
          </span>
        </button>
      </div>
    </nav>
    </>
  );
}
