export interface YouTubePlayerStateChangeEvent {
  data: number;
}

export interface YouTubePlayerInstance {
  destroy: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  getDuration: () => number;
  mute?: () => void;
  unMute?: () => void;
  isMuted?: () => boolean;
  setVolume?: (volume: number) => void;
}

export interface YouTubeNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      videoId: string;
      host?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (event: YouTubePlayerStateChangeEvent) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YouTubePlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
  loaded?: number;
  ready?: (callback: () => void) => void;
}

declare global {
  interface Window {
    YT?: YouTubeNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YouTubeNamespace> | null = null;
const SCRIPT_SRC = 'https://www.youtube.com/iframe_api';

function isYtPlayerReady(): boolean {
  return Boolean(
    window.YT &&
      typeof window.YT.Player === 'function' &&
      (window.YT.loaded === undefined || window.YT.loaded === 1)
  );
}

export function loadYouTubeIframeApi(): Promise<YouTubeNamespace> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('YouTube IFrame API requires a browser environment.'));
  }
  if (isYtPlayerReady() && window.YT) {
    return Promise.resolve(window.YT);
  }
  if (apiPromise) {
    return apiPromise;
  }

  apiPromise = new Promise<YouTubeNamespace>((resolve, reject) => {
    let settled = false;
    const prevCallback = window.onYouTubeIframeAPIReady;
    let pollId: number | null = null;
    let timeoutId: number | null = null;

    const cleanup = () => {
      if (pollId !== null) {
        window.clearInterval(pollId);
        pollId = null;
      }
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const finishResolve = () => {
      if (settled) return;
      if (!window.YT || typeof window.YT.Player !== 'function') return;
      settled = true;
      cleanup();
      resolve(window.YT);
    };

    const finishReject = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      apiPromise = null;
      reject(new Error(message));
    };

    const attachYtReady = () => {
      if (window.YT && typeof window.YT.ready === 'function') {
        try {
          window.YT.ready(() => {
            finishResolve();
          });
        } catch {
          // Polling fallback will still resolve when ready
        }
      }
    };

    timeoutId = window.setTimeout(() => {
      if (window.YT && typeof window.YT.Player === 'function') {
        finishResolve();
        return;
      }
      const failedScript = document.querySelector<HTMLScriptElement>(
        `script[src="${SCRIPT_SRC}"]`
      );
      if (failedScript && !window.YT) {
        failedScript.remove();
      }
      finishReject('Timed out loading YouTube player.');
    }, 10_000);

    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevCallback === 'function') {
        try {
          prevCallback();
        } catch {
          // Ignore unrelated listener errors
        }
      }
      if (window.YT && typeof window.YT.Player === 'function') {
        finishResolve();
      } else {
        attachYtReady();
      }
    };

    // Poll briefly in case callback fired before handler registration or was overwritten
    pollId = window.setInterval(() => {
      if (isYtPlayerReady()) {
        finishResolve();
      } else {
        attachYtReady();
      }
    }, 120);

    attachYtReady();

    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    if (existing && existing.dataset.ytFailed === '1') {
      existing.remove();
    }

    if (!document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`)) {
      const script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onerror = () => {
        script.dataset.ytFailed = '1';
        finishReject('Could not load YouTube player script.');
      };
      document.head.appendChild(script);
    }
  });

  return apiPromise;
}
