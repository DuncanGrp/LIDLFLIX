import { RefObject, useCallback, useEffect, useRef, useState } from 'react';

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
};

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type IosVideoElement = HTMLVideoElement & {
  webkitSupportsFullscreen?: boolean;
  webkitDisplayingFullscreen?: boolean;
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
};

interface ScreenOrientationWithLock {
  lock?: (orientation: string) => Promise<void>;
  unlock?: () => void;
}

export interface UsePlayerFullscreenOptions {
  /**
   * Optional direct <video> element ref. When `preferNativeVideoFullscreen` is true
   * and the browser does not support container fullscreen (i.e., iPhone Safari/WebKit),
   * tries iOS native AVPlayer fullscreen (`webkitEnterFullscreen`) before falling back
   * to full-viewport pseudo-fullscreen.
   */
  videoRef?: RefObject<HTMLVideoElement | null>;
  preferNativeVideoFullscreen?: boolean;
}

export interface UsePlayerFullscreenResult {
  isFullscreen: boolean;
  isNativeFullscreen: boolean;
  isPseudoFullscreen: boolean;
  enterFullscreen: () => void;
  exitFullscreen: () => void;
  toggleFullscreen: () => void;
}

const PSEUDO_FS_ROOT_CLASS = 'player-pseudo-fullscreen';

function getNativeFullscreenElement(): Element | null {
  const doc = document as FullscreenDocument;
  return document.fullscreenElement || doc.webkitFullscreenElement || null;
}

function canUseNativeContainerFullscreen(target: FullscreenElement): boolean {
  const doc = document as FullscreenDocument;
  const enabledFlag =
    typeof document.fullscreenEnabled === 'boolean'
      ? document.fullscreenEnabled
      : typeof doc.webkitFullscreenEnabled === 'boolean'
        ? doc.webkitFullscreenEnabled
        : true;
  if (!enabledFlag) return false;
  return Boolean(target.requestFullscreen || target.webkitRequestFullscreen);
}

