import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  CalendarClock,
  ChevronDown,
  Clapperboard,
  Film,
  Gift,
  Home,
  KeyRound,
  Layers,
  LayoutGrid,
  Lock,
  Radio,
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
  | 'live'
  | 'marathons'
  | 'bodycams'
  | 'surprise'
  | 'search'
  | 'mylist'
  | 'refer';

interface NavbarProps {
  activeTab: NavTab;
  onNavigateTab: (tab: NavTab) => void;
  onLogoClick?: () => void;
  onQuickLock?: () => void;
  onOpenActiveParty?: () => void;
  onOpenProfiles?: () => void;
  onOpenAdminDashboard?: () => void;
  onOpenAdminKeys?: () => void;
  overlayNav?: boolean;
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
  overlayNav = false,
}: NavbarProps) {
  const { user, openAuthModal, openAccountModal } = useAccount();
  const { isAdminAuthenticated, adminDay1Preview } = useAdmin();
  const { unreadCount } = useMessages();
  const { room, openJoinModal } = useWatchParty();
  const { profiles, activeProfile, setActiveProfile } = useProfile();
  const { siteConfig, liveChannels } = useSiteConfig();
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
  const liveRoomActive = liveChannels.some(
    (channel) => channel.enabled && !channel.isDefault
  );
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const navMeasureRef = useRef<HTMLDivElement>(null);
  const [visibleDesktopTabs, setVisibleDesktopTabs] = useState<NavTab[] | null>(null);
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
    setMoreMenuOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (!overlayNav) {
      setScrolled(false);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [overlayNav]);

  const transparentNav = overlayNav && !scrolled;

  useEffect(() => {
    if (!moreSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreSheetOpen]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreMenuOpen]);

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
    `whitespace-nowrap shrink-0 cursor-pointer px-3 py-1.5 rounded-full text-[13px] tracking-[-0.005em] transition-all ${
      activeTab === tab
        ? 'bg-[#F8F7F3]/[0.1] text-[#F8F7F3] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
        : 'text-[#A9B0C4] font-medium hover:text-[#F8F7F3] hover:bg-[#F8F7F3]/[0.06]'
    }`;

  const isMoreTabActive =
    moreSheetOpen ||
    activeTab === 'movies' ||
    activeTab === 'tv' ||
    activeTab === 'coming-soon' ||
    activeTab === 'live' ||
    activeTab === 'marathons' ||
    activeTab === 'bodycams' ||
    activeTab === 'surprise' ||
    activeTab === 'refer';

  const desktopLinks = useMemo<Array<{ id: NavTab; label: string; liveDot?: boolean }>>(
    () => [
      { id: 'home', label: 'Home' },
      { id: 'platforms', label: 'Platforms' },
      { id: 'movies', label: 'Movies' },
      { id: 'tv', label: 'TV Shows' },
      { id: 'live', label: 'Live', liveDot: true },
      { id: 'marathons', label: 'Movie Marathon' },
      { id: 'coming-soon', label: 'Coming Soon' },
      ...(siteConfig.bodyCamsEnabled !== false
        ? [{ id: 'bodycams' as const, label: 'Body Cams' }]
        : []),
      { id: 'surprise', label: 'Surprise Me' },
      { id: 'mylist', label: 'My List' },
    ],
    [siteConfig.bodyCamsEnabled]
  );

  // Measure the real nav width and collapse links that no longer fit into the "More" menu,
  // so links never spill underneath the right-hand utility cluster at any viewport or zoom.
  useLayoutEffect(() => {
    const nav = navRef.current;
    const measureRow = navMeasureRef.current;
    if (!nav || !measureRow) return;

    const recompute = () => {
      const budget = nav.clientWidth;
      if (budget <= 0) return;
      const navGap = parseFloat(getComputedStyle(nav).columnGap) || 0;
      const widths = new Map<string, number>();
      for (const child of Array.from(measureRow.children) as HTMLElement[]) {
        const key = child.dataset.navMeasure;
        if (key) widths.set(key, child.getBoundingClientRect().width);
      }
      const moreWidth = widths.get('more') ?? 0;
      const coreIds: NavTab[] = ['home', 'movies', 'tv', 'live', 'mylist'];
      const optionalPriority: NavTab[] = ['platforms', 'marathons', 'coming-soon', 'bodycams', 'surprise'];
      const available = desktopLinks.map((l) => l.id).filter((id) => widths.has(id));
      const core = coreIds.filter((id) => available.includes(id));
      const visible = new Set<NavTab>(core);
      let used =
        core.reduce((sum, id) => sum + (widths.get(id) ?? 0), 0) +
        navGap * Math.max(0, core.length - 1);
      for (const id of optionalPriority) {
        if (!available.includes(id)) continue;
        const width = (widths.get(id) ?? 0) + (visible.size > 0 ? navGap : 0);
        if (used + width <= budget) {
          visible.add(id);
          used += width;
        }
      }
      if (visible.size < available.length) {
        const dropOrder = [...optionalPriority].reverse();
        while (used + navGap + moreWidth > budget) {
          const victim = dropOrder.find((id) => visible.has(id));
          if (!victim) break;
          visible.delete(victim);
          used -= (widths.get(victim) ?? 0) + navGap;
        }
      }
      const next = desktopLinks.map((l) => l.id).filter((id) => visible.has(id));
      setVisibleDesktopTabs((prev) =>
        prev && prev.length === next.length && prev.every((id, i) => id === next[i]) ? prev : next
      );
    };

    recompute();
    const observer = new ResizeObserver(recompute);
    observer.observe(nav);
    observer.observe(measureRow);
    window.addEventListener('resize', recompute);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', recompute);
    };
  }, [desktopLinks]);

  const visibleTabs = visibleDesktopTabs ?? desktopLinks.map((l) => l.id);
  const hiddenDesktopLinks = desktopLinks.filter((l) => !visibleTabs.includes(l.id));
  const moreMenuLinks: Array<{ id: NavTab; label: string }> = hiddenDesktopLinks;
  const isMoreMenuTabActive = moreMenuLinks.some((l) => l.id === activeTab);

  return (
    <>
    <header
      className={`${overlayNav ? 'fixed' : 'sticky'} inset-x-0 top-0 z-40 transition-colors duration-300 ${
        transparentNav
          ? 'bg-gradient-to-b from-[#07080F]/90 via-[#07080F]/50 to-transparent'
          : 'glass-bar border-b border-[#F8F7F3]/[0.08] shadow-[0_12px_34px_-24px_rgba(0,0,0,0.9)]'
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 h-[62px] lg:h-[72px] flex items-center justify-between gap-3 sm:gap-6">
        <div className="flex items-center gap-5 lg:gap-6 xl:gap-8 flex-1 min-w-0">
        {/* LIDLFLIX Emblem & Wordmark (Triple-tap to lock back to cover) */}
        <button
          type="button"
          onClick={handleBrandLogoTap}
          className="relative whitespace-nowrap shrink-0 flex items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F8F7F3] rounded-lg py-1"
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

        {/* Clean Single-Line Navigation Links (links that don't fit collapse into More) */}
        <nav
          ref={navRef}
          className="hidden lg:flex flex-1 items-center gap-1.5 xl:gap-2 min-w-0 pl-2"
          aria-label="Main navigation"
        >
          {desktopLinks
            .filter((link) => visibleTabs.includes(link.id))
            .map((link) =>
              link.liveDot ? (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => onNavigateTab(link.id)}
                  className={`${linkClass(link.id)} inline-flex items-center gap-1.5`}
                >
                  {liveRoomActive && (
                    <span className="relative flex w-1.5 h-1.5" aria-hidden="true">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-[#FF3B4E] opacity-70 animate-ping" />
                      <span className="relative inline-flex rounded-full w-1.5 h-1.5 bg-[#FF3B4E]" />
                    </span>
                  )}
                  <span>{link.label}</span>
                </button>
              ) : (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => onNavigateTab(link.id)}
                  className={linkClass(link.id)}
                >
                  {link.label}
                </button>
              )
            )}

          {/* Compact overflow menu shown only while the full link list doesn't fit */}
          {moreMenuLinks.length > 0 && (
          <div ref={moreMenuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMoreMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={moreMenuOpen}
              className={`whitespace-nowrap shrink-0 cursor-pointer px-3 py-1.5 rounded-full text-[13px] transition-all inline-flex items-center gap-1 ${
                isMoreMenuTabActive
                  ? 'bg-[#F8F7F3]/[0.1] text-[#F8F7F3] font-semibold'
                  : 'text-[#A9B0C4] font-medium hover:text-[#F8F7F3] hover:bg-[#F8F7F3]/[0.06]'
              }`}
            >
              <span>More</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${moreMenuOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            <AnimatePresence>
              {moreMenuOpen && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.97 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute left-0 top-full mt-3 z-50 w-48 rounded-xl glass-elevated p-1.5 space-y-0.5 text-sm origin-top-left"
                >
                  {moreMenuLinks.map((link) => {
                    const isActive = activeTab === link.id;
                    return (
                      <button
                        key={link.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          onNavigateTab(link.id);
                        }}
                        className={`w-full px-3 py-2 rounded-lg text-left whitespace-nowrap cursor-pointer transition-colors ${
                          isActive
                            ? 'glass-cobalt text-[#07080F] font-bold'
                            : 'text-[#CDD2E1] hover:bg-[#F8F7F3]/[0.08] hover:text-[#F8F7F3]'
                        }`}
                      >
                        {link.label}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          )}
        </nav>
        </div>

        {/* Right Utility Cluster */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {isAdminAuthenticated && (
            <div className="hidden md:flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAdminDashboard?.()}
                className="px-2.5 py-1.5 rounded-full bg-[#F8F7F3]/12 border border-[#F8F7F3]/35 hover:border-[#F8F7F3]/70 text-[#F8F7F3] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                aria-label="Open Admin Panel"
                title="Admin Panel"
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden 2xl:inline">Admin</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAdminKeys?.()}
                className="px-2.5 py-1.5 rounded-full bg-[#F8F7F3]/12 border border-[#F8F7F3]/35 hover:border-[#F8F7F3]/70 text-[#F8F7F3] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                aria-label="Open Key Panel"
                title="Key Panel"
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden 2xl:inline">Keys</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigateTab('search')}
            className={`hidden lg:flex w-9 h-9 rounded-full items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'search'
                ? 'bg-[#F8F7F3] text-[#07080F]'
                : 'text-[#C3C9D8] hover:text-[#F8F7F3] hover:bg-[#F8F7F3]/[0.08]'
            }`}
            aria-label="Search movies and TV shows"
            title="Search"
          >
            <Search className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          {siteConfig.referralsEnabled !== false && (
            <button
              type="button"
              onClick={() => onNavigateTab('refer')}
              className={`hidden lg:flex w-9 h-9 rounded-full items-center justify-center transition-colors cursor-pointer ${
                activeTab === 'refer'
                  ? 'bg-[#F8F7F3] text-[#07080F]'
                  : 'text-[#C3C9D8] hover:text-[#F8F7F3] hover:bg-[#F8F7F3]/[0.08]'
              }`}
              aria-label="Refer a Friend"
              title="Refer a Friend"
            >
              <Gift className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          )}

          {siteConfig.watchTogetherEnabled !== false && (room ? (
            <button
              type="button"
              onClick={() => onOpenActiveParty?.()}
              className="px-3 py-1.5 rounded-full glass-cobalt text-[#07080F] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:brightness-110"
            >
              <Users className="w-3.5 h-3.5 text-[#07080F]" aria-hidden="true" />
              <span className="font-mono">{room.code}</span>
              <span className="text-[#07080F]/80 font-normal tabular-nums hidden sm:inline">
                ({room.members.length})
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openJoinModal()}
              className="px-3.5 py-1.5 rounded-full bg-[#F8F7F3]/[0.05] border border-[#F8F7F3]/[0.1] hover:border-[#F8F7F3]/[0.24] text-[#F8F7F3] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title="Watch Together"
            >
              <Users className="w-3.5 h-3.5 text-[#FF3B4E] shrink-0" aria-hidden="true" />
              <span className="hidden 2xl:inline">Watch Party</span>
            </button>
          ))}

          {user ? (
            <button
              type="button"
              onClick={() => openAccountModal(unreadCount > 0 ? 'messages' : 'profile')}
              className={`relative px-3 py-1.5 rounded-full bg-[#F8F7F3]/[0.05] border border-[#F8F7F3]/[0.1] hover:border-[#F8F7F3]/[0.24] text-[#F8F7F3] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
                <User className="w-3.5 h-3.5 text-[#F8F7F3] shrink-0" aria-hidden="true" />
              )}
              <span className="hidden 2xl:inline max-w-[96px] truncate">{user.displayName}</span>
              {user.verified && <VerifiedBadge size="sm" />}
              {user.day1Blessed && <Day1Badge size="sm" />}
              {unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF3B4E] text-[#07080F] text-[10px] font-bold font-mono inline-flex items-center justify-center leading-none tabular-nums">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-4 py-1.5 rounded-xl glass-cobalt text-[#07080F] text-xs sm:text-sm font-semibold inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer"
            >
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
                className="p-0.5 pr-2 rounded-full bg-[#F8F7F3]/[0.06] border border-[#F8F7F3]/[0.14] hover:border-[#F8F7F3]/70 text-[#F8F7F3] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                aria-label={`Family profile: ${activeProfile.name}`}
              >
                <ProfileAvatar
                  profile={activeProfile}
                  size="xs"
                  className={`rounded-full ${isDay1ThemeActive ? 'day1-avatar-halo' : ''}`}
                />
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#9BA2B6] transition-transform ${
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
                    <div className="px-3 py-1.5 border-b border-[#F8F7F3]/[0.08] text-[11px] text-[#9BA2B6]">
                      Watching as <span className="font-bold text-[#F8F7F3]">{activeProfile.name}</span>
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
                                ? 'glass-cobalt text-[#07080F] font-bold'
                                : 'text-[#CDD2E1] hover:bg-[#F8F7F3]/[0.08] hover:text-[#F8F7F3]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <ProfileAvatar profile={p} size="xs" />
                              <span className="truncate">{p.name}</span>
                            </div>
                            {isCurrent && (
                              <span className="text-[10px] uppercase font-bold text-[#07080F]">Active</span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <div className="border-t border-[#F8F7F3]/[0.08] pt-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onOpenProfiles?.();
                        }}
                        className="w-full px-2.5 py-2 rounded-xl text-left text-[#F8F7F3] hover:bg-[#F8F7F3]/[0.08] flex items-center gap-2 cursor-pointer transition-colors font-semibold"
                      >
                        <Users className="w-3.5 h-3.5 text-[#F8F7F3]" />
                        <span>Switch / Manage Profiles</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onNavigateTab('mylist');
                        }}
                        className="w-full px-2.5 py-2 rounded-xl text-left text-[#CDD2E1] hover:bg-[#F8F7F3]/[0.08] hover:text-[#F8F7F3] flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <Bookmark className="w-3.5 h-3.5 text-[#F8F7F3]" />
                        <span>{activeProfile.name}&#39;s My List</span>
                      </button>
                    </div>

                    {isAdminAuthenticated && (
                      <div className="border-t border-[#F8F7F3]/[0.08] pt-1 space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            onOpenAdminDashboard?.();
                          }}
                          className="w-full px-2.5 py-2 rounded-xl text-left text-[#F8F7F3] hover:bg-[#F8F7F3]/[0.08] flex items-center gap-2 cursor-pointer transition-colors font-semibold"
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
                          className="w-full px-2.5 py-2 rounded-xl text-left text-[#F8F7F3] hover:bg-[#F8F7F3]/[0.08] flex items-center gap-2 cursor-pointer transition-colors font-semibold"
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

      {/* Invisible mirror of the desktop links used to measure their natural widths */}
      <div
        ref={navMeasureRef}
        aria-hidden="true"
        className="hidden lg:flex absolute left-0 top-0 items-center gap-1.5 xl:gap-2 pl-2 invisible pointer-events-none -z-10"
      >
        {desktopLinks.map((link) => (
          <span
            key={link.id}
            data-nav-measure={link.id}
            className="whitespace-nowrap shrink-0 px-3 py-1.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5"
          >
            {link.liveDot && <span className="w-1.5 h-1.5" aria-hidden="true" />}
            {link.label}
          </span>
        ))}
        <span
          data-nav-measure="more"
          className="whitespace-nowrap shrink-0 px-3 py-1.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-1"
        >
          More
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        </span>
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
            <div className="w-10 h-1 rounded-full bg-[#F8F7F3]/20 mx-auto" aria-hidden="true" />
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display text-base font-bold text-[#F8F7F3]">Browse LIDLFLIX</h2>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="w-8 h-8 rounded-xl glass-control text-[#CDD2E1] hover:text-[#F8F7F3] flex items-center justify-center cursor-pointer"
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
                  { id: 'live', label: 'Live Room', desc: 'Public movie night', icon: Radio },
                  { id: 'marathons', label: 'Movie Marathon', desc: 'Binge film universes', icon: Film },
                  ...(siteConfig.bodyCamsEnabled !== false
                    ? [{ id: 'bodycams', label: 'Body Cams', desc: 'Real footage', icon: ShieldAlert }]
                    : []),
                  { id: 'surprise', label: 'Surprise Me', desc: 'Movie Tinder', icon: Shuffle },
                  ...(siteConfig.referralsEnabled !== false
                    ? [{ id: 'refer', label: 'Refer a Friend', desc: 'Share access keys', icon: Gift }]
                    : []),
                ] as Array<{ id: NavTab; label: string; desc: string; icon: typeof Clapperboard }>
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
                        ? 'glass-cobalt !border-[#F8F7F3]/80 text-[#07080F]'
                        : 'glass-control text-[#F8F7F3]'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive ? 'bg-[#F8F7F3] text-[#07080F]' : 'bg-[#F8F7F3]/[0.06] text-[#F8F7F3]'
                      }`}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold truncate">{label}</p>
                      <p
                        className={`text-[11px] truncate ${
                          isActive ? 'text-[#07080F]/80' : 'text-[#A9B0C4]'
                        }`}
                      >
                        {desc}
                      </p>
                    </div>
                  </button>
                );
              })}

              {siteConfig.watchTogetherEnabled !== false && (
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
                  room ? 'glass-cobalt text-[#07080F]' : 'glass-control text-[#F8F7F3]'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-[#F8F7F3]/[0.06] text-[#FFC857] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold truncate">
                    {room ? `Room ${room.code}` : 'Watch Party'}
                  </p>
                  <p
                    className={`text-[11px] truncate ${
                      room ? 'text-[#07080F]/80' : 'text-[#A9B0C4]'
                    }`}
                  >
                    {room ? `${room.members.length} watching` : 'Watch together'}
                  </p>
                </div>
              </button>
              )}

              {isAdminAuthenticated && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreSheetOpen(false);
                      onOpenAdminDashboard?.();
                    }}
                    className="p-3.5 rounded-2xl text-left flex items-center gap-3 transition-all active:scale-[0.97] cursor-pointer glass-control !border-[#F8F7F3]/45 text-[#F8F7F3]"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#F8F7F3]/15 text-[#F8F7F3] flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold truncate text-[#F8F7F3]">
                        Admin Panel
                      </p>
                      <p className="text-[11px] text-[#A9B0C4] truncate">Site dashboard</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMoreSheetOpen(false);
                      onOpenAdminKeys?.();
                    }}
                    className="p-3.5 rounded-2xl text-left flex items-center gap-3 transition-all active:scale-[0.97] cursor-pointer glass-control !border-[#F8F7F3]/45 text-[#F8F7F3]"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#F8F7F3]/15 text-[#F8F7F3] flex items-center justify-center shrink-0">
                      <KeyRound className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold truncate text-[#F8F7F3]">
                        Key Panel
                      </p>
                      <p className="text-[11px] text-[#A9B0C4] truncate">Access keys</p>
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
                  className="col-span-2 p-3 rounded-2xl text-left flex items-center justify-between gap-3 transition-all active:scale-[0.98] cursor-pointer glass-control text-[#F8F7F3]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#F8F7F3]/[0.06] text-[#A9B0C4] flex items-center justify-center shrink-0">
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-[#F8F7F3] truncate">
                        Lock Screen
                      </p>
                      <p className="text-[11px] text-[#A9B0C4] truncate">
                        Return to cover site · or triple-tap logo
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-[#A9B0C4] shrink-0">Shift+L</span>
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
      className="lg:hidden mobile-bottom-nav mobile-bottom-nav-safe fixed inset-x-0 bottom-0 z-40 glass-bar border-t border-[#F8F7F3]/[0.1]"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#F8F7F3]/45 to-transparent"
        aria-hidden="true"
      />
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
                isActive ? 'text-[#F8F7F3]' : 'text-[#9BA2B6] hover:text-[#F8F7F3]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="mobile-bottom-nav-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute top-0.5 w-8 h-[3px] rounded-full bg-gradient-to-r from-[#FF3B4E] to-[#FF8A3D]"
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
            isMoreTabActive ? 'text-[#F8F7F3]' : 'text-[#9BA2B6] hover:text-[#F8F7F3]'
          }`}
        >
          {isMoreTabActive && (
            <motion.span
              layoutId="mobile-bottom-nav-pill"
              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
              className="absolute top-0.5 w-8 h-[3px] rounded-full bg-gradient-to-r from-[#FF3B4E] to-[#FF8A3D]"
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
