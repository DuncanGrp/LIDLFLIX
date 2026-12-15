import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Coffee,
  Film,
  Home,
  LogIn,
  Mail,
  Play,
  Search,
  Send,
  Shuffle,
  Tv,
  User,
  Users,
  Zap,
} from 'lucide-react';

import { VerifiedBadge } from '../components/VerifiedBadge';
import { Snowflakes } from '../components/Snowflakes';
import { useAccount } from '../context/AccountContext';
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
  const [activeNav, setActiveNav] = useState<LandingNavSection>('home');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Contact form state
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
      ? 'inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#FFF000] text-[#07090F] text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-[0.98]'
      : 'inline-flex items-center gap-1.5 px-2 py-1.5 text-sm font-medium text-[#E2E8F0] hover:text-[#FFF000] whitespace-nowrap shrink-0 cursor-pointer transition-colors';

  return (
    <div className="min-h-screen bg-[#050811] text-[#F8FAFC] flex flex-col relative">
      <Snowflakes />
      {/* Christmas Holiday Greeting Banner */}
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-4 w-full">
        <div className="bg-gradient-to-r from-[#0050AA] via-[#0F1420] to-[#E60A14]/40 border border-[#FFF000]/40 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2.5">
            <span className="text-xl" role="img" aria-label="Christmas tree">🎄</span>
            <div>
              <p className="font-display text-sm font-bold text-white">
                Merry Christmas &amp; Happy Holidays from LIDLFLIX!
              </p>
              <p className="text-xs text-[#CBD5E1]">
                Enjoy festive holiday movies, cozy winter specials, and watch together with loved ones.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-[#FFF000] text-[#07090F] text-xs font-bold font-mono">
            SEASON'S GREETINGS
          </span>
        </div>
      </div>
      {/* Top Bar matching the Welcome Screen */}
      <header className="sticky top-0 z-40 bg-[#050811]/92 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 h-16 sm:h-20 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: LIDLFLIX Logo */}
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#0050AA] border-2 border-[#FFF000] font-display text-xl sm:text-2xl font-extrabold tracking-tight leading-none whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFF000] relative mt-3"
            aria-label="LIDLFLIX Home"
          >
            <span
              className="absolute -top-5 -left-3.5 text-xl sm:text-2xl select-none pointer-events-none z-20 transform -rotate-12"
              aria-hidden="true"
            >
              🎅
            </span>
            <span className="text-[#FFF000]">LIDL</span>
            <span className="text-white ml-0.5">FLIX</span>
            <span className="ml-1.5 inline-block w-2.5 h-2.5 rounded-full bg-[#E60A14]" aria-hidden="true" />
          </button>

          {/* Zone 2: Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-8" aria-label="Welcome navigation">
            <button
              type="button"
              onClick={() => scrollToSection('home')}
              className={navLinkClass('home')}
            >
              {activeNav === 'home' && <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about', 'about-lidlflix')}
              className={navLinkClass('about')}
            >
              <span>About</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('why', 'why-lidlflix')}
              className={navLinkClass('why')}
            >
              <span>Why LIDLFLIX?</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contact', 'contact-lidlflix')}
              className={navLinkClass('contact')}
            >
              <span>Contact</span>
            </button>
          </nav>

          {/* Zone 3: Account & Start Watching Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={openAccountModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0F1420] border border-white/25 hover:border-[#FFF000] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0F1420] border border-white/25 hover:border-[#FFF000] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-[#FFF000] shrink-0" aria-hidden="true" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={onStartWatching}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full border border-white/80 hover:border-[#FFF000] hover:bg-[#FFF000] hover:text-[#07090F] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFF000]"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
              <span>Start Watching</span>
            </button>
          </div>
        </div>

        {/* Compact Mobile Navigation Row */}
        <div className="md:hidden border-t border-white/10 px-5 py-2 flex items-center justify-between gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => scrollToSection('home')}
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              activeNav === 'home' ? 'bg-[#FFF000] text-[#07090F]' : 'text-[#CBD5E1]'
            }`}
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('about', 'about-lidlflix')}
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              activeNav === 'about' ? 'bg-[#FFF000] text-[#07090F]' : 'text-[#CBD5E1]'
            }`}
          >
            About
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('why', 'why-lidlflix')}
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              activeNav === 'why' ? 'bg-[#FFF000] text-[#07090F]' : 'text-[#CBD5E1]'
            }`}
          >
            Why LIDLFLIX?
          </button>
          <button
            type="button"
            onClick={() => scrollToSection('contact', 'contact-lidlflix')}
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              activeNav === 'contact' ? 'bg-[#FFF000] text-[#07090F]' : 'text-[#CBD5E1]'
            }`}
          >
            Contact
          </button>
        </div>
      </header>

      {/* Main First-Impression Hero + Feature Strip + Wave Banner */}
      <section className="relative bg-[#050811] overflow-hidden">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pt-10 pb-8 lg:pt-14 lg:pb-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero Copy & Primary CTA */}
          <div className="lg:col-span-6 relative z-10 space-y-6">
            <p className="font-mono text-xs sm:text-sm tracking-[0.22em] font-semibold text-[#E2E8F0] uppercase">
              STREAM <span aria-hidden="true">·</span> ENJOY <span aria-hidden="true">·</span>{' '}
              <span className="text-[#FFF000]">FOR FREE</span>
            </p>

            <h1 className="font-display font-extrabold tracking-tight leading-[0.98] [text-wrap:balance] text-[clamp(2.75rem,5.2vw,4.5rem)]">
              <span className="block text-white">Welcome to</span>
              <span className="inline-flex items-center mt-1">
                <span className="text-[#FFF000]">LIDL</span>
                <span className="text-white">FLIX</span>
                <span
                  className="ml-2.5 inline-block w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-[#E60A14]"
                  aria-hidden="true"
                />
              </span>
            </h1>

            <p className="text-base sm:text-xl text-[#CBD5E1] leading-relaxed max-w-xl">
              Your ultimate streaming destination. Movies, TV shows and more – all in one place,
              completely <span className="text-[#FFF000] font-semibold">free</span>, with{' '}
              <span className="text-[#FFF000] font-semibold whitespace-nowrap">no ads.</span>
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onStartWatching}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-[#FFF000] hover:brightness-95 text-[#07090F] font-display font-bold text-base sm:text-lg whitespace-nowrap shrink-0 shadow-xl shadow-[#FFF000]/15 cursor-pointer transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFF000]"
              >
                <Play className="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
                <span>Start Watching</span>
                <ChevronRight className="w-5 h-5 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onJoinParty}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-[#0F1420] border border-white/25 hover:border-[#FFF000] text-white font-display font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Users className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
                <span>Join Party</span>
              </button>

              <button
                type="button"
                onClick={onSurpriseMe}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-[#0F1420] border border-white/25 hover:border-[#0050AA] text-white font-display font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Shuffle className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
                <span>Surprise Me</span>
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={openAccountModal}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-[#0F1420] border border-[#0050AA] hover:border-[#FFF000] text-white font-display font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <User className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
                  <span className="max-w-[160px] truncate">{user.displayName}</span>
                  {user.verified && <VerifiedBadge size="sm" />}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-[#0F1420] border border-white/25 hover:border-[#FFF000] text-white font-display font-semibold text-sm sm:text-base whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <User className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
                  <span>Create Account</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Living Room TV & Popcorn Showcase cropped cleanly from attached visual */}
          <div className="lg:col-span-6 relative">
            <div className="relative w-full aspect-[16/10] rounded-2xl overflow-hidden bg-[#080D1A]">
              {!heroImgFailed ? (
                <img
                  src="./assets/aistudio/LIDLFLIX__Entertainment_for_Everyone_a8e1c530.png"
                  alt="Cozy living room TV screen displaying LIDLFLIX alongside remote control and LIDLFLIX popcorn bucket"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-[172%] max-w-none aspect-video object-cover -translate-x-[41.5%] -translate-y-[10.5%] select-none pointer-events-none"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#0050AA]/40 via-[#080D1A] to-[#FFF000]/15 flex items-center justify-center p-8">
                  <div className="px-6 py-4 rounded-xl bg-[#0050AA] border-2 border-[#FFF000] font-display text-3xl font-extrabold">
                    <span className="text-[#FFF000]">LIDL</span>
                    <span className="text-white">FLIX</span>
                  </div>
                </div>
              )}

              {/* Smooth Dark Edge Blends matching #050811 Canvas */}
              <div
                className="absolute inset-0 pointer-events-none bg-gradient-to-r from-[#050811] via-[#050811]/30 via-25% to-transparent"
                aria-hidden="true"
              />
              <div
                className="absolute inset-0 pointer-events-none bg-gradient-to-b from-[#050811] via-transparent via-18% to-[#050811]"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* 4-Column Feature Row matching Screenshot */}
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 pb-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/15 border-t border-white/10 pt-8">
            {/* 100% FREE */}
            <div className="flex items-center gap-4 py-4 sm:py-2 sm:pr-6">
              <div className="w-12 h-12 rounded-full border-2 border-white flex items-center justify-center font-display font-bold text-lg text-white shrink-0 tabular-nums">
                £0
              </div>
              <div>
                <p className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white uppercase">
                  100% FREE
                </p>
                <p className="text-xs sm:text-sm text-[#94A3B8]">No payments. Ever.</p>
              </div>
            </div>

            {/* NO ADS */}
            <div className="flex items-center gap-4 py-4 sm:py-2 sm:px-6">
              <div className="relative w-12 h-12 rounded-full border-2 border-[#E60A14] flex items-center justify-center font-display font-extrabold text-sm text-white shrink-0">
                <span>AD</span>
                <span
                  className="absolute w-11 h-0.5 bg-[#E60A14] -rotate-45"
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white uppercase">
                  NO ADS
                </p>
                <p className="text-xs sm:text-sm text-[#94A3B8]">Enjoy uninterrupted.</p>
              </div>
            </div>

            {/* NO SUBSCRIPTION */}
            <div className="flex items-center gap-4 py-4 sm:py-2 sm:px-6">
              <div className="relative w-12 h-12 rounded-lg border-2 border-white flex flex-col items-center justify-center shrink-0">
                <span className="w-full h-2.5 border-b-2 border-white block" aria-hidden="true" />
                <span className="flex-1 block" aria-hidden="true" />
                <span
                  className="absolute w-12 h-0.5 bg-[#E60A14] -rotate-45"
                  aria-hidden="true"
                />
              </div>
              <div>
                <p className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white uppercase">
                  NO SUBSCRIPTION
                </p>
                <p className="text-xs sm:text-sm text-[#94A3B8]">Just press play.</p>
              </div>
            </div>

            {/* INSTANT ACCESS */}
            <div className="flex items-center gap-4 py-4 sm:py-2 sm:pl-6">
              <div className="w-12 h-12 flex items-center justify-center shrink-0">
                <Zap className="w-10 h-10 text-[#FFF000] fill-[#FFF000]" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white uppercase">
                  INSTANT ACCESS
                </p>
                <p className="text-xs sm:text-sm text-[#94A3B8]">Start watching now.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Signature Lidl Yellow + Blue Bottom Wave Banner */}
        <div className="relative w-full overflow-hidden">
          <svg
            viewBox="0 0 1440 110"
            preserveAspectRatio="none"
            className="w-full h-16 sm:h-24 block"
            aria-hidden="true"
          >
            <path
              d="M0,44 C360,-4 1080,68 1440,12 L1440,110 L0,110 Z"
              fill="#FFF000"
            />
            <path
              d="M0,58 C380,14 1060,82 1440,30 L1440,110 L0,110 Z"
              fill="#0050AA"
            />
          </svg>
          <div className="bg-[#0050AA] pb-5 pt-1 px-5 flex items-center justify-center gap-4 sm:gap-6">
            <span className="hidden sm:block h-px w-16 bg-[#FFF000]" aria-hidden="true" />
            <p className="font-display text-xs sm:text-sm font-bold tracking-[0.28em] text-white text-center uppercase">
              LIDLFLIX – ENTERTAINMENT FOR EVERYONE
            </p>
            <span className="hidden sm:block h-px w-16 bg-[#FFF000]" aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* About Section */}
      <section
        id="about-lidlflix"
        className="scroll-mt-24 max-w-[1440px] mx-auto w-full px-5 sm:px-8 lg:px-12 py-16 lg:py-20 border-b border-white/10"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#FFF000]">
              About LIDLFLIX
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight [text-wrap:balance]">
              Built for instant movie nights without paywalls or clutter.
            </h2>
          </div>

          <div className="lg:col-span-7 space-y-6 text-[#CBD5E1] text-base leading-relaxed">
            <p>
              LIDLFLIX brings trending feature films, critically acclaimed cinema, and full
              multi-season television series together in one clean streaming interface. Browse
              genres, inspect cast and trailers, and launch playback immediately in your browser.
            </p>
            <p>
              Every session saves your My List and Continue Watching progress directly on your
              device—no accounts, credit cards, or subscription gates required.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onBrowseMovies}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0050AA] hover:bg-[#0060CC] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                <Film className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Explore Movies</span>
              </button>
              <button
                type="button"
                onClick={onBrowseTv}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#FFF000] text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                <Tv className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Explore TV Shows</span>
              </button>
              <button
                type="button"
                onClick={onOpenSearch}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#0050AA] text-[#CBD5E1] hover:text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Search Catalog</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Why LIDLFLIX Section (Asymmetric Bento Grid) */}
      <section
        id="why-lidlflix"
        className="scroll-mt-24 max-w-[1440px] mx-auto w-full px-5 sm:px-8 lg:px-12 py-16 lg:py-20 border-b border-white/10 space-y-10"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#FFF000]">
              Why LIDLFLIX?
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight [text-wrap:balance]">
              Everything you need to find and watch titles in seconds.
            </h2>
          </div>

          <button
            type="button"
            onClick={onStartWatching}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
            <span>Open Streaming Hub</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 bg-[#0F1420] border border-white/10 rounded-2xl p-7 space-y-3">
            <p className="text-xs font-mono text-[#FFF000]">01. Seamless Series &amp; Episode Controls</p>
            <h3 className="font-display text-xl font-bold text-white">
              Automatic Next Episode &amp; Season Switching
            </h3>
            <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-2xl">
              Jump between seasons and episodes directly beside the 16:9 player, track playback
              progress automatically, and pick up right where you left off from Continue Watching.
            </p>
          </div>

          <div className="bg-[#0F1420] border border-white/10 rounded-2xl p-7 space-y-3">
            <p className="text-xs font-mono text-[#FFF000]">02. Personal Watchlist</p>
            <h3 className="font-display text-xl font-bold text-white">
              Save Favorites Locally
            </h3>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              Bookmark any movie or series to your My List on this device without creating an
              account.
            </p>
            <button
              type="button"
              onClick={onOpenMyList}
              className="text-xs font-semibold text-[#FFF000] hover:underline cursor-pointer pt-1 inline-flex items-center gap-1"
            >
              <span>View My List</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="bg-[#0F1420] border border-white/10 rounded-2xl p-7 space-y-3">
            <p className="text-xs font-mono text-[#FFF000]">03. Fast Discovery</p>
            <h3 className="font-display text-xl font-bold text-white">
              Search Movies, Shows &amp; Cast
            </h3>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              Filter by genre, browse trending and top-rated carousels, or look up actors and
              directors.
            </p>
          </div>

          <div className="md:col-span-2 bg-[#0F1420] border border-white/10 rounded-2xl p-7 space-y-3">
            <p className="text-xs font-mono text-[#FFF000]">04. Built for Any Screen</p>
            <h3 className="font-display text-xl font-bold text-white">
              Desktop, Tablet &amp; Mobile Ready
            </h3>
            <p className="text-sm text-[#CBD5E1] leading-relaxed max-w-2xl">
              Responsive layouts, keyboard-friendly navigation, fullscreen playback support, and
              clear trailers and cast information on every title details page.
            </p>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section
        id="contact-lidlflix"
        className="scroll-mt-24 max-w-[1440px] mx-auto w-full px-5 sm:px-8 lg:px-12 py-16 lg:py-20"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#FFF000]">Contact</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight [text-wrap:balance]">
              Request a title or send feedback.
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Spotted a broken stream or want to suggest a feature? Send us a quick message below or
              jump straight back into watching.
            </p>
            <div className="flex items-center gap-2 text-sm text-[#CBD5E1] pt-2">
              <Mail className="w-4 h-4 text-[#FFF000] shrink-0" aria-hidden="true" />
              <span>support@lidlflix.co.uk</span>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#0F1420] border border-white/10 rounded-2xl p-6 sm:p-8">
            {submittedEmail ? (
              <div className="space-y-4 py-4">
                <div className="inline-flex items-center gap-2 text-[#FFF000] font-display text-lg font-bold">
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
                    className="px-5 py-2.5 rounded-lg bg-[#FFF000] text-[#07090F] text-sm font-bold cursor-pointer"
                  >
                    Start Watching
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubmittedEmail(null)}
                    className="px-5 py-2.5 rounded-lg bg-[#07090F] border border-white/15 text-white text-sm font-semibold cursor-pointer hover:border-white/30"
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
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-[#CBD5E1]">Email</span>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B]"
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[#CBD5E1]">Topic</span>
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value as FeedbackTopic)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white"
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/15 focus:border-[#0050AA] focus:outline-none text-sm text-white placeholder:text-[#64748B] resize-y"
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
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] font-bold text-sm cursor-pointer transition-transform active:scale-[0.98] disabled:opacity-60"
                >
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{submittingForm ? 'Sending...' : 'Send Message'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="mt-auto border-t border-white/10 py-8 px-5 sm:px-8 lg:px-12">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <p>
            <span className="font-display font-bold text-[#FFF000]">LIDL</span>
            <span className="font-display font-bold text-white">FLIX</span> — Entertainment for Everyone.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            {onOpenDonate && (
              <button
                type="button"
                onClick={onOpenDonate}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF000]/10 hover:bg-[#FFF000]/20 border border-[#FFF000]/30 text-[#FFF000] font-semibold transition-colors cursor-pointer"
              >
                <Coffee className="w-3.5 h-3.5 shrink-0" />
                <span>Feel free to donate</span>
              </button>
            )}
            <button
              type="button"
              onClick={onStartWatching}
              className="text-[#FFF000] hover:underline font-semibold cursor-pointer"
            >
              Start Watching
            </button>
            <button
              type="button"
              onClick={onSurpriseMe}
              className="hover:text-white cursor-pointer"
            >
              Surprise Me
            </button>
            <button
              type="button"
              onClick={onBrowseMovies}
              className="hover:text-white cursor-pointer"
            >
              Movies
            </button>
            <button
              type="button"
              onClick={onBrowseTv}
              className="hover:text-white cursor-pointer"
            >
              TV Shows
            </button>
            <button
              type="button"
              onClick={onOpenMyList}
              className="hover:text-white cursor-pointer"
            >
              My List
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