export function usePlayerFullscreen(
  containerRef: RefObject<HTMLElement | null>,
  options: UsePlayerFullscreenOptions = {}
): UsePlayerFullscreenResult {
  const { videoRef, preferNativeVideoFullscreen = false } = options;

  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isVideoFullscreen, setIsVideoFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const savedScrollYRef = useRef<number>(0);

  const isFullscreen = isNativeFullscreen || isVideoFullscreen || isPseudoFullscreen;

  const enterPseudoFullscreen = useCallback(() => {
    savedScrollYRef.current = window.scrollY || window.pageYOffset || 0;
    setIsPseudoFullscreen(true);
    try {
      const orientation = (window.screen as Screen & { orientation?: ScreenOrientationWithLock })
        ?.orientation;
      void orientation?.lock?.('landscape')?.catch(() => undefined);
    } catch {
      // Screen orientation lock is unsupported on iOS Safari — safe to ignore
    }
  }, []);

  const exitPseudoFullscreen = useCallback(() => {
    setIsPseudoFullscreen(false);
    try {
      const orientation = (window.screen as Screen & { orientation?: ScreenOrientationWithLock })
        ?.orientation;
      orientation?.unlock?.();
    } catch {
      // Ignore orientation unlock errors
    }
  }, []);

  // Sync native container fullscreen state (Desktop, Android, iPadOS)
  useEffect(() => {
    const syncNativeFs = () => {
      const fsEl = getNativeFullscreenElement();
      const target = containerRef.current;
      const active = Boolean(fsEl && target && (fsEl === target || target.contains(fsEl)));
      setIsNativeFullscreen(active);
      if (active) {
        setIsPseudoFullscreen(false);
      }
    };

    syncNativeFs();
    document.addEventListener('fullscreenchange', syncNativeFs);
    document.addEventListener('webkitfullscreenchange', syncNativeFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncNativeFs);
      document.removeEventListener('webkitfullscreenchange', syncNativeFs);
    };
  }, [containerRef]);

  // Sync iOS native <video> AVPlayer fullscreen state when a videoRef is wired
  useEffect(() => {
    const video = videoRef?.current as IosVideoElement | null | undefined;
    if (!video) return;

    const onBegin = () => {
      setIsVideoFullscreen(true);
      setIsPseudoFullscreen(false);
    };
    const onEnd = () => {
      setIsVideoFullscreen(false);
    };

    video.addEventListener('webkitbeginfullscreen', onBegin);
    video.addEventListener('webkitendfullscreen', onEnd);
    return () => {
      video.removeEventListener('webkitbeginfullscreen', onBegin);
      video.removeEventListener('webkitendfullscreen', onEnd);
    };
  }, [videoRef, preferNativeVideoFullscreen]);

  // Manage root class, scroll lock, and Escape key for full-viewport pseudo-fullscreen
  useEffect(() => {
    if (!isPseudoFullscreen) return;

    const htmlEl = document.documentElement;
    htmlEl.classList.add(PSEUDO_FS_ROOT_CLASS);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        exitPseudoFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      htmlEl.classList.remove(PSEUDO_FS_ROOT_CLASS);
      window.removeEventListener('keydown', onKeyDown);
      try {
        const orientation = (window.screen as Screen & { orientation?: ScreenOrientationWithLock })
          ?.orientation;
        orientation?.unlock?.();
      } catch {
        // Ignore orientation unlock errors
      }
      if (savedScrollYRef.current > 0) {
        window.scrollTo(0, savedScrollYRef.current);
      }
    };
  }, [exitPseudoFullscreen, isPseudoFullscreen]);

  const enterFullscreen = useCallback(() => {
    const target = containerRef.current as FullscreenElement | null;
    if (!target) return;

    // 1. Standard / WebKit container fullscreen (Desktop, Android, iPadOS)
    if (canUseNativeContainerFullscreen(target)) {
      try {
        if (target.requestFullscreen) {
          const maybePromise = target.requestFullscreen();
          if (maybePromise && typeof maybePromise.catch === 'function') {
            void maybePromise.catch(() => {
              enterPseudoFullscreen();
            });
          }
          return;
        }
        if (target.webkitRequestFullscreen) {
          const maybePromise = target.webkitRequestFullscreen();
          if (maybePromise && typeof maybePromise.catch === 'function') {
            void maybePromise.catch(() => {
              enterPseudoFullscreen();
            });
          }
          return;
        }
      } catch {
        // Fall through to iOS video or pseudo-fullscreen
      }
    }

    // 2. Native iOS <video> AVPlayer fullscreen for direct standalone video playback on iPhone
    if (preferNativeVideoFullscreen) {
      const video = videoRef?.current as IosVideoElement | null | undefined;
      if (
        video &&
        typeof video.webkitEnterFullscreen === 'function' &&
        video.readyState >= 1
      ) {
        try {
          video.webkitEnterFullscreen();
          return;
        } catch {
          // Fall back cleanly to full-viewport pseudo-fullscreen
        }
      }
    }

    // 3. Universal iPhone / iOS full-viewport fallback (works for iframes, overlays, and videos)
    enterPseudoFullscreen();
  }, [containerRef, enterPseudoFullscreen, preferNativeVideoFullscreen, videoRef]);

  const exitFullscreen = useCallback(() => {
    const doc = document as FullscreenDocument;
    if (getNativeFullscreenElement()) {
      try {
        if (document.exitFullscreen) {
          void document.exitFullscreen().catch(() => undefined);
        } else {
          void doc.webkitExitFullscreen?.();
        }
      } catch {
        // Ignore native exit errors
      }
    }

    const video = videoRef?.current as IosVideoElement | null | undefined;
    if (video?.webkitDisplayingFullscreen && typeof video.webkitExitFullscreen === 'function') {
      try {
        video.webkitExitFullscreen();
      } catch {
        // Ignore iOS video exit errors
      }
    }

    if (isPseudoFullscreen) {
      exitPseudoFullscreen();
    }
  }, [exitPseudoFullscreen, isPseudoFullscreen, videoRef]);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [enterFullscreen, exitFullscreen, isFullscreen]);

  return {
    isFullscreen,
    isNativeFullscreen,
    isPseudoFullscreen,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
