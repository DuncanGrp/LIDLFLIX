import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Captions,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Maximize,
  Minimize,
  MousePointerClick,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';

export interface PlayerTrackOption {
  id: string;
  label: string;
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
  controlMode?: 'synced' | 'shielded';
  onReloadStream?: () => void;
  // Optional TV episode controls
  showEpisodeControls?: boolean;
  autoNext?: boolean;
  onToggleAutoNext?: (next: boolean) => void;
  hasPrevEpisode?: boolean;
  hasNextEpisode?: boolean;
  onPrevEpisode?: () => void;
  onNextEpisode?: () => void;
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
  controlMode = 'synced',
  onReloadStream,
  showEpisodeControls = false,
  autoNext = true,
  onToggleAutoNext,
  hasPrevEpisode = false,
  hasNextEpisode = false,
  onPrevEpisode,
  onNextEpisode,
}: LidlflixPlayerControlsProps) {
  const isShieldedMode = controlMode === 'shielded';
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isHoveringBar, setIsHoveringBar] = useState(false);
  const [activeMenu, setActiveMenu] = useState<'subtitles' | 'audio' | null>(null);
  const [shieldInteracted, setShieldInteracted] = useState(false);
  const hideTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const shouldAutoHide = isShieldedMode ? !isHoveringBar && !activeMenu : isPlaying && !isHoveringBar && !activeMenu;

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    clearHideTimer();
    if (shouldAutoHide) {
      hideTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 2600);
    }
  }, [clearHideTimer, shouldAutoHide]);

  useEffect(() => {
    if (!shouldAutoHide) {
      clearHideTimer();
      setControlsVisible(true);
      return;
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 2600);
    return clearHideTimer;
  }, [clearHideTimer, shouldAutoHide]);

  useEffect(() => {
    return () => clearHideTimer();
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

  if (streamMenuUnlocked && onToggleStreamMenu) {
    return (
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveMenu(null);
            onToggleStreamMenu();
          }}
          className="px-3 py-1.5 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold inline-flex items-center gap-1.5 shadow-lg whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isShieldedMode ? (
            <>
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lock LIDLFLIX Shield</span>
            </>
          ) : (
            <>
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Done · LIDLFLIX Controls</span>
            </>
          )}
        </button>
      </div>
    );
  }

  const showOverlay = isShieldedMode
    ? !shieldInteracted || controlsVisible || isHoveringBar
    : !isPlaying || controlsVisible || isHoveringBar || activeMenu !== null;
  const maxDuration = duration > 0 ? Math.floor(duration) : 0;
  const clampedTime = maxDuration > 0 ? Math.min(Math.floor(currentTime), maxDuration) : 0;

  const hasSubtitlesControl = Boolean(
    (subtitleOptions && subtitleOptions.length > 0 && onSelectSubtitle) || onUploadSubtitleFile
  );
  const hasAudioControl = Boolean(
    (audioOptions && audioOptions.length > 0 && onSelectAudio) ||
      onChangePlaybackRate ||
      audioEmptyNote ||
      onToggleStreamMenu
  );

  const subtitlesActive = selectedSubtitleId !== 'off';

  const handleSurfaceClick = () => {
    revealControls();
    if (isShieldedMode) {
      return;
    }
    if (activeMenu) {
      setActiveMenu(null);
      return;
    }
    if (!controlsLocked) {
      onTogglePlayPause();
    }
  };

  const handleSurfaceDoubleClick = () => {
    if (activeMenu) return;
    revealControls();
    onToggleFullscreen();
  };

  const handleUnlockFromShield = () => {
    setShieldInteracted(true);
    setActiveMenu(null);
    onToggleStreamMenu?.();
  };

  return (
    <div
      onMouseMove={revealControls}
      onTouchStart={revealControls}
      onMouseLeave={() => {
        setIsHoveringBar(false);
        if ((isShieldedMode || isPlaying) && !activeMenu) {
          setControlsVisible(false);
        }
      }}
      onClick={handleSurfaceClick}
      onDoubleClick={handleSurfaceDoubleClick}
      className={`absolute inset-0 z-10 flex flex-col justify-between select-none ${
        showOverlay ? 'cursor-pointer' : 'cursor-none'
      }`}
    >
      {/* Top gradient + LIDLFLIX branding & title */}
      <div
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className={`bg-gradient-to-b from-black/85 via-black/40 to-transparent px-4 sm:px-5 pt-3.5 pb-8 flex items-center justify-between gap-3 transition-opacity duration-200 ${
          showOverlay ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2 py-0.5 rounded bg-[#0050AA] border border-[#FFF000] text-[10px] font-display font-black tracking-wider text-[#FFF000] shrink-0">
            LIDLFLIX
          </span>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-display font-bold text-white truncate">
              {title}
            </p>
            {subtitle && (
              <p className="text-[11px] font-mono text-[#CBD5E1] truncate">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isShieldedMode && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 whitespace-nowrap">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ad Shield Active · Popups Blocked</span>
            </span>
          )}

          {controlsLocked && !isShieldedMode && (
            <span className="px-2.5 py-1 rounded-md bg-black/70 border border-white/15 text-[11px] font-semibold text-[#FFF000] shrink-0">
              Host controls playback
            </span>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="sm:hidden w-8 h-8 rounded-lg bg-black/80 border border-white/20 text-white flex items-center justify-center cursor-pointer"
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Maximize className="w-3.5 h-3.5 text-[#FFF000]" />}
          </button>
        </div>
      </div>

      {/* Center Action: Synced Play Overlay OR Initial Shielded Unlock Prompt */}
      {isShieldedMode ? (
        !shieldInteracted && !hideCenterPlay && onToggleStreamMenu && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleUnlockFromShield();
              }}
              className="pointer-events-auto px-5 py-3 rounded-xl bg-[#FFF000] hover:brightness-95 active:scale-95 text-[#07090F] text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-[0_0_40px_rgba(255,240,0,0.25)] transition-transform whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MousePointerClick className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Unlock Player (Popups Blocked)</span>
            </button>
          </div>
        )
      ) : (
        !isPlaying &&
        !hideCenterPlay &&
        !activeMenu && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <button
              type="button"
              disabled={controlsLocked}
              onClick={(e) => {
                e.stopPropagation();
                if (!controlsLocked) onTogglePlayPause();
              }}
              aria-label="Play video"
              className="pointer-events-auto w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#FFF000] hover:brightness-95 active:scale-95 text-[#07090F] flex items-center justify-center shadow-[0_0_40px_rgba(255,240,0,0.35)] transition-transform cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Play className="w-7 h-7 sm:w-9 sm:h-9 fill-current ml-1" />
            </button>
          </div>
        )
      )}

      {/* Bottom LIDLFLIX Control Bar + Popovers */}
      <div
        onMouseEnter={() => setIsHoveringBar(true)}
        onMouseLeave={() => setIsHoveringBar(false)}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className={`relative bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3.5 sm:px-5 pt-10 pb-3.5 space-y-2.5 transition-opacity duration-200 ${
          showOverlay ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Subtitles Popover */}
        {activeMenu === 'subtitles' && hasSubtitlesControl && (
          <div className="absolute right-3.5 sm:right-5 bottom-16 w-64 max-h-72 overflow-y-auto rounded-xl bg-[#07090F]/95 backdrop-blur-md border border-white/15 shadow-2xl p-3 space-y-2 z-20 cursor-default">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs font-display font-bold text-white flex items-center gap-1.5">
                <Captions className="w-3.5 h-3.5 text-[#FFF000]" />
                Subtitles
              </span>
              {onToggleStreamMenu && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveMenu(null);
                    onToggleStreamMenu();
                  }}
                  className="text-[11px] font-semibold text-[#FFF000] hover:underline cursor-pointer"
                >
                  Stream Menu
                </button>
              )}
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
                      className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#0050AA] text-white font-semibold'
                          : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-[#FFF000] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {onUploadSubtitleFile && (
              <div className="pt-1 border-t border-white/10">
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
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#FFF000] text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#FFF000]" />
                  <span>Load .VTT / .SRT File</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Audio & Speed Popover */}
        {activeMenu === 'audio' && hasAudioControl && (
          <div className="absolute right-3.5 sm:right-5 bottom-16 w-72 max-h-80 overflow-y-auto rounded-xl bg-[#07090F]/95 backdrop-blur-md border border-white/15 shadow-2xl p-3 space-y-3 z-20 cursor-default">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="text-xs font-display font-bold text-white flex items-center gap-1.5">
                <AudioLines className="w-3.5 h-3.5 text-[#FFF000]" />
                Audio &amp; Playback
              </span>
              {onToggleStreamMenu && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveMenu(null);
                    onToggleStreamMenu();
                  }}
                  className="text-[11px] font-semibold text-[#FFF000] hover:underline cursor-pointer"
                >
                  Stream Menu
                </button>
              )}
            </div>

            {/* Volume slider inside Audio menu (especially helpful on mobile) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                <span>Volume</span>
                <span className="font-mono tabular-nums text-white">
                  {muted || volume === 0 ? 'Muted' : `${Math.round(volume * 100)}%`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="w-7 h-7 rounded-md bg-[#0F1420] border border-white/15 text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5 text-[#94A3B8]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[#FFF000]" />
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
                  className="w-full accent-[#FFF000] cursor-pointer"
                />
              </div>
            </div>

            {/* Audio Track / Language */}
            {(audioOptions && audioOptions.length > 0 && onSelectAudio) ? (
              <div className="space-y-1">
                <p className="text-[11px] text-[#94A3B8] font-medium">Audio Track / Language</p>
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
                      className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#0050AA] text-white font-semibold'
                          : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-[#FFF000] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ) : audioEmptyNote ? (
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">{audioEmptyNote}</p>
            ) : null}

            {/* Playback Speed */}
            {onChangePlaybackRate && (
              <div className="space-y-1.5 pt-1 border-t border-white/10">
                <p className="text-[11px] text-[#94A3B8] font-medium flex items-center gap-1">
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
                        className={`py-1 rounded-md text-xs font-mono font-semibold cursor-pointer border transition-colors disabled:opacity-45 ${
                          active
                            ? 'bg-[#FFF000] border-[#FFF000] text-[#07090F]'
                            : 'bg-[#0F1420] border-white/10 text-[#CBD5E1] hover:border-white/30'
                        }`}
                      >
                        {rate}x
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {isShieldedMode ? (
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2">
              {onToggleStreamMenu && (
                <button
                  type="button"
                  onClick={handleUnlockFromShield}
                  className="h-9 px-3 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition"
                >
                  <MousePointerClick className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Unlock Player</span>
                </button>
              )}

              {onReloadStream && (
                <button
                  type="button"
                  onClick={onReloadStream}
                  title="Reload stream"
                  aria-label="Reload stream"
                  className="h-9 px-2.5 rounded-lg bg-[#0F1420]/90 border border-white/15 hover:border-[#FFF000] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <RotateCw className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                  <span className="hidden sm:inline">Reload</span>
                </button>
              )}

              <span className="hidden md:inline text-xs text-[#CBD5E1] pl-1">
                Overlay shield blocks stray ad clicks · Popups blocked
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {showEpisodeControls && (
                <>
                  {onPrevEpisode && (
                    <button
                      type="button"
                      disabled={!hasPrevEpisode || controlsLocked}
                      onClick={onPrevEpisode}
                      className="h-9 px-2.5 rounded-lg bg-[#0F1420]/90 border border-white/15 hover:border-white/35 text-xs font-semibold text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Prev Ep</span>
                    </button>
                  )}

                  {onNextEpisode && (
                    <button
                      type="button"
                      disabled={!hasNextEpisode || controlsLocked}
                      onClick={onNextEpisode}
                      className="h-9 px-2.5 rounded-lg bg-[#0050AA] hover:bg-[#0060CC] border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      <span className="hidden sm:inline">Next Ep</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={onToggleFullscreen}
                className="w-9 h-9 rounded-lg bg-[#0F1420]/90 border border-white/15 hover:border-[#FFF000] text-white flex items-center justify-center cursor-pointer transition-colors"
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
              >
                {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Full-Width Seek Slider */}
            {maxDuration > 0 && (
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={maxDuration}
                  step={1}
                  disabled={controlsLocked}
                  value={clampedTime}
                  onChange={(e) => onSeekTo(Number(e.target.value))}
                  aria-label="Seek timeline"
                  className="w-full h-1.5 accent-[#FFF000] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
                  title={controlsLocked ? 'Host controls playback' : isPlaying ? 'Pause' : 'Play'}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-9 h-9 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] flex items-center justify-center cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition"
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
                      onClick={() => onSeekTo(Math.max(0, currentTime - 10))}
                      title="Rewind 10 seconds"
                      aria-label="Rewind 10 seconds"
                      className="hidden sm:inline-flex h-9 px-2 rounded-lg bg-[#0F1420]/90 border border-white/15 hover:border-[#FFF000] text-white text-[11px] font-mono font-semibold items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>10s</span>
                    </button>

                    <button
                      type="button"
                      disabled={controlsLocked}
                      onClick={() => onSeekTo(Math.min(maxDuration, currentTime + 10))}
                      title="Forward 10 seconds"
                      aria-label="Forward 10 seconds"
                      className="hidden sm:inline-flex h-9 px-2 rounded-lg bg-[#0F1420]/90 border border-white/15 hover:border-[#FFF000] text-white text-[11px] font-mono font-semibold items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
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
                    aria-label={muted ? 'Unmute' : 'Mute'}
                    className="w-9 h-9 rounded-lg bg-[#0F1420]/90 border border-white/15 hover:border-[#FFF000] text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="w-4 h-4 text-[#94A3B8]" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#FFF000]" />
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
                    className="hidden sm:block w-20 accent-[#FFF000] cursor-pointer"
                  />
                </div>

                <span className="text-xs font-mono text-white/90 tabular-nums pl-1">
                  {formatPlayerClock(currentTime)}
                  {duration > 0 ? ` / ${formatPlayerClock(duration)}` : ''}
                  {isSeeking ? ' · Seeking' : ''}
                </span>
              </div>

              {/* Right Controls: TV Episode Controls, Subtitles, Audio, Fullscreen */}
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                {showEpisodeControls && (
                  <>
                    {onToggleAutoNext && (
                      <label className="hidden lg:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-[#0F1420]/90 border border-white/15 text-xs text-[#CBD5E1] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={autoNext}
                          disabled={controlsLocked}
                          onChange={(e) => onToggleAutoNext(e.target.checked)}
                          className="accent-[#FFF000] rounded"
                        />
                        <span>Auto-Next</span>
                      </label>
                    )}

                    {onPrevEpisode && (
                      <button
                        type="button"
                        disabled={!hasPrevEpisode || controlsLocked}
                        onClick={onPrevEpisode}
                        className="h-9 px-2.5 rounded-lg bg-[#0F1420]/90 border border-white/15 hover:border-white/35 text-xs font-semibold text-white inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Prev Ep</span>
                      </button>
                    )}

                    {onNextEpisode && (
                      <button
                        type="button"
                        disabled={!hasNextEpisode || controlsLocked}
                        onClick={onNextEpisode}
                        className="h-9 px-2.5 rounded-lg bg-[#0050AA] hover:bg-[#0060CC] border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        <span className="hidden sm:inline">Next Ep</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </>
                )}

                {hasSubtitlesControl && (
                  <button
                    type="button"
                    onClick={() => setActiveMenu((prev) => (prev === 'subtitles' ? null : 'subtitles'))}
                    title="Subtitles"
                    aria-label="Subtitles"
                    aria-expanded={activeMenu === 'subtitles'}
                    className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      activeMenu === 'subtitles' || subtitlesActive
                        ? 'bg-[#0050AA] border-[#FFF000] text-white'
                        : 'bg-[#0F1420]/90 border-white/15 hover:border-[#FFF000] text-white'
                    }`}
                  >
                    <Captions className={`w-4 h-4 ${subtitlesActive ? 'text-[#FFF000]' : ''}`} />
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
                    className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      activeMenu === 'audio'
                        ? 'bg-[#0050AA] border-[#FFF000] text-white'
                        : 'bg-[#0F1420]/90 border-white/15 hover:border-[#FFF000] text-white'
                    }`}
                  >
                    <AudioLines className="w-4 h-4 text-[#FFF000]" />
                    <span className="hidden md:inline">Audio</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className="w-9 h-9 rounded-lg bg-[#0F1420]/90 border border-white/15 hover:border-[#FFF000] text-white flex items-center justify-center cursor-pointer transition-colors"
                  title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                  aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                >
                  {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
