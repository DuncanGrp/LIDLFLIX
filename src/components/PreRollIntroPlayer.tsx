import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { FastForward, Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';
import { usePlayerFullscreen } from '../hooks/usePlayerFullscreen';
import { useResolvedIntroVideoUrl } from '../utils/introVideo';

interface PreRollIntroPlayerProps {
  src: string;
  skipAfterSeconds?: number;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  /** Whether the underlying movie/show stream is already loaded and ready to reveal cleanly. */
  targetReady?: boolean;
  /** Seconds before the end of the pre-roll to start the underlying stream & begin the cinema cross-dissolve. */
  leadOutSeconds?: number;
  onBeforeComplete?: () => void;
  onComplete: () => void;
}

type TransitionPhase = 'playing' | 'bridging' | 'dissolving';

const CINEMA_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function PreRollIntroPlayer({
  src,
  skipAfterSeconds = 5,
  isFullscreen: controlledFullscreen,
  onToggleFullscreen,
  targetReady = true,
  leadOutSeconds = 0.95,
  onBeforeComplete,
  onComplete,
}: PreRollIntroPlayerProps) {
  const resolvedSrc = useResolvedIntroVideoUrl(src);
  const prefersReducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const transitionStartedRef = useRef(false);
  const completedRef = useRef(false);
  const dissolveTimerRef = useRef<number | null>(null);
  const bridgeCapTimerRef = useRef<number | null>(null);
  const audioFadeRafRef = useRef<number | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const targetReadyRef = useRef(targetReady);
  targetReadyRef.current = targetReady;
  const onBeforeCompleteRef = useRef(onBeforeComplete);
  onBeforeCompleteRef.current = onBeforeComplete;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [muted, setMuted] = useState(false);
  const [duration, setDuration] = useState(0);
  const [started, setStarted] = useState(false);
  const [phase, setPhase] = useState<TransitionPhase>('playing');
  const [transitionDurationMs, setTransitionDurationMs] = useState(880);
  const [hudVisible, setHudVisible] = useState(true);
  const [canSkip, setCanSkip] = useState(false);
  const [closingSoon, setClosingSoon] = useState(false);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const skipLabelRef = useRef<HTMLSpanElement>(null);
  const durationRef = useRef(0);
  durationRef.current = duration;
  const canSkipRef = useRef(false);
  const closingSoonRef = useRef(false);

  const {
    isFullscreen: localFullscreen,
    isPseudoFullscreen: localPseudoFullscreen,
    toggleFullscreen: toggleLocalFullscreen,
  } = usePlayerFullscreen(rootRef, {
    videoRef,
    preferNativeVideoFullscreen: !onToggleFullscreen,
  });

  const isFullscreen =
    controlledFullscreen !== undefined ? controlledFullscreen : localFullscreen;

  const safeSkipAfter = Math.max(0, Math.min(60, Math.round(skipAfterSeconds)));
  // Fade all pre-roll chrome away smoothly just before the final dissolve so the bumper feels baked into the film
  const inClosingWindow = phase !== 'playing' || closingSoon;

  const clearTimers = useCallback(() => {
    if (dissolveTimerRef.current !== null) {
      window.clearTimeout(dissolveTimerRef.current);
      dissolveTimerRef.current = null;
    }
    if (bridgeCapTimerRef.current !== null) {
      window.clearTimeout(bridgeCapTimerRef.current);
      bridgeCapTimerRef.current = null;
    }
    if (audioFadeRafRef.current !== null) {
      window.cancelAnimationFrame(audioFadeRafRef.current);
      audioFadeRafRef.current = null;
    }
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current);
      hudTimerRef.current = null;
    }
  }, []);

  const revealHudTemporarily = useCallback(() => {
    setHudVisible(true);
    if (hudTimerRef.current !== null) {
      window.clearTimeout(hudTimerRef.current);
    }
    hudTimerRef.current = window.setTimeout(() => {
      setHudVisible(false);
      hudTimerRef.current = null;
    }, 3200);
  }, []);

  // Briefly show Skip button when skip unlocks, then tuck HUD away for uninterrupted cinema
  const prevCanSkipRef = useRef(canSkip);
  useEffect(() => {
    if (canSkip && !prevCanSkipRef.current && phase === 'playing') {
      revealHudTemporarily();
    }
    prevCanSkipRef.current = canSkip;
  }, [canSkip, phase, revealHudTemporarily]);

  useEffect(() => {
    if (!started || phase !== 'playing') return;
    revealHudTemporarily();
  }, [phase, revealHudTemporarily, started]);

  const handleToggleFullscreen = useCallback(() => {
    if (onToggleFullscreen) {
      onToggleFullscreen();
      return;
    }
    toggleLocalFullscreen();
  }, [onToggleFullscreen, toggleLocalFullscreen]);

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

  const fadeOutIntroAudio = useCallback((fadeMs: number) => {
    const video = videoRef.current;
    if (!video || video.muted) return;
    const startVol = Number.isFinite(video.volume) ? video.volume : 1;
    if (startVol <= 0.01) return;

    if (audioFadeRafRef.current !== null) {
      window.cancelAnimationFrame(audioFadeRafRef.current);
      audioFadeRafRef.current = null;
    }

    const startAt = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startAt) / Math.max(120, fadeMs));
      // Smooth ease-out curve so audio melts out organically into the movie soundtrack
      const eased = 1 - Math.pow(1 - t, 2.2);
      const nextVol = Math.max(0, startVol * (1 - eased));
      try {
        if (videoRef.current) {
          videoRef.current.volume = nextVol;
        }
      } catch {
        // Ignore volume errors on restricted platforms (e.g. iOS Safari)
        audioFadeRafRef.current = null;
        return;
      }
      if (t < 1) {
        audioFadeRafRef.current = window.requestAnimationFrame(step);
      } else {
        audioFadeRafRef.current = null;
      }
    };
    audioFadeRafRef.current = window.requestAnimationFrame(step);
  }, []);

  const finalizeComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearTimers();
    try {
      videoRef.current?.pause();
    } catch {
      // Ignore pause errors on unmount
    }
    onCompleteRef.current();
  }, [clearTimers]);

  const enterDissolve = useCallback(
    (dissolveMs: number) => {
      if (completedRef.current) return;
      if (bridgeCapTimerRef.current !== null) {
        window.clearTimeout(bridgeCapTimerRef.current);
        bridgeCapTimerRef.current = null;
      }
      setTransitionDurationMs(dissolveMs);
      setPhase('dissolving');
      if (dissolveTimerRef.current !== null) {
        window.clearTimeout(dissolveTimerRef.current);
      }
      dissolveTimerRef.current = window.setTimeout(() => {
        finalizeComplete();
      }, dissolveMs);
    },
    [finalizeComplete]
  );

  const beginTransition = useCallback(
    (isSkip = false) => {
      if (transitionStartedRef.current || completedRef.current) return;
      transitionStartedRef.current = true;

      // Immediately wake and start the underlying movie/show while the pre-roll is still smoothly playing
      onBeforeCompleteRef.current?.();

      const naturalDissolveMs = prefersReducedMotion ? 360 : 880;
      const skipDissolveMs = prefersReducedMotion ? 260 : 460;
      const dissolveMs = isSkip ? skipDissolveMs : naturalDissolveMs;

      // Gently fade pre-roll audio out without hard-pausing the picture (prevents freeze-frame cuts)
      fadeOutIntroAudio(isSkip ? 340 : Math.max(520, dissolveMs - 100));

      if (targetReadyRef.current) {
        enterDissolve(dissolveMs);
        return;
      }

      // Underlying stream is still warming up: fade the bumper smoothly into deep theatre black
      // and hold briefly until the first frame is ready (capped so it never stalls).
      setTransitionDurationMs(isSkip ? 340 : 540);
      setPhase('bridging');
      bridgeCapTimerRef.current = window.setTimeout(() => {
        enterDissolve(isSkip ? 320 : 540);
      }, 1150);
    },
    [enterDissolve, fadeOutIntroAudio, prefersReducedMotion]
  );

  const beginTransitionRef = useRef(beginTransition);
  beginTransitionRef.current = beginTransition;

  // Drive the progress bar, skip countdown and lead-out trigger straight from the video clock.
  // Avoids a React re-render on every timeupdate tick so low-power TV devices keep smooth frame pacing.
  useEffect(() => {
    if (phase !== 'playing') return;
    let rafId = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video) {
        const dur =
          Number.isFinite(video.duration) && video.duration > 0
            ? video.duration
            : durationRef.current;
        const current = video.currentTime;
        if (progressBarRef.current) {
          const pct = dur > 0 ? Math.min(100, Math.max(0, (current / dur) * 100)) : 0;
          progressBarRef.current.style.width = `${pct}%`;
        }
        const skipReady = current >= safeSkipAfter;
        if (canSkipRef.current !== skipReady) {
          canSkipRef.current = skipReady;
          setCanSkip(skipReady);
        }
        if (!skipReady && skipLabelRef.current) {
          const label = `Skip in ${Math.max(1, Math.ceil(safeSkipAfter - current))}s`;
          if (skipLabelRef.current.textContent !== label) {
            skipLabelRef.current.textContent = label;
          }
        }
        if (dur > 0) {
          const lead = Math.min(leadOutSeconds, Math.max(0.35, dur * 0.28));
          const nextClosing = dur > 1.8 && dur - current <= lead + 0.65;
          if (closingSoonRef.current !== nextClosing) {
            closingSoonRef.current = nextClosing;
            setClosingSoon(nextClosing);
          }
          if (dur > 1.2 && dur - current <= lead && !transitionStartedRef.current) {
            beginTransitionRef.current(false);
          }
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [leadOutSeconds, phase, safeSkipAfter]);

  // As soon as the underlying movie/show finishes warming up during a black cinema bridge, dissolve right into it
  useEffect(() => {
    if (phase === 'bridging' && targetReady) {
      enterDissolve(prefersReducedMotion ? 280 : 560);
    }
  }, [enterDissolve, phase, prefersReducedMotion, targetReady]);

  // Always clear timers on component unmount
  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  // Attempt autoplay with audio first; fall back smoothly to muted autoplay if blocked by browser policy
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    // Never restart playback if this pre-roll has already begun transitioning or finished
    if (transitionStartedRef.current || completedRef.current) return;

    let cancelled = false;
    setPhase('playing');
    setTransitionDurationMs(880);
    setDuration(0);
    setStarted(false);
    setHudVisible(true);
    canSkipRef.current = false;
    closingSoonRef.current = false;
    setCanSkip(false);
    setClosingSoon(false);
    if (progressBarRef.current) {
      progressBarRef.current.style.width = '0%';
    }

    // Give the browser a brief moment to buffer ahead so playback starts smooth instead of stuttering
    const waitForEnoughData = () =>
      new Promise<void>((resolve) => {
        if (video.readyState >= 3 || video.error) {
          resolve();
          return;
        }
        let settled = false;
        let timer = 0;
        const finish = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          video.removeEventListener('canplay', finish);
          resolve();
        };
        timer = window.setTimeout(finish, 1200);
        video.addEventListener('canplay', finish);
      });

    const startPlayback = async () => {
      await waitForEnoughData();
      if (cancelled) return;
      video.muted = false;
      try {
        video.volume = 1;
      } catch {
        // Ignore on mobile Safari where volume is read-only
      }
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
          if (!cancelled) beginTransitionRef.current(true);
        }
      }
    };

    void startPlayback();

    return () => {
      cancelled = true;
    };
  }, [resolvedSrc]);

  // Safety timeout if the MP4 URL hangs without loading metadata/playing
  useEffect(() => {
    if (started) return;
    const t = window.setTimeout(() => {
      beginTransitionRef.current(true);
    }, 10000);
    return () => window.clearTimeout(t);
  }, [resolvedSrc, started]);

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted && video.paused) {
      void video.play().catch(() => undefined);
    }
    revealHudTemporarily();
  };

  const isDissolving = phase === 'dissolving';
  const isBridging = phase === 'bridging';
  const showChrome = hudVisible && !inClosingWindow;
  const dissolveSec = transitionDurationMs / 1000;

  return (
    <motion.div
      ref={rootRef}
      initial={{ opacity: 1 }}
      animate={{ opacity: isDissolving ? 0 : 1 }}
      transition={{ duration: dissolveSec, ease: CINEMA_EASE }}
      onMouseMove={() => {
        if (phase === 'playing') revealHudTemporarily();
      }}
      onTouchStart={() => {
        if (phase === 'playing') revealHudTemporarily();
      }}
      className={`absolute inset-0 z-40 bg-black flex items-center justify-center overflow-hidden ${
        isDissolving ? 'pointer-events-none' : ''
      } ${!onToggleFullscreen && localPseudoFullscreen ? 'player-pseudo-fullscreen-box' : ''}`}
    >
      {/* Pre-roll video layer with subtle optical push & exposure settle during cross-dissolve */}
      <motion.div
        initial={{ opacity: 1, scale: 1 }}
        animate={{
          opacity: isBridging ? 0 : 1,
          scale:
            !prefersReducedMotion && (isDissolving || isBridging)
              ? 1.016
              : 1,
        }}
        transition={{ duration: dissolveSec, ease: CINEMA_EASE }}
        className="w-full h-full flex items-center justify-center will-change-transform"
      >
        <video
          ref={videoRef}
          src={resolvedSrc}
          playsInline
          preload="auto"
          onDoubleClick={handleToggleFullscreen}
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) setDuration(dur);
          }}
          onDurationChange={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) setDuration(dur);
          }}
          onPlaying={() => setStarted(true)}
          onEnded={() => beginTransition(false)}
          onError={() => beginTransition(true)}
          className="w-full h-full object-contain bg-black"
        />
      </motion.div>

      {/* Soft cinema edge vignette during cross-dissolve to mask any aspect-ratio seam */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: isDissolving || isBridging ? 0.55 : 0 }}
        transition={{ duration: Math.min(0.45, dissolveSec * 0.6), ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(0,0,0,0.88)_100%)]"
      />

      {/* Quiet loading indicator before the first pre-roll frame paints */}
      {!started && phase === 'playing' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/90 pointer-events-none">
          <div className="w-8 h-8 rounded-full border-2 border-[#F8F7F3]/80 border-t-transparent animate-spin" />
        </div>
      )}

      {/* Subtle corner controls — auto-hide for pure cinema & dissolve away before the feature starts */}
      <div
        className={`player-preroll-left absolute bottom-5 left-5 z-10 transition-opacity duration-300 ease-out ${
          showChrome ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={toggleMute}
          className="px-3 py-2 rounded-xl glass-player-hud text-[#F8F7F3] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#F8F7F3]/70 transition-colors cursor-pointer"
          aria-label={muted ? 'Unmute intro video' : 'Mute intro video'}
        >
          {muted ? (
            <>
              <VolumeX className="w-4 h-4 text-[#F8F7F3]" aria-hidden="true" />
              <span>Unmute</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-[#F8F7F3]" aria-hidden="true" />
              <span>Sound On</span>
            </>
          )}
        </button>
      </div>

      <div
        className={`player-preroll-right absolute bottom-5 right-5 z-10 flex items-center gap-2 transition-opacity duration-300 ease-out ${
          showChrome ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          disabled={!canSkip}
          onClick={() => beginTransition(true)}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
            canSkip
              ? 'glass-gold cursor-pointer active:scale-95'
              : 'glass-player-hud text-[#CDD2E1] cursor-default'
          }`}
        >
          <span ref={skipLabelRef}>
            {canSkip ? 'Skip Intro' : `Skip in ${safeSkipAfter}s`}
          </span>
          {canSkip && <FastForward className="w-3.5 h-3.5 fill-current" aria-hidden="true" />}
        </button>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          className="p-2 rounded-xl glass-player-hud text-[#F8F7F3] hover:border-[#F8F7F3]/70 hover:text-[#F8F7F3] transition-colors cursor-pointer"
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

      {/* Slim bottom progress line — fades out smoothly ahead of the feature transition */}
      <div
        className={`absolute inset-x-0 bottom-0 h-[3px] bg-[#F8F7F3]/10 pointer-events-none transition-opacity duration-500 ease-out ${
          inClosingWindow ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div ref={progressBarRef} className="h-full w-0 bg-[#F8F7F3]/90" />
      </div>
    </motion.div>
  );
}
