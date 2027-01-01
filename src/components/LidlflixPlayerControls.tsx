import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AudioLines,
  Captions,
  Check,
  ChevronLeft,
  ChevronRight,
  ListVideo,
  Lock,
  LockOpen,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  SlidersHorizontal,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

export interface PlayerTrackOption {
  id: string;
  label: string;
}

export interface PlayerSeasonOption {
  seasonNumber: number;
  name?: string;
  episodeCount: number;
}

export interface PlayerEpisodeOption {
  id: number;
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  stillUrl?: string;
  runtime?: number;
  overview?: string;
}

export interface PlayerUpNextInfo {
  seasonNumber?: number;
  episodeNumber?: number;
  title: string;
  stillUrl?: string;
  runtime?: number;
  countdownSeconds: number | null;
  totalCountdownSeconds?: number;
  /** Secondary caption shown when this is not an episode (e.g. "Marvel Marathon · Film 2 of 3"). */
  subtitle?: string;
}

export function formatPlayerClock(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface LidlflixPlayerControlsProps {
  title: string;
  subtitle?: string;
  isPlaying: boolean;
  isSeeking?: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  isFullscreen: boolean;
  controlsLocked?: boolean;
  hideCenterPlay?: boolean;
  /** Keep controls hidden right after a pre-roll finishes so the bumper flows seamlessly into the movie/show. */
  startQuiet?: boolean;
  onTogglePlayPause: () => void;
  onSeekTo: (seconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  // Subtitles & Audio controls
  subtitleOptions?: PlayerTrackOption[];
  selectedSubtitleId?: string;
  onSelectSubtitle?: (id: string) => void;
  onUploadSubtitleFile?: (file: File) => void;
  audioOptions?: PlayerTrackOption[];
  selectedAudioId?: string;
  onSelectAudio?: (id: string) => void;
  audioEmptyNote?: string;
  playbackRate?: number;
  onChangePlaybackRate?: (rate: number) => void;
  streamMenuUnlocked?: boolean;
  onToggleStreamMenu?: () => void;
  // Optional Skip Intro / Recap controls
  activeSkipSegment?: {
    type: 'recap' | 'intro' | 'outro';
    label: string;
    startSeconds: number;
    endSeconds: number;
    isApproximate?: boolean;
  } | null;
  introMarker?: { startSeconds: number; endSeconds: number } | null;
  onSkipSegment?: () => void;
  onDismissSkipSegment?: () => void;
  autoSkipIntro?: boolean;
  onToggleAutoSkipIntro?: (next: boolean) => void;
  // Optional TV episode & binge-watching controls
  showEpisodeControls?: boolean;
  autoNext?: boolean;
  onToggleAutoNext?: (next: boolean) => void;
  hasPrevEpisode?: boolean;
  hasNextEpisode?: boolean;
  onPrevEpisode?: () => void;
  onNextEpisode?: () => void;
  // In-player Episode Drawer
  seasons?: PlayerSeasonOption[];
  selectedDrawerSeason?: number;
  onSelectDrawerSeason?: (seasonNumber: number) => void;
  drawerEpisodes?: PlayerEpisodeOption[];
  drawerEpisodesLoading?: boolean;
  currentSeason?: number;
  currentEpisode?: number;
  onSelectEpisode?: (seasonNumber: number, episodeNumber: number) => void;
  // Up Next countdown overlay
  upNextEpisode?: PlayerUpNextInfo | null;
  onPlayUpNext?: () => void;
  onDismissUpNext?: () => void;
  // External keyboard shortcut trigger to toggle an in-player menu
  menuToggleRequest?: { menu: 'subtitles' | 'audio' | 'episodes'; nonce: number } | null;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export function LidlflixPlayerControls({
  title,
  subtitle,
  isPlaying,
  isSeeking = false,
  currentTime,
  duration,
  volume,
  muted,
  isFullscreen,
  controlsLocked = false,
  hideCenterPlay = false,
  startQuiet = false,
  onTogglePlayPause,
  onSeekTo,
  onVolumeChange,
  onToggleMute,
  onToggleFullscreen,
  subtitleOptions,
  selectedSubtitleId = 'off',
  onSelectSubtitle,
  onUploadSubtitleFile,
  audioOptions,
  selectedAudioId = 'default',
  onSelectAudio,
  audioEmptyNote,
  playbackRate = 1,
  onChangePlaybackRate,
  streamMenuUnlocked = false,
  onToggleStreamMenu,
  activeSkipSegment = null,
  introMarker = null,
  onSkipSegment,
  onDismissSkipSegment,
  autoSkipIntro = false,
  onToggleAutoSkipIntro,
  showEpisodeControls = false,
  autoNext = true,
  onToggleAutoNext,
  hasPrevEpisode = false,
  hasNextEpisode = false,
  onPrevEpisode,
  onNextEpisode,
  seasons,
  selectedDrawerSeason,
  onSelectDrawerSeason,
  drawerEpisodes,
  drawerEpisodesLoading = false,
  currentSeason,
  currentEpisode,
  onSelectEpisode,
  upNextEpisode = null,
  onPlayUpNext,
  onDismissUpNext,
  menuToggleRequest = null,
}: LidlflixPlayerControlsProps) {
  const [controlsVisible, setControlsVisible] = useState(!startQuiet);
  const [quietGraceActive, setQuietGraceActive] = useState(startQuiet);
  const [isHoveringBar, setIsHoveringBar] = useState(false);
  const [activeMenu, setActiveMenu] = useState<'subtitles' | 'audio' | 'episodes' | null>(null);
  const [touchScreenLocked, setTouchScreenLocked] = useState(false);
  const [unlockHintVisible, setUnlockHintVisible] = useState(false);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [skipFeedback, setSkipFeedback] = useState<{
    side: 'left' | 'right';
    seconds: number;
    seq: number;
  } | null>(null);

  const hideTimerRef = useRef<number | null>(null);
  const quietGraceTimerRef = useRef<number | null>(null);
  const unlockHintTimerRef = useRef<number | null>(null);
  const skipFeedbackTimerRef = useRef<number | null>(null);
  const singleTapTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; zone: 'left' | 'center' | 'right' }>({
    time: 0,
    zone: 'center',
  });
  const lastPointerTypeRef = useRef<string>('mouse');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);

  const shouldAutoHide = isPlaying && !isHoveringBar && !activeMenu && scrubTime === null;

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const revealControls = useCallback(() => {
    setQuietGraceActive(false);
    setControlsVisible(true);
    clearHideTimer();
    if (shouldAutoHide) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3000);
    }
  }, [clearHideTimer, shouldAutoHide]);

  // Brief quiet grace window when taking over directly from a pre-roll so HUD never slams over opening frames
  useEffect(() => {
    if (!startQuiet) {
      setQuietGraceActive(false);
      return;
    }
    setQuietGraceActive(true);
    setControlsVisible(false);
    if (quietGraceTimerRef.current !== null) {
      window.clearTimeout(quietGraceTimerRef.current);
    }
    quietGraceTimerRef.current = window.setTimeout(() => {
      setQuietGraceActive(false);
      quietGraceTimerRef.current = null;
    }, 2000);
    return () => {
      if (quietGraceTimerRef.current !== null) {
        window.clearTimeout(quietGraceTimerRef.current);
        quietGraceTimerRef.current = null;
      }
    };
  }, [startQuiet]);

  // Once playback confirms active during the quiet window, keep controls cleanly hidden until user moves/taps
  useEffect(() => {
    if (isPlaying && quietGraceActive) {
      setQuietGraceActive(false);
      if (quietGraceTimerRef.current !== null) {
        window.clearTimeout(quietGraceTimerRef.current);
        quietGraceTimerRef.current = null;
      }
    }
  }, [isPlaying, quietGraceActive]);

  useEffect(() => {
    if (!shouldAutoHide) {
      clearHideTimer();
      if (!quietGraceActive) {
        setControlsVisible(true);
      }
      return;
    }
    if (!controlsVisible) return;
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3000);
    return clearHideTimer;
  }, [clearHideTimer, controlsVisible, quietGraceActive, shouldAutoHide]);

  useEffect(() => {
    return () => {
      clearHideTimer();
      if (quietGraceTimerRef.current !== null) window.clearTimeout(quietGraceTimerRef.current);
      if (unlockHintTimerRef.current !== null) window.clearTimeout(unlockHintTimerRef.current);
      if (skipFeedbackTimerRef.current !== null) window.clearTimeout(skipFeedbackTimerRef.current);
      if (singleTapTimerRef.current !== null) window.clearTimeout(singleTapTimerRef.current);
    };
  }, [clearHideTimer]);

  useEffect(() => {
    if (!activeMenu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveMenu(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeMenu]);

  // Reset touch lock if stream menu is unlocked
  useEffect(() => {
    if (streamMenuUnlocked) {
      setTouchScreenLocked(false);
    }
  }, [streamMenuUnlocked]);

  const hasSubtitlesControl = Boolean(
    (subtitleOptions && subtitleOptions.length > 0 && onSelectSubtitle) || onUploadSubtitleFile
  );
  const hasAudioControl = Boolean(
    (audioOptions && audioOptions.length > 0 && onSelectAudio) ||
      onChangePlaybackRate ||
      audioEmptyNote ||
      onToggleStreamMenu
  );
  const hasEpisodeDrawer = Boolean(
    showEpisodeControls && seasons && seasons.length > 0 && onSelectEpisode
  );

  // Respond to keyboard shortcut menu toggles from WatchPage (e.g. E for Episodes, C for Subtitles)
  useEffect(() => {
    if (!menuToggleRequest) return;
    if (menuToggleRequest.menu === 'episodes' && !hasEpisodeDrawer) return;
    if (menuToggleRequest.menu === 'subtitles' && !hasSubtitlesControl) return;
    if (menuToggleRequest.menu === 'audio' && !hasAudioControl) return;
    setQuietGraceActive(false);
    setControlsVisible(true);
    setActiveMenu((prev) => (prev === menuToggleRequest.menu ? null : menuToggleRequest.menu));
  }, [hasAudioControl, hasEpisodeDrawer, hasSubtitlesControl, menuToggleRequest]);

  if (streamMenuUnlocked && onToggleStreamMenu) {
    return (
      <div className="absolute top-3 right-3 player-floating-exit-fs z-20 flex items-center gap-2">
        {isFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            className="px-3 py-1.5 rounded-xl glass-player-hud text-[#F8F7F3] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Exit Fullscreen"
          >
            <Minimize className="w-3.5 h-3.5 text-[#F8F7F3]" aria-hidden="true" />
            <span>Exit Fullscreen</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setActiveMenu(null);
            onToggleStreamMenu();
          }}
          className="px-3 py-1.5 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Done · LIDLFLIX Controls</span>
        </button>
      </div>
    );
  }

  const maxDuration = duration > 0 ? Math.floor(duration) : 0;
  const displayedTime = scrubTime !== null ? scrubTime : currentTime;
  const clampedTime = maxDuration > 0 ? Math.min(Math.floor(displayedTime), maxDuration) : 0;

  const subtitlesActive = selectedSubtitleId !== 'off';
  const showOverlay =
    !touchScreenLocked &&
    (!isPlaying || controlsVisible || isHoveringBar || activeMenu !== null || scrubTime !== null);

  const triggerSkipBy = (delta: number) => {
    if (controlsLocked || maxDuration <= 0) return;
    const side: 'left' | 'right' = delta < 0 ? 'left' : 'right';
    const nextSec = Math.max(0, Math.min(maxDuration, currentTime + delta));
    onSeekTo(nextSec);
    setSkipFeedback((prev) => ({
      side,
      seconds: prev && prev.side === side ? prev.seconds + Math.abs(delta) : Math.abs(delta),
      seq: (prev?.seq ?? 0) + 1,
    }));
    if (skipFeedbackTimerRef.current !== null) {
      window.clearTimeout(skipFeedbackTimerRef.current);
    }
    skipFeedbackTimerRef.current = window.setTimeout(() => {
      setSkipFeedback(null);
    }, 780);
  };

  const flashUnlockHint = () => {
    setUnlockHintVisible(true);
    if (unlockHintTimerRef.current !== null) {
      window.clearTimeout(unlockHintTimerRef.current);
    }
    unlockHintTimerRef.current = window.setTimeout(() => {
      setUnlockHintVisible(false);
    }, 2400);
  };

  const handleSurfacePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    lastPointerTypeRef.current = e.pointerType || 'mouse';
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Locked mobile screen mode: ignore accidental gestures, show subtle Unlock button
    if (touchScreenLocked) {
      flashUnlockHint();
      return;
    }

    // If any menu or episode drawer is open, close it cleanly on tap outside
    if (activeMenu) {
      setActiveMenu(null);
      revealControls();
      return;
    }

    const isTouch = lastPointerTypeRef.current !== 'mouse';

    // Desktop mouse: crisp click-to-play/pause (double-click handled by onDoubleClick)
    if (!isTouch) {
      revealControls();
      if (!controlsLocked) {
        onTogglePlayPause();
      }
      return;
    }

    // Touch / iPhone ergonomics:
    // - Double-tap left 35% -> rewind 10s (accumulates on rapid taps)
    // - Double-tap right 35% -> forward 10s (accumulates on rapid taps)
    // - Double-tap center 30% -> toggle fullscreen
    // - Single tap -> smoothly toggle controls overlay WITHOUT accidentally pausing!
    const rect = surfaceRef.current?.getBoundingClientRect();
    const relX = rect && rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
    const zone: 'left' | 'center' | 'right' =
      relX < 0.35 ? 'left' : relX > 0.65 ? 'right' : 'center';
    const now = Date.now();
    const isRapidContinuation =
      skipFeedback !== null &&
      ((zone === 'left' && skipFeedback.side === 'left') ||
        (zone === 'right' && skipFeedback.side === 'right')) &&
      now - lastTapRef.current.time < 550;
    const isDoubleTap =
      zone === lastTapRef.current.zone && now - lastTapRef.current.time < 300;

    lastTapRef.current = { time: now, zone };

    if (singleTapTimerRef.current !== null) {
      window.clearTimeout(singleTapTimerRef.current);
      singleTapTimerRef.current = null;
    }

    if ((isDoubleTap || isRapidContinuation) && zone !== 'center' && maxDuration > 0 && !controlsLocked) {
      triggerSkipBy(zone === 'left' ? -10 : 10);
      return;
    }

    if (isDoubleTap && zone === 'center') {
      revealControls();
      onToggleFullscreen();
      return;
    }

    // Wait briefly so a double-tap skip doesn't flash the HUD
    singleTapTimerRef.current = window.setTimeout(() => {
      singleTapTimerRef.current = null;
      if (isPlaying && controlsVisible) {
        clearHideTimer();
        setControlsVisible(false);
      } else {
        revealControls();
      }
    }, 220);
  };

  const handleSurfaceDoubleClick = () => {
    if (touchScreenLocked || activeMenu) return;
    if (lastPointerTypeRef.current !== 'mouse') return;
    revealControls();
    onToggleFullscreen();
  };

  const upNextProgressPct =
    upNextEpisode &&
    upNextEpisode.countdownSeconds !== null &&
    upNextEpisode.totalCountdownSeconds &&
    upNextEpisode.totalCountdownSeconds > 0
      ? Math.max(
          0,
          Math.min(
            100,
            ((upNextEpisode.totalCountdownSeconds - upNextEpisode.countdownSeconds) /
              upNextEpisode.totalCountdownSeconds) *
              100
          )
        )
      : 0;

  return (
    <div
      ref={surfaceRef}
      onPointerDown={handleSurfacePointerDown}
      onMouseMove={() => {
        if (lastPointerTypeRef.current === 'mouse' && !touchScreenLocked) {
          revealControls();
        }
      }}
      onMouseLeave={() => {
        setIsHoveringBar(false);
        if (lastPointerTypeRef.current === 'mouse' && isPlaying && !activeMenu && scrubTime === null) {
          setControlsVisible(false);
        }
      }}
      onClick={handleSurfaceClick}
      onDoubleClick={handleSurfaceDoubleClick}
      className={`absolute inset-0 z-10 flex flex-col justify-between select-none ${
        showOverlay || touchScreenLocked ? 'cursor-pointer' : 'cursor-none'
      }`}
    >
      {/* Screen-Lock Unlock Pill (iPhone / Mobile accidental-touch protection) */}
      <AnimatePresence>
        {touchScreenLocked && unlockHintVisible && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.94 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40"
          >
            <button
              type="button"
              onClick={() => {
                setTouchScreenLocked(false);
                setUnlockHintVisible(false);
                revealControls();
              }}
              className="px-4 py-2.5 rounded-full glass-elevated !border-[#F8F7F3]/75 text-[#F8F7F3] text-xs font-bold inline-flex items-center gap-2 shadow-2xl cursor-pointer active:scale-95"
            >
              <LockOpen className="w-4 h-4 text-[#F8F7F3]" aria-hidden="true" />
              <span>Tap to Unlock Controls</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Double-Tap Side Skip Ripple Feedback (-10s / +10s) */}
      <AnimatePresence>
        {skipFeedback && (
          <motion.div
            key={`${skipFeedback.side}-${skipFeedback.seq}`}
            initial={{ opacity: 0, scale: 0.86 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.06 }}
            transition={{ duration: 0.2 }}
            className={`pointer-events-none absolute inset-y-0 z-20 flex items-center justify-center w-[38%] ${
              skipFeedback.side === 'left'
                ? 'left-0 rounded-r-full bg-[#F8F7F3]/[0.1] backdrop-blur-[2px]'
                : 'right-0 rounded-l-full bg-[#F8F7F3]/[0.1] backdrop-blur-[2px]'
            }`}
          >
            <div className="px-4 py-2.5 rounded-2xl glass-elevated !border-[#F8F7F3]/65 flex flex-col items-center gap-1 shadow-2xl">
              {skipFeedback.side === 'left' ? (
                <RotateCcw className="w-6 h-6 text-[#F8F7F3]" aria-hidden="true" />
              ) : (
                <RotateCw className="w-6 h-6 text-[#F8F7F3]" aria-hidden="true" />
              )}
              <span className="text-xs sm:text-sm font-mono font-bold text-[#F8F7F3] tabular-nums">
                {skipFeedback.side === 'left' ? `-${skipFeedback.seconds}s` : `+${skipFeedback.seconds}s`}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top gradient + LIDLFLIX branding & title */}
      <div
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className={`player-hud-top bg-gradient-to-b from-black/85 via-black/40 to-transparent px-4 sm:px-5 pt-3.5 pb-8 flex items-center justify-between gap-3 transition-opacity duration-200 ${
          showOverlay ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="inline-flex flex-col items-start shrink-0">
            <span className="px-2 py-0.5 rounded-lg glass-cobalt !border-[#F8F7F3]/65 text-[10px] font-display font-extrabold tracking-[0.14em] text-[#FFC857]">
              LIDLFLIX
            </span>
            <span className="grant-brand-subtext">
              Made custom for Grant
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-display font-bold text-[#F8F7F3] truncate">
              {title}
            </p>
            {subtitle && (
              <p className="text-[11px] font-mono text-[#CDD2E1] truncate">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {controlsLocked && (
            <span className="px-2.5 py-1 rounded-xl glass-control text-[11px] font-semibold text-[#F8F7F3] shrink-0">
              Host controls playback
            </span>
          )}

          {/* Touch Screen Lock Toggle (prevents accidental iPhone touches while watching) */}
          <button
            type="button"
            onClick={() => {
              setActiveMenu(null);
              setTouchScreenLocked(true);
              flashUnlockHint();
            }}
            className="sm:hidden w-11 h-11 rounded-xl glass-control text-[#F8F7F3] flex items-center justify-center cursor-pointer active:scale-95"
            title="Lock touch controls"
            aria-label="Lock touch controls"
          >
            <Lock className="w-4 h-4 text-[#CDD2E1]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="sm:hidden w-11 h-11 rounded-xl glass-control text-[#F8F7F3] flex items-center justify-center cursor-pointer active:scale-95"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4 text-[#F8F7F3]" />}
          </button>
        </div>
      </div>

      {/* Center Transport Controls: Always visible on mobile when HUD is open; visible on desktop when paused */}
      {!hideCenterPlay && !quietGraceActive && !activeMenu && (showOverlay || !isPlaying) && (
        <div
          className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-200 ${
            !isPlaying ? 'opacity-100' : showOverlay ? 'opacity-100 sm:opacity-0' : 'opacity-0'
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            className={`flex items-center gap-5 sm:gap-7 ${
              !isPlaying ? 'pointer-events-auto' : showOverlay ? 'pointer-events-auto sm:pointer-events-none' : 'pointer-events-none'
            }`}
          >
            {maxDuration > 0 && (
              <button
                type="button"
                disabled={controlsLocked}
                onClick={() => {
                  revealControls();
                  triggerSkipBy(-10);
                }}
                aria-label="Rewind 10 seconds"
                className="sm:hidden w-12 h-12 rounded-full glass-player-hud text-[#F8F7F3] flex flex-col items-center justify-center active:scale-90 transition-transform cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-5 h-5" aria-hidden="true" />
                <span className="text-[9px] font-mono font-bold leading-none mt-0.5">10</span>
              </button>
            )}

            <button
              type="button"
              disabled={controlsLocked}
              onClick={() => {
                revealControls();
                if (!controlsLocked) onTogglePlayPause();
              }}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-full glass-gold active:scale-95 flex items-center justify-center shadow-[0_0_44px_rgba(242,184,102,0.45)] transition-transform cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPlaying ? (
                <Pause className="w-7 h-7 sm:w-9 sm:h-9 fill-current" />
              ) : (
                <Play className="w-7 h-7 sm:w-9 sm:h-9 fill-current ml-1" />
              )}
            </button>

            {maxDuration > 0 && (
              <button
                type="button"
                disabled={controlsLocked}
                onClick={() => {
                  revealControls();
                  triggerSkipBy(10);
                }}
                aria-label="Forward 10 seconds"
                className="sm:hidden w-12 h-12 rounded-full glass-player-hud text-[#F8F7F3] flex flex-col items-center justify-center active:scale-90 transition-transform cursor-pointer disabled:opacity-40"
              >
                <RotateCw className="w-5 h-5" aria-hidden="true" />
                <span className="text-[9px] font-mono font-bold leading-none mt-0.5">10</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Floating Skip Intro / Recap Action (stays clickable even while playback bar fades) */}
      {activeSkipSegment &&
        onSkipSegment &&
        !controlsLocked &&
        !hideCenterPlay &&
        !upNextEpisode &&
        activeMenu !== 'episodes' && (
          <div
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            className="absolute right-4 sm:right-6 bottom-24 sm:bottom-28 z-20 inline-flex items-center rounded-2xl overflow-hidden glass-elevated !border-[#F8F7F3]/80"
          >
            <button
              type="button"
              onClick={onSkipSegment}
              className="px-4 py-2.5 text-xs sm:text-sm font-display font-bold text-[#F8F7F3] hover:bg-[#FF3B4E] hover:text-[#07080F] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
              title={
                activeSkipSegment.isApproximate
                  ? 'Jump forward 85 seconds past opening credits'
                  : `Jump to ${formatPlayerClock(activeSkipSegment.endSeconds)}`
              }
            >
              <SkipForward className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{activeSkipSegment.label}</span>
            </button>
            {onDismissSkipSegment && (
              <button
                type="button"
                onClick={onDismissSkipSegment}
                className="px-2.5 py-2.5 border-l border-[#F8F7F3]/15 text-[#A9B0C4] hover:text-[#F8F7F3] hover:bg-[#F8F7F3]/10 cursor-pointer transition-colors"
                aria-label={`Dismiss ${activeSkipSegment.label}`}
                title="Hide skip button"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

      {/* Netflix-Style "Up Next" Binge-Watching Countdown Card */}
      <AnimatePresence>
        {upNextEpisode &&
          onPlayUpNext &&
          !controlsLocked &&
          !hideCenterPlay &&
          activeMenu !== 'episodes' && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 14, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
              className="absolute right-3 sm:right-6 bottom-24 sm:bottom-28 z-20 w-[268px] sm:w-[320px] rounded-2xl glass-elevated !border-[#F8F7F3]/65 overflow-hidden shadow-2xl"
            >
              <div className="p-3 sm:p-3.5 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  {upNextEpisode.stillUrl && (
                    <div className="w-20 sm:w-24 aspect-video rounded-xl overflow-hidden bg-black/60 border border-[#F8F7F3]/10 shrink-0">
                      <img
                        src={upNextEpisode.stillUrl}
                        alt={upNextEpisode.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#F8F7F3]">
                        {upNextEpisode.countdownSeconds !== null
                          ? `Up Next in ${upNextEpisode.countdownSeconds}s`
                          : 'Up Next'}
                      </span>
                      {onDismissUpNext && (
                        <button
                          type="button"
                          onClick={onDismissUpNext}
                          className="p-1 -mr-1 rounded-lg text-[#A9B0C4] hover:text-[#F8F7F3] hover:bg-[#F8F7F3]/10 cursor-pointer"
                          aria-label="Cancel Up Next"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-[#A9B0C4] tabular-nums truncate">
                      {typeof upNextEpisode.seasonNumber === 'number' &&
                      typeof upNextEpisode.episodeNumber === 'number'
                        ? `S${String(upNextEpisode.seasonNumber).padStart(2, '0')}E${String(
                            upNextEpisode.episodeNumber
                          ).padStart(2, '0')}`
                        : upNextEpisode.subtitle || 'Next film'}
                      {upNextEpisode.runtime ? ` · ${upNextEpisode.runtime}m` : ''}
                    </p>
                    <p className="text-xs sm:text-sm font-display font-bold text-[#F8F7F3] truncate">
                      {upNextEpisode.title}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onPlayUpNext}
                    className="flex-1 min-h-[44px] sm:min-h-0 py-2 px-3 rounded-xl glass-gold text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    <span>Play Now</span>
                  </button>
                  {onDismissUpNext && (
                    <button
                      type="button"
                      onClick={onDismissUpNext}
                      className="min-h-[44px] sm:min-h-0 py-2 px-3 rounded-xl glass-control text-xs font-semibold text-[#CDD2E1] hover:text-[#F8F7F3] cursor-pointer active:scale-95"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

              {upNextEpisode.countdownSeconds !== null && (
                <div className="h-1 w-full bg-[#F8F7F3]/10">
                  <div
                    className="h-full bg-[#F8F7F3] transition-[width] duration-700 ease-linear"
                    style={{ width: `${upNextProgressPct}%` }}
                  />
                </div>
              )}
            </motion.div>
          )}
      </AnimatePresence>

      {/* In-Player Slide-Over Season & Episode Picker Drawer */}
      <AnimatePresence>
        {activeMenu === 'episodes' && hasEpisodeDrawer && seasons && onSelectEpisode && (
          <motion.div
            initial={{ x: '100%', opacity: 0.75 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.75 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            className="player-drawer-safe absolute inset-y-0 right-0 z-30 w-full sm:w-[360px] md:w-[400px] bg-[#111320]/96 backdrop-blur-2xl border-l border-[#F8F7F3]/15 flex flex-col shadow-2xl cursor-default"
          >
            <div className="px-4 py-3 border-b border-[#F8F7F3]/10 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <ListVideo className="w-4 h-4 text-[#F8F7F3] shrink-0" aria-hidden="true" />
                <span className="font-display text-sm font-bold text-[#F8F7F3] truncate">
                  Seasons &amp; Episodes
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveMenu(null)}
                className="w-8 h-8 rounded-xl glass-control text-[#CDD2E1] hover:text-[#F8F7F3] flex items-center justify-center cursor-pointer"
                aria-label="Close episodes drawer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Season Tabs */}
            <div className="px-4 py-2.5 border-b border-[#F8F7F3]/[0.08] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
              {seasons.map((s) => {
                const isSelected = (selectedDrawerSeason ?? currentSeason) === s.seasonNumber;
                return (
                  <button
                    key={s.seasonNumber}
                    type="button"
                    onClick={() => onSelectDrawerSeason?.(s.seasonNumber)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isSelected
                        ? 'glass-gold font-bold'
                        : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                    }`}
                  >
                    Season {s.seasonNumber}
                  </button>
                );
              })}
            </div>

            {/* Episodes Scroll List */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 overscroll-contain">
              {drawerEpisodesLoading ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-20 rounded-xl bg-[#F8F7F3]/[0.05] animate-pulse"
                    />
                  ))}
                </div>
              ) : drawerEpisodes && drawerEpisodes.length > 0 ? (
                drawerEpisodes.map((ep) => {
                  const isCurrent =
                    ep.seasonNumber === currentSeason && ep.episodeNumber === currentEpisode;
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      disabled={controlsLocked}
                      onClick={() => {
                        onSelectEpisode(ep.seasonNumber, ep.episodeNumber);
                        setActiveMenu(null);
                      }}
                      className={`w-full text-left p-2 rounded-xl flex items-center gap-3 transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                        isCurrent
                          ? 'glass-cobalt !border-[#F8F7F3]/80'
                          : 'bg-[#F8F7F3]/[0.04] hover:bg-[#F8F7F3]/[0.09] border border-[#F8F7F3]/[0.07]'
                      }`}
                    >
                      <div className="relative w-24 aspect-video rounded-lg overflow-hidden bg-black/50 shrink-0">
                        {ep.stillUrl ? (
                          <img
                            src={ep.stillUrl}
                            alt={ep.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] font-mono text-[#A9B0C4]">
                            E{String(ep.episodeNumber).padStart(2, '0')}
                          </div>
                        )}
                        {isCurrent && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#F8F7F3] text-[#07080F] text-[9px] font-extrabold uppercase tracking-wider">
                            Playing
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div
                          className={`flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums ${
                            isCurrent ? 'text-[#07080F]/80' : 'text-[#A9B0C4]'
                          }`}
                        >
                          <span className={isCurrent ? 'text-[#07080F] font-bold' : ''}>
                            S{String(ep.seasonNumber).padStart(2, '0')}E
                            {String(ep.episodeNumber).padStart(2, '0')}
                          </span>
                          {ep.runtime ? <span>{ep.runtime}m</span> : null}
                        </div>
                        <p
                          className={`text-xs sm:text-sm font-display font-semibold truncate ${
                            isCurrent ? 'text-[#07080F]' : 'text-[#F8F7F3]'
                          }`}
                        >
                          {ep.name}
                        </p>
                        {ep.overview && (
                          <p
                            className={`text-[11px] line-clamp-1 ${
                              isCurrent ? 'text-[#07080F]/80' : 'text-[#A9B0C4]'
                            }`}
                          >
                            {ep.overview}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })
              ) : (
                <p className="text-xs text-[#A9B0C4] text-center py-8">
                  No episodes found for this season.
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom LIDLFLIX Floating Liquid Glass HUD + Popovers */}
      <div
        onMouseEnter={() => setIsHoveringBar(true)}
        onMouseLeave={() => setIsHoveringBar(false)}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className={`player-hud-bottom relative px-3 sm:px-4 pb-3 pt-10 bg-gradient-to-t from-black/75 via-black/30 to-transparent transition-opacity duration-200 ${
          showOverlay && activeMenu !== 'episodes' ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="relative glass-player-hud rounded-2xl px-3.5 sm:px-5 py-3 space-y-2.5">
          {/* Subtitles Sheet / Popover */}
          {activeMenu === 'subtitles' && hasSubtitlesControl && (
            <div className="absolute inset-x-0 sm:inset-x-auto sm:right-0 bottom-full mb-2.5 sm:w-64 max-h-64 sm:max-h-72 overflow-y-auto rounded-2xl glass-elevated p-3 space-y-2 z-20 cursor-default overscroll-contain">
              <div className="flex items-center justify-between border-b border-[#F8F7F3]/10 pb-2">
                <span className="text-xs font-display font-bold text-[#F8F7F3] flex items-center gap-1.5">
                  <Captions className="w-3.5 h-3.5 text-[#F8F7F3]" />
                  Subtitles
                </span>
                <div className="flex items-center gap-2">
                  {onToggleStreamMenu && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMenu(null);
                        onToggleStreamMenu();
                      }}
                      className="text-[11px] font-semibold text-[#F8F7F3] hover:underline cursor-pointer"
                    >
                      Stream Menu
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveMenu(null)}
                    className="sm:hidden p-1 rounded-lg text-[#A9B0C4] hover:text-[#F8F7F3] cursor-pointer"
                    aria-label="Close subtitles menu"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {subtitleOptions && onSelectSubtitle && (
                <div className="space-y-1">
                  {subtitleOptions.map((opt) => {
                    const selected = selectedSubtitleId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onSelectSubtitle(opt.id);
                          setActiveMenu(null);
                        }}
                        className={`w-full px-3 py-2 sm:py-1.5 rounded-xl text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${
                          selected
                            ? 'glass-cobalt text-[#07080F] font-semibold'
                            : 'text-[#CDD2E1] hover:bg-[#F8F7F3]/10 hover:text-[#F8F7F3]'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-[#07080F] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {onUploadSubtitleFile && (
                <div className="pt-1 border-t border-[#F8F7F3]/10">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".vtt,.srt,text/vtt"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        onUploadSubtitleFile(file);
                        setActiveMenu(null);
                      }
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full px-2.5 py-2 rounded-xl glass-control hover:!border-[#F8F7F3]/80 text-xs font-semibold text-[#F8F7F3] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#F8F7F3]" />
                    <span>Load .VTT / .SRT File</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Audio & Speed Sheet / Popover */}
          {activeMenu === 'audio' && hasAudioControl && (
            <div className="absolute inset-x-0 sm:inset-x-auto sm:right-0 bottom-full mb-2.5 sm:w-72 max-h-72 sm:max-h-80 overflow-y-auto rounded-2xl glass-elevated p-3 space-y-3 z-20 cursor-default overscroll-contain">
              <div className="flex items-center justify-between border-b border-[#F8F7F3]/10 pb-2">
                <span className="text-xs font-display font-bold text-[#F8F7F3] flex items-center gap-1.5">
                  <AudioLines className="w-3.5 h-3.5 text-[#F8F7F3]" />
                  Audio &amp; Playback
                </span>
                <div className="flex items-center gap-2">
                  {onToggleStreamMenu && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMenu(null);
                        onToggleStreamMenu();
                      }}
                      className="text-[11px] font-semibold text-[#F8F7F3] hover:underline cursor-pointer"
                    >
                      Stream Menu
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveMenu(null)}
                    className="sm:hidden p-1 rounded-lg text-[#A9B0C4] hover:text-[#F8F7F3] cursor-pointer"
                    aria-label="Close audio menu"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Volume slider inside Audio menu (especially helpful on mobile) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#A9B0C4]">
                  <span>Volume</span>
                  <span className="font-mono tabular-nums text-[#F8F7F3]">
                    {muted || volume === 0 ? 'Muted' : `${Math.round(volume * 100)}%`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={muted ? 'Unmute' : 'Mute'}
                    className="w-8 h-8 rounded-lg glass-control text-[#F8F7F3] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="w-3.5 h-3.5 text-[#A9B0C4]" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#F8F7F3]" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    onChange={(e) => onVolumeChange(Number(e.target.value))}
                    aria-label="Audio volume"
                    className="w-full accent-[#F8F7F3] cursor-pointer"
                  />
                </div>
              </div>

              {/* Audio Track / Language */}
              {audioOptions && audioOptions.length > 0 && onSelectAudio ? (
                <div className="space-y-1">
                  <p className="text-[11px] text-[#A9B0C4] font-medium">Audio Track / Language</p>
                  {audioOptions.map((opt) => {
                    const selected = selectedAudioId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onSelectAudio(opt.id);
                          setActiveMenu(null);
                        }}
                        className={`w-full px-3 py-2 sm:py-1.5 rounded-xl text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${
                          selected
                            ? 'glass-cobalt text-[#07080F] font-semibold'
                            : 'text-[#CDD2E1] hover:bg-[#F8F7F3]/10 hover:text-[#F8F7F3]'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-[#07080F] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              ) : audioEmptyNote ? (
                <p className="text-[11px] text-[#A9B0C4] leading-relaxed">{audioEmptyNote}</p>
              ) : null}

              {/* Playback Speed */}
              {onChangePlaybackRate && (
                <div className="space-y-1.5 pt-1 border-t border-[#F8F7F3]/10">
                  <p className="text-[11px] text-[#A9B0C4] font-medium flex items-center gap-1">
                    <SlidersHorizontal className="w-3 h-3" />
                    <span>Playback Speed</span>
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SPEED_OPTIONS.map((rate) => {
                      const active = Math.abs(playbackRate - rate) < 0.01;
                      return (
                        <button
                          key={rate}
                          type="button"
                          disabled={controlsLocked}
                          onClick={() => onChangePlaybackRate(rate)}
                          className={`py-1.5 sm:py-1 rounded-lg text-xs font-mono font-semibold cursor-pointer transition-colors disabled:opacity-45 ${
                            active
                              ? 'glass-gold font-bold'
                              : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                          }`}
                        >
                          {rate}x
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Auto-Next Episode Toggle (helpful on mobile where bottom bar hides checkbox) */}
              {showEpisodeControls && onToggleAutoNext && (
                <div className="pt-2 border-t border-[#F8F7F3]/10">
                  <label className="flex items-center justify-between gap-2 text-xs text-[#CDD2E1] cursor-pointer select-none">
                    <span className="font-medium">Auto-Play Next Episode</span>
                    <input
                      type="checkbox"
                      checked={autoNext}
                      disabled={controlsLocked}
                      onChange={(e) => onToggleAutoNext(e.target.checked)}
                      className="accent-[#F8F7F3] rounded"
                    />
                  </label>
                </div>
              )}

              {/* Auto-Skip Intro Toggle */}
              {onToggleAutoSkipIntro && (
                <div className="pt-2 border-t border-[#F8F7F3]/10">
                  <label className="flex items-center justify-between gap-2 text-xs text-[#CDD2E1] cursor-pointer select-none">
                    <span className="font-medium">Auto-Skip Verified Intros</span>
                    <input
                      type="checkbox"
                      checked={autoSkipIntro}
                      disabled={controlsLocked}
                      onChange={(e) => onToggleAutoSkipIntro(e.target.checked)}
                      className="accent-[#F8F7F3] rounded"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Full-Width Touch-Friendly Seek Slider with Live Scrubbing Preview */}
          {maxDuration > 0 && (
            <div className="relative flex items-center py-1">
              {scrubTime !== null && (
                <div className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-lg glass-elevated !border-[#F8F7F3]/70 text-[11px] font-mono font-bold text-[#F8F7F3] tabular-nums shadow-lg">
                  {formatPlayerClock(scrubTime)}
                </div>
              )}
              {introMarker &&
                introMarker.endSeconds > introMarker.startSeconds &&
                introMarker.endSeconds <= maxDuration && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-1.5 rounded-full bg-[#FF3B4E] ring-1 ring-[#F8F7F3]/70"
                    style={{
                      left: `${Math.max(0, Math.min(100, (introMarker.startSeconds / maxDuration) * 100))}%`,
                      width: `${Math.max(
                        0.8,
                        Math.min(
                          100,
                          ((introMarker.endSeconds - introMarker.startSeconds) / maxDuration) * 100
                        )
                      )}%`,
                    }}
                  />
                )}
              <input
                type="range"
                min={0}
                max={maxDuration}
                step={1}
                disabled={controlsLocked}
                value={clampedTime}
                onPointerDown={() => setScrubTime(currentTime)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setScrubTime(val);
                  onSeekTo(val);
                }}
                onPointerUp={() => setScrubTime(null)}
                onTouchEnd={() => setScrubTime(null)}
                onBlur={() => setScrubTime(null)}
                aria-label="Seek timeline"
                className="relative z-10 w-full h-2 sm:h-1.5 accent-[#F8F7F3] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            {/* Left Controls: Play/Pause, +/-10s, Volume, Clock */}
            <div className="flex items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                disabled={controlsLocked}
                onClick={onTogglePlayPause}
                title={controlsLocked ? 'Host controls playback' : isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl glass-gold flex items-center justify-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>

              {maxDuration > 0 && (
                <>
                  <button
                    type="button"
                    disabled={controlsLocked}
                    onClick={() => triggerSkipBy(-10)}
                    title="Rewind 10 seconds (←)"
                    aria-label="Rewind 10 seconds"
                    className="hidden sm:inline-flex h-9 px-2.5 rounded-xl glass-control hover:!border-[#F8F7F3]/80 text-[#F8F7F3] text-[11px] font-mono font-semibold items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>10s</span>
                  </button>

                  <button
                    type="button"
                    disabled={controlsLocked}
                    onClick={() => triggerSkipBy(10)}
                    title="Forward 10 seconds (→)"
                    aria-label="Forward 10 seconds"
                    className="hidden sm:inline-flex h-9 px-2.5 rounded-xl glass-control hover:!border-[#F8F7F3]/80 text-[#F8F7F3] text-[11px] font-mono font-semibold items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>10s</span>
                  </button>
                </>
              )}

              <div className="flex items-center gap-1.5 ml-0.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  title={muted ? 'Unmute (M)' : 'Mute (M)'}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl glass-control hover:!border-[#F8F7F3]/80 text-[#F8F7F3] flex items-center justify-center cursor-pointer transition-colors"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-[#A9B0C4]" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#F8F7F3]" />
                  )}
                </button>

                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => onVolumeChange(Number(e.target.value))}
                  aria-label="Volume"
                  className="hidden sm:block w-20 accent-[#F8F7F3] cursor-pointer"
                />
              </div>

              <span className="text-xs font-mono text-[#F8F7F3]/90 tabular-nums pl-1">
                {formatPlayerClock(displayedTime)}
                {duration > 0 ? ` / ${formatPlayerClock(duration)}` : ''}
                {isSeeking ? ' · Seeking' : ''}
              </span>
            </div>

            {/* Right Controls: Episodes Drawer, Prev/Next Ep, Subtitles, Audio, Fullscreen */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {showEpisodeControls && (
                <>
                  {onToggleAutoNext && (
                    <label className="hidden xl:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-xl glass-control text-xs text-[#CDD2E1] cursor-pointer select-none whitespace-nowrap shrink-0">
                      <input
                        type="checkbox"
                        checked={autoNext}
                        disabled={controlsLocked}
                        onChange={(e) => onToggleAutoNext(e.target.checked)}
                        className="accent-[#F8F7F3] rounded"
                      />
                      <span>Auto-Next</span>
                    </label>
                  )}

                  {hasEpisodeDrawer && (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveMenu((prev) => (prev === 'episodes' ? null : 'episodes'))
                      }
                      title="Seasons & Episodes (E)"
                      aria-label="Seasons and Episodes"
                      aria-expanded={activeMenu === 'episodes'}
                      className="h-11 min-w-[44px] sm:h-9 sm:min-w-0 px-2.5 rounded-xl glass-control hover:!border-[#F8F7F3]/80 text-xs font-semibold text-[#F8F7F3] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      <ListVideo className="w-4 h-4 text-[#F8F7F3]" aria-hidden="true" />
                      <span className="hidden md:inline">Episodes</span>
                    </button>
                  )}

                  {onPrevEpisode && (
                    <button
                      type="button"
                      disabled={!hasPrevEpisode || controlsLocked}
                      onClick={onPrevEpisode}
                      title="Previous Episode (P)"
                      aria-label="Previous Episode"
                      className="hidden sm:inline-flex h-9 px-2.5 rounded-xl glass-control text-xs font-semibold text-[#F8F7F3] items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span className="hidden lg:inline">Prev Ep</span>
                    </button>
                  )}

                  {onNextEpisode && (
                    <button
                      type="button"
                      disabled={!hasNextEpisode || controlsLocked}
                      onClick={onNextEpisode}
                      title="Next Episode (N)"
                      aria-label="Next Episode"
                      className="h-11 min-w-[44px] sm:h-9 sm:min-w-0 px-2.5 rounded-xl glass-cobalt text-xs font-bold text-[#07080F] inline-flex items-center justify-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap shrink-0"
                    >
                      <span className="hidden lg:inline">Next Ep</span>
                      <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  )}
                </>
              )}

              {hasSubtitlesControl && (
                <button
                  type="button"
                  onClick={() => setActiveMenu((prev) => (prev === 'subtitles' ? null : 'subtitles'))}
                  title="Subtitles (C)"
                  aria-label="Subtitles"
                  aria-expanded={activeMenu === 'subtitles'}
                  className={`h-11 min-w-[44px] sm:h-9 sm:min-w-0 px-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    activeMenu === 'subtitles' || subtitlesActive
                      ? 'glass-cobalt !border-[#F8F7F3]/80 text-[#07080F]'
                      : 'glass-control hover:!border-[#F8F7F3]/80 text-[#F8F7F3]'
                  }`}
                >
                  <Captions className="w-4 h-4" />
                  <span className="hidden md:inline">Subtitles</span>
                </button>
              )}

              {hasAudioControl && (
                <button
                  type="button"
                  onClick={() => setActiveMenu((prev) => (prev === 'audio' ? null : 'audio'))}
                  title="Audio & Speed"
                  aria-label="Audio and playback speed"
                  aria-expanded={activeMenu === 'audio'}
                  className={`h-11 min-w-[44px] sm:h-9 sm:min-w-0 px-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    activeMenu === 'audio'
                      ? 'glass-cobalt !border-[#F8F7F3]/80 text-[#07080F]'
                      : 'glass-control hover:!border-[#F8F7F3]/80 text-[#F8F7F3]'
                  }`}
                >
                  <AudioLines className="w-4 h-4" />
                  <span className="hidden md:inline">Audio</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleFullscreen}
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl glass-control hover:!border-[#F8F7F3]/80 text-[#F8F7F3] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              >
                {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
