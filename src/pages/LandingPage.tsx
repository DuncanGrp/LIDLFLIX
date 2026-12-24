import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Coffee,
  Film,
  LogIn,
  Mail,
  Play,
  Search,
  Send,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Tv,
  User,
  Users,
  Zap,
} from 'lucide-react';
import heroCinemaVisual from '../assets/images/lidlflix_modern_cinema_1798154109143.jpg';
import { BrandMark } from '../components/BrandMark';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { Snowflakes } from '../components/Snowflakes';
import { useAccount } from '../context/AccountContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { submitFeedbackToFirestore } from '../services/firebaseAdmin';
import type { FeedbackTopic } from '../types/admin';

interface LandingPageProps {
  onStartWatching: () => void;
  onJoinParty: () => void;
  onSurpriseMe: () => void;
  onBrowseMovies: () => void;
  onBrowseTv: () => void;
  onOpenSearch: () => void;
  onOpenMyList: () => void;
  onOpenDonate?: () => void;
}

type LandingNavSection = 'home' | 'about' | 'why' | 'contact';

export function LandingPage({
  onStartWatching,
  onJoinParty,
  onSurpriseMe,
  onBrowseMovies,
  onBrowseTv,
  onOpenSearch,
  onOpenMyList,
  onOpenDonate,
}: LandingPageProps) {
  const { user, openAuthModal, openAccountModal } = useAccount();
  const { siteConfig } = useSiteConfig();
  const [activeNav, setActiveNav] = useState<LandingNavSection>('home');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<FeedbackTopic>('Title Request');
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [submittingForm, setSubmittingForm] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const scrollToSection = (section: LandingNavSection, elementId?: string) => {
    setActiveNav(section);
    if (!elementId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setFormError('Please fill in your name, email address, and message.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid email address.');
      return;
    }

    setFormError('');
    setSubmittingForm(true);
    try {
      const saved = await submitFeedbackToFirestore({
        name: trimmedName,
        email: trimmedEmail,
        topic,
        message: trimmedMessage,
      });
      setSubmittedEmail(saved.email || trimmedEmail);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to send your note right now. Please try again.'
      );
    } finally {
      setSubmittingForm(false);
    }
  };

  const navLinkClass = (section: LandingNavSection) =>
    activeNav === section
      ? 'relative inline-flex items-center px-1 py-1.5 text-sm font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer after:content-[""] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2px] after:rounded-full after:bg-[#FFD100]'
      : 'inline-flex items-center px-1 py-1.5 text-sm font-medium text-[#9CA3AF] hover:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer transition-colors';

  return (
    <div className="min-h-screen text-[#F8FAFC] flex flex-col relative">
      <div className="apple-glass-backdrop" aria-hidden="true" />
      {siteConfig.holidayThemeEnabled && (
        <>
          <Snowflakes />
          <div className="relative z-10 max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-4 w-full">
            <div className="glass-surface border-[#FFD100]/30 rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-xl" role="img" aria-label="Christmas tree">🎄</span>
                <p className="font-display text-sm font-bold text-[#F8FAFC]">
                  Merry Christmas &amp; Happy Holidays from LIDLFLIX
                </p>
              </div>
              <span className="text-xs font-semibold font-mono tracking-wider uppercase text-[#FFD100]">
                Season&apos;s Greetings
              </span>
            </div>
          </div>
        </>
      )}

      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 glass-bar border-b border-white/[0.07]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 h-[68px] flex items-center justify-between gap-4 sm:gap-8">
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className="relative inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFD100] rounded-lg py-1"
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

          <nav className="hidden md:flex items-center gap-7 lg:gap-9" aria-label="Welcome navigation">
            <button type="button" onClick={() => scrollToSection('home')} className={navLinkClass('home')}>
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about', 'about-lidlflix')}
              className={navLinkClass('about')}
            >
              About
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('why', 'why-lidlflix')}
              className={navLinkClass('why')}
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contact', 'contact-lidlflix')}
              className={navLinkClass('contact')}
            >
              Contact
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => openAccountModal()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.05] border border-white/[0.1] hover:border-white/[0.25] text-[#F8FAFC] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                aria-label={`Account settings for ${user.displayName}`}
              >
                <User className="w-3.5 h-3.5 text-[#FFD100] shrink-0" aria-hidden="true" />
                <span className="max-w-[110px] truncate">{user.displayName}</span>
                {user.verified && <VerifiedBadge size="sm" />}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/[0.05] border border-white/[0.1] hover:border-white/[0.25] text-[#F8FAFC] text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-[#FFD100] shrink-0" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={onStartWatching}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-full glass-gold text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>Start Watching</span>
            </button>
          </div>
        </div>

        {/* Compact Mobile Navigation Row */}
        <div className="md:hidden border-t border-white/[0.06] px-5 py-2 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'home', label: 'Home', target: undefined },
              { id: 'about', label: 'About', target: 'about-lidlflix' },
              { id: 'why', label: 'Features', target: 'why-lidlflix' },
              { id: 'contact', label: 'Contact', target: 'contact-lidlflix' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id, item.target)}
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                activeNav === item.id ? 'bg-[#FFD100] text-[#090B10]' : 'text-[#9CA3AF]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Modern Split-Screen Hero */}
      <section className="relative z-10 overflow-hidden border-b border-white/[0.07]">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-10 pb-14 lg:pt-16 lg:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 relative z-10 space-y-6">
            <div className="flex items-center gap-2.5 font-mono text-xs tracking-[0.18em] text-[#9CA3AF] uppercase">
              <span className="text-[#FFD100] font-semibold">LIDLFLIX</span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span>STREAMING REIMAGINED</span>
            </div>

            <h1 className="font-display font-extrabold tracking-[-0.03em] leading-[1.0] [text-wrap:balance] text-[clamp(2.5rem,5vw,4.4rem)] text-[#F8FAFC]">
              Modern streaming,{' '}
              <span className="text-[#FFD100]">zero clutter.</span>
            </h1>

            <p className="text-base sm:text-lg text-[#A1A8B8] leading-relaxed max-w-xl">
              Movies, series, live Watch Parties, streaming platform catalogs, and trailer swiping
              in one fast, ad-free hub—designed to be effortless on every screen.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartWatching}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full glass-gold font-display font-bold text-base whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.98]"
              >
                <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                <span>Start Watching</span>
                <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onJoinParty}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full lidl-red-outline-btn font-display font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
                <span>Watch Party</span>
              </button>

              <button
                type="button"
                onClick={onSurpriseMe}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full lidl-outline-btn font-display font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="w-4 h-4 text-[#FFD100] shrink-0" aria-hidden="true" />
                <span>Movie Tinder</span>
              </button>
            </div>

            {!user && (
              <p className="text-xs text-[#9CA3AF] pt-1">
                Want cloud sync across devices?{' '}
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="text-[#FFD100] hover:underline font-semibold cursor-pointer"
                >
                  Create a free account
                </button>
              </p>
            )}
          </div>

          {/* Right Bespoke Modern Architectural Cinema Visual */}
          <div className="lg:col-span-6 relative">
            <div className="relative w-full aspect-[16/10] rounded-3xl overflow-hidden border border-white/[0.1] shadow-[0_32px_80px_-24px_rgba(0,0,0,0.92),0_0_48px_-20px_rgba(37,99,235,0.28)] bg-[#11141C]">
              <img
                src={heroCinemaVisual}
                alt="Modern minimalist dark cinema living room with widescreen display"
                className="w-full h-full object-cover object-center select-none"
              />
              <div
                className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#090B10]/65 via-transparent to-[#090B10]/15"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Clean 4-Column Feature Strip */}
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pb-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] border-t border-white/[0.08] pt-8">
            <div className="flex items-start gap-3.5 py-4 sm:py-1 sm:pr-6">
              <Sparkles className="w-5 h-5 text-[#FFD100] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-display text-sm font-bold text-[#F8FAFC]">Always Free</p>
                <p className="text-xs text-[#9CA3AF] mt-0.5">No subscriptions or hidden tiers.</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 py-4 sm:py-1 sm:px-6">
              <ShieldCheck className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-display text-sm font-bold text-[#F8FAFC]">Zero Interruptions</p>
                <p className="text-xs text-[#9CA3AF] mt-0.5">Clean player without ad breaks.</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 py-4 sm:py-1 sm:px-6">
              <Users className="w-5 h-5 text-[#FFD100] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-display text-sm font-bold text-[#F8FAFC]">Watch Together</p>
                <p className="text-xs text-[#9CA3AF] mt-0.5">Sync films, TV, and Body Cams live.</p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 py-4 sm:py-1 sm:pl-6">
              <Zap className="w-5 h-5 text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-display text-sm font-bold text-[#F8FAFC]">Instant Start</p>
                <p className="text-xs text-[#9CA3AF] mt-0.5">Smart server preloading with zero wait.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section
        id="about-lidlflix"
        className="relative z-10 scroll-mt-24 max-w-[1440px] mx-auto w-full px-5 sm:px-8 lg:px-12 py-16 lg:py-20 border-b border-white/[0.07]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#FFD100]">
              About
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F8FAFC] tracking-[-0.02em] [text-wrap:balance]">
              Built for speed, designed to get out of your way.
            </h2>
          </div>

          <div className="lg:col-span-7 space-y-6 text-[#A1A8B8] text-base leading-relaxed">
            <p>
              LIDLFLIX brings newly released films, multi-season series, major streaming platform
              catalogs, and live police body-cam feeds into one sleek, flickable interface.
            </p>
            <p>
              Your watchlist, episode progress, and family profiles stay synced automatically—so
              you spend less time searching and more time watching.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onBrowseMovies}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full glass-cobalt text-white text-sm font-semibold cursor-pointer"
              >
                <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Explore Movies</span>
              </button>
              <button
                type="button"
                onClick={onBrowseTv}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.05] border border-white/[0.1] hover:border-white/[0.25] text-[#F8FAFC] text-sm font-semibold cursor-pointer transition-colors"
              >
                <Tv className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Explore TV Shows</span>
              </button>
              <button
                type="button"
                onClick={onOpenSearch}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.05] border border-white/[0.1] hover:border-white/[0.25] text-[#CBD5E1] hover:text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Search Catalog</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Bento Section */}
      <section
        id="why-lidlflix"
        className="relative z-10 scroll-mt-24 max-w-[1440px] mx-auto w-full px-5 sm:px-8 lg:px-12 py-16 lg:py-20 border-b border-white/[0.07] space-y-10"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#FFD100]">
              Features
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F8FAFC] tracking-[-0.02em] [text-wrap:balance]">
              Everything you need for movie night.
            </h2>
          </div>

          <button
            type="button"
            onClick={onStartWatching}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full glass-gold text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
            <span>Open Catalog</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="md:col-span-2 glass-surface-interactive rounded-2xl p-7 space-y-2.5">
            <p className="text-xs font-mono text-[#60A5FA]">01. Watch Together</p>
            <h3 className="font-display text-xl font-bold text-[#F8FAFC]">
              Shared Watch Parties with Live Queue
            </h3>
            <p className="text-sm text-[#A1A8B8] leading-relaxed max-w-2xl">
              Share an invite link, build a group Up Next queue, react in real time, and stay
              synced across movies, episodes, and body cams.
            </p>
          </div>

          <div className="glass-surface-interactive rounded-2xl p-7 space-y-2.5">
            <p className="text-xs font-mono text-[#FFD100]">02. My List</p>
            <h3 className="font-display text-xl font-bold text-[#F8FAFC]">
              Watchlist &amp; Auto Resume
            </h3>
            <p className="text-sm text-[#A1A8B8] leading-relaxed">
              Save titles from Movie Tinder or any carousel and pick up right where you stopped.
            </p>
            <button
              type="button"
              onClick={onOpenMyList}
              className="text-xs font-semibold text-[#FFD100] hover:underline transition-colors cursor-pointer pt-1 inline-flex items-center gap-1"
            >
              <span>View My List</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="glass-surface-interactive rounded-2xl p-7 space-y-2.5">
            <p className="text-xs font-mono text-[#FFD100]">03. Discovery</p>
            <h3 className="font-display text-xl font-bold text-[#F8FAFC]">
              Movie Tinder Swiping
            </h3>
            <p className="text-sm text-[#A1A8B8] leading-relaxed">
              Watch instant trailers, swipe right to save, or super-like to start streaming right
              away.
            </p>
          </div>

          <div className="md:col-span-2 glass-surface-interactive rounded-2xl p-7 space-y-2.5">
            <p className="text-xs font-mono text-[#60A5FA]">04. Platforms</p>
            <h3 className="font-display text-xl font-bold text-[#F8FAFC]">
              All Major Streaming Catalogs in One Place
            </h3>
            <p className="text-sm text-[#A1A8B8] leading-relaxed max-w-2xl">
              Filter by streaming service, switch genres cleanly, inspect cast and ratings, and
              enjoy responsive controls on desktop, tablet, and mobile.
            </p>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section
        id="contact-lidlflix"
        className="relative z-10 scroll-mt-24 max-w-[1440px] mx-auto w-full px-5 sm:px-8 lg:px-12 py-16 lg:py-20"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#FFD100]">Contact</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F8FAFC] tracking-[-0.02em] [text-wrap:balance]">
              Request a title or send feedback.
            </h2>
            <p className="text-sm text-[#9CA3AF] leading-relaxed">
              Spotted a broken stream or want to suggest a film or feature? Send us a message below.
            </p>
            <div className="flex items-center gap-2 text-sm text-[#CBD5E1] pt-2">
              <Mail className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
              <span>support@lidlflix.app</span>
            </div>
          </div>

          <div className="lg:col-span-7 glass-surface rounded-2xl p-6 sm:p-8">
            {submittedEmail ? (
              <div className="space-y-4 py-4">
                <div className="inline-flex items-center gap-2 text-[#FFD100] font-display text-lg font-bold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>Message Received</span>
                </div>
                <p className="text-sm text-[#CBD5E1] leading-relaxed">
                  Thanks for reaching out. Your note has been recorded for{' '}
                  <span className="text-white font-medium">{submittedEmail}</span>.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onStartWatching}
                    className="px-5 py-2.5 rounded-full glass-gold text-sm font-bold cursor-pointer"
                  >
                    Start Watching
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedEmail(null)}
                    className="px-5 py-2.5 rounded-full glass-control text-white text-sm font-semibold cursor-pointer"
                  >
                    Send Another Note
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#CBD5E1]">Name</span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFD100] focus:outline-none text-sm text-white placeholder:text-[#6B7280]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#CBD5E1]">Email</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFD100] focus:outline-none text-sm text-white placeholder:text-[#6B7280]"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#CBD5E1]">Topic</span>
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value as FeedbackTopic)}
                    className="w-full px-3.5 py-2.5 rounded-xl glass-control bg-[#11141C] focus:!border-[#FFD100] focus:outline-none text-sm text-white"
                  >
                    <option value="Title Request">Title Request</option>
                    <option value="Playback Feedback">Playback Feedback</option>
                    <option value="Video Not Playing">Video Not Playing</option>
                    <option value="General Question">General Question</option>
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#CBD5E1]">Message</span>
                  <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell us what movie, series, or feature you'd like to see..."
                    className="w-full px-3.5 py-2.5 rounded-xl glass-control focus:!border-[#FFD100] focus:outline-none text-sm text-white placeholder:text-[#6B7280] resize-y"
                  />
                </label>

                {formError && (
                  <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submittingForm}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full glass-gold font-bold text-sm cursor-pointer active:scale-[0.98] disabled:opacity-60"
                >
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{submittingForm ? 'Sending...' : 'Send Message'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Clean Minimal Footer */}
      <footer className="relative z-10 mt-auto glass-bar border-t border-white/[0.07] py-8 px-5 sm:px-8 lg:px-12">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9CA3AF]">
          <div className="inline-flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="text-white/25" aria-hidden="true">·</span>
            <span>Modern Free Streaming</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            {onOpenDonate && (
              <button
                type="button"
                onClick={onOpenDonate}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.05] border border-[#FFD100]/30 text-[#FFD100] font-semibold cursor-pointer hover:border-[#FFD100]/60 transition-colors"
              >
                <Coffee className="w-3.5 h-3.5 shrink-0" />
                <span>Support LIDLFLIX</span>
              </button>
            )}
            <button
              type="button"
              onClick={onStartWatching}
              className="text-[#FFD100] hover:underline font-semibold cursor-pointer"
            >
              Start Watching
            </button>
            <button type="button" onClick={onSurpriseMe} className="hover:text-white cursor-pointer">
              Surprise Me
            </button>
            <button type="button" onClick={onBrowseMovies} className="hover:text-white cursor-pointer">
              Movies
            </button>
            <button type="button" onClick={onBrowseTv} className="hover:text-white cursor-pointer">
              TV Shows
            </button>
            <button type="button" onClick={onOpenMyList} className="hover:text-white cursor-pointer">
              My List
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
