import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { FastForward, Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';

interface PreRollIntroPlayerProps {
  src: string;
  skipAfterSeconds?: number;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onBeforeComplete?: () => void;
  onComplete: () => void;
}

export function PreRollIntroPlayer({
  src,
  skipAfterSeconds = 5,
  isFullscreen: controlledFullscreen,
  onToggleFullscreen,
  onBeforeComplete,
  onComplete,
}: PreRollIntroPlayerProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const completedRef = useRef(false);
  const [muted, setMuted] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [started, setStarted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [localFullscreen, setLocalFullscreen] = useState(false);

  const isFullscreen =
    controlledFullscreen !== undefined ? controlledFullscreen : localFullscreen;

  const safeSkipAfter = Math.max(0, Math.min(60, Math.round(skipAfterSeconds)));
  const remainingToSkip = Math.max(0, Math.ceil(safeSkipAfter - elapsed));
  const canSkip = remainingToSkip === 0;
  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (elapsed / duration) * 100)) : 0;

  // Track fullscreen state automatically when no parent fullscreen state is provided
  useEffect(() => {
    if (controlledFullscreen !== undefined) return;
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const fsEl = document.fullscreenElement || doc.webkitFullscreenElement || null;
      const target = rootRef.current?.parentElement || rootRef.current;
      setLocalFullscreen(Boolean(fsEl && target && (fsEl === target || fsEl === rootRef.current)));
    };
    syncFs();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, [controlledFullscreen]);

  const handleToggleFullscreen = useCallback(() => {
    if (onToggleFullscreen) {
      onToggleFullscreen();
      return;
    }

    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const target = (rootRef.current?.parentElement || rootRef.current) as (HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    const video = videoRef.current as (HTMLVideoElement & {
      webkitEnterFullscreen?: () => void;
    }) | null;

    if (document.fullscreenElement || doc.webkitFullscreenElement) {
      if (document.exitFullscreen) {
        void document.exitFullscreen().catch(() => undefined);
      } else {
        void doc.webkitExitFullscreen?.();
      }
      return;
    }

    if (target?.requestFullscreen) {
      void target.requestFullscreen().catch(() => {
        video?.webkitEnterFullscreen?.();
      });
    } else if (target?.webkitRequestFullscreen) {
      void target.webkitRequestFullscreen();
    } else {
      video?.webkitEnterFullscreen?.();
    }
  }, [onToggleFullscreen]);

  // Support pressing F during intro on pages that don't already bind a global F fullscreen shortcut
  useEffect(() => {
    if (onToggleFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleToggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleToggleFullscreen, onToggleFullscreen]);

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setLeaving(true);
    try {
      videoRef.current?.pause();
    } catch {
      // Ignore pause errors on unmount
    }
    onBeforeComplete?.();
    window.setTimeout(() => {
      onComplete();
    }, 220);
  }, [onBeforeComplete, onComplete]);

  // Attempt autoplay with audio first; fall back smoothly to muted autoplay if blocked by browser policy
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    completedRef.current = false;
    setLeaving(false);
    setElapsed(0);
    setDuration(0);
    setStarted(false);

    const startPlayback = async () => {
      video.muted = false;
      setMuted(false);
      try {
        await video.play();
        if (!cancelled) setStarted(true);
      } catch {
        if (cancelled) return;
        video.muted = true;
        setMuted(true);
        try {
          await video.play();
          if (!cancelled) setStarted(true);
        } catch {
          // If both unmuted and muted autoplay are blocked, don't trap the viewer
          if (!cancelled) finish();
        }
      }
    };

    void startPlayback();

    return () => {
      cancelled = true;
    };
  }, [finish, src]);

  // Safety timeout if the MP4 URL hangs without loading metadata/playing
  useEffect(() => {
    if (started) return;
    const t = window.setTimeout(() => {
      finish();
    }, 6000);
    return () => window.clearTimeout(t);
  }, [finish, started]);

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted && video.paused) {
      void video.play().catch(() => undefined);
    }
  };

  return (
    <motion.div
      ref={rootRef}
      initial={{ opacity: 1 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="absolute inset-0 z-40 bg-black flex items-center justify-center overflow-hidden"
    >
      <video
        ref={videoRef}
        src={src}
        playsInline
        preload="auto"
        onDoubleClick={handleToggleFullscreen}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) setDuration(dur);
        }}
        onPlaying={() => setStarted(true)}
        onTimeUpdate={(e) => {
          setElapsed(e.currentTarget.currentTime);
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) setDuration(dur);
        }}
        onEnded={finish}
        onError={finish}
        className="w-full h-full object-contain bg-black"
      />

      {/* Loading shimmer before first frame */}
      {!started && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 pointer-events-none">
          <div className="w-9 h-9 rounded-full border-2 border-[#FFD100] border-t-transparent animate-spin" />
        </div>
      )}

      {/* Subtle corner controls */}
      <div className="absolute bottom-5 left-5 z-10">
        <button
          type="button"
          onClick={toggleMute}
          className="px-3 py-2 rounded-xl glass-player-hud text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#FFD100]/70 transition-colors cursor-pointer"
          aria-label={muted ? 'Unmute intro video' : 'Mute intro video'}
        >
          {muted ? (
            <>
              <VolumeX className="w-4 h-4 text-[#FFD100]" aria-hidden="true" />
              <span>Unmute</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-white" aria-hidden="true" />
              <span>Sound On</span>
            </>
          )}
        </button>
      </div>

      <div className="absolute bottom-5 right-5 z-10 flex items-center gap-2">
        <button
          type="button"
          disabled={!canSkip}
          onClick={finish}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
            canSkip
              ? 'glass-gold cursor-pointer active:scale-95'
              : 'glass-player-hud text-[#CBD5E1] cursor-default'
          }`}
        >
          <span>{canSkip ? 'Skip Intro' : `Skip in ${remainingToSkip}s`}</span>
          {canSkip && <FastForward className="w-3.5 h-3.5 fill-current" aria-hidden="true" />}
        </button>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          className="p-2 rounded-xl glass-player-hud text-white hover:border-[#FFD100]/70 hover:text-[#FFD100] transition-colors cursor-pointer"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
        >
          {isFullscreen ? (
            <Minimize2 className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Slim bottom progress line */}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15 pointer-events-none">
        <div
          className="h-full bg-[#FFD100] transition-[width] duration-150 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </motion.div>
  );
}
