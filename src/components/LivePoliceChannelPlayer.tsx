import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize,
  Minimize,
  Play,
  Radio,
  RefreshCw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlayerFullscreen } from '../hooks/usePlayerFullscreen';
import type { LiveChannel } from '../types/admin';
import type { BodyCamVideo } from '../types/bodycam';
import { getPoliceChannelWallClockPlacement } from '../utils/liveChannels';
import {
  loadYouTubeIframeApi,
  type YouTubePlayerInstance,
} from '../utils/youtubeIframeApi';

interface LivePoliceChannelPlayerProps {
  channel: LiveChannel;
  videos: BodyCamVideo[];
}

interface PoliceYouTubePlayerProps {
  videoId: string;
  startSeconds: number;
  muted: boolean;
  onEnded: () => void;
  onError: () => void;
  onPlaying: () => void;
}

function PoliceYouTubePlayer({
  videoId,
  startSeconds,
  muted,
  onEnded,
  onError,
  onPlaying,
}: PoliceYouTubePlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const callbacksRef = useRef({ onEnded, onError, onPlaying });
  callbacksRef.current = { onEnded, onError, onPlaying };
  const startSecondsRef = useRef(startSeconds);
  startSecondsRef.current = startSeconds;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const [ready, setReady] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let tapTimer: number | null = null;
    let player: YouTubePlayerInstance | null = null;

    setReady(false);
    setNeedsTap(false);
    setApiError('');

    const innerTarget = document.createElement('div');
    innerTarget.className = 'w-full h-full';
    host.appendChild(innerTarget);

    void loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled) return;
        const playerVars: Record<string, string | number> = {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          enablejsapi: 1,
          iv_load_policy: 3,
        };
        if (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)) {
          playerVars.origin = window.location.origin;
        }
        player = new YT.Player(innerTarget, {
          videoId,
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          playerVars,
          events: {
            onReady: () => {
              if (cancelled || !player) return;
              try {
                const iframe = (
                  player as YouTubePlayerInstance & { getIframe?: () => HTMLIFrameElement }
                ).getIframe?.();
                if (iframe) {
                  iframe.setAttribute(
                    'allow',
                    'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
                  );
                  iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
                  iframe.setAttribute('allowfullscreen', 'true');
                }
              } catch {
                // Ignore iframe attribute errors
              }
              setReady(true);
              const start = Math.max(0, Math.floor(startSecondsRef.current));
              try {
                if (start > 3) player.seekTo(start, true);
              } catch {
                // Ignore seek errors before playback starts
              }
              try {
                player.playVideo();
                if (mutedRef.current) player.mute?.();
              } catch {
                // Ignore autoplay errors; tap prompt will appear
              }
              tapTimer = window.setTimeout(() => {
                if (cancelled || !player) return;
                let state = -1;
                try {
                  state = player.getPlayerState();
                } catch {
                  // Ignore state query errors
                }
                if (state !== 1 && state !== 3) {
                  setNeedsTap(true);
                }
              }, 2200);
            },
            onStateChange: (event) => {
              const ytState = window.YT?.PlayerState;
              if (!ytState) return;
              if (event.data === ytState.PLAYING) {
                setNeedsTap(false);
                callbacksRef.current.onPlaying();
              } else if (event.data === ytState.ENDED) {
                callbacksRef.current.onEnded();
              }
            },
            onError: () => {
              if (!cancelled) callbacksRef.current.onError();
            },
          },
        });
        playerRef.current = player;
      })
      .catch((err) => {
        if (!cancelled) {
          setApiError(err instanceof Error ? err.message : 'Unable to load the video player.');
        }
      });

    return () => {
      cancelled = true;
      if (tapTimer !== null) window.clearTimeout(tapTimer);
      try {
        player?.destroy();
      } catch {
        // Ignore destroy errors
      }
      if (playerRef.current === player) playerRef.current = null;
      while (host.firstChild) host.removeChild(host.firstChild);
    };
  }, [videoId]);

  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;
    try {
      if (muted) player.mute?.();
      else player.unMute?.();
    } catch {
      // Ignore volume errors
    }
  }, [muted, ready]);

  const handleTapToJoin = () => {
    const player = playerRef.current;
    if (!player) return;
    try {
      player.unMute?.();
      player.playVideo();
    } catch {
      // Ignore playback errors
    }
    setNeedsTap(false);
  };

  return (
    <>
      <div ref={hostRef} className="w-full h-full pointer-events-none" />
      {!ready && !apiError && (
        <div className="absolute inset-0 z-20 bg-black/80 flex flex-col items-center justify-center gap-3 text-center p-6">
          <span className="w-10 h-10 rounded-full border-2 border-[#F8F7F3] border-t-transparent animate-spin" />
          <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#CDD2E1]">
            Tuning in…
          </p>
        </div>
      )}
      {apiError && (
        <div className="absolute inset-0 z-20 bg-black/85 flex flex-col items-center justify-center gap-2 p-6 text-center">
          <ShieldAlert className="w-8 h-8 text-[#FF9AA6]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#F8F7F3]">Unable to play this channel</p>
          <p className="text-xs text-[#A9B0C4] max-w-sm leading-relaxed">{apiError}</p>
        </div>
      )}
      {needsTap && !apiError && (
        <div
          className="absolute inset-0 z-30 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center gap-3.5 cursor-pointer select-none"
          onClick={handleTapToJoin}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleTapToJoin();
          }}
        >
          <div className="w-16 h-16 rounded-full glass-gold flex items-center justify-center text-[#07080F] shadow-[0_0_30px_rgba(242,184,102,0.5)]">
            <Play className="w-8 h-8 fill-current translate-x-0.5" />
          </div>
          <div className="space-y-1">
            <p className="font-display text-lg font-bold text-[#F8F7F3]">Tap to Join Live Channel</p>
            <p className="text-xs text-[#CDD2E1] max-w-xs leading-relaxed">
              This channel is on air 24/7. Tap once to start playback with sound.
            </p>
          </div>
        </div>
      )}
    </>
  );
}

export function LivePoliceChannelPlayer({ channel, videos }: LivePoliceChannelPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { isFullscreen, isPseudoFullscreen, toggleFullscreen } = usePlayerFullscreen(containerRef);
  const [now, setNow] = useState(() => Date.now());
  const [muted, setMuted] = useState(false);
  const [fatalError, setFatalError] = useState(false);
  const [auto, setAuto] = useState<{
    wallIndex: number;
    index: number;
    startedAtMs: number;
    seq: number;
  } | null>(null);

  const errorStreakRef = useRef(0);
  const advanceRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    // Reset error streak / fatal state whenever the feed list changes
    errorStreakRef.current = 0;
    setFatalError(false);
    setAuto(null);
  }, [channel.id]);

  const wall = useMemo(
    () => getPoliceChannelWallClockPlacement(videos.length, now),
    [videos.length, now]
  );

  const activeAuto = auto && auto.wallIndex === wall.index ? auto : null;
  const activeIndex =
    videos.length > 0
      ? (activeAuto ? activeAuto.index : wall.index) % videos.length
      : 0;
  const activeStartMs = activeAuto ? activeAuto.startedAtMs : wall.slotStartMs;
  const currentVideo = videos[activeIndex] ?? null;
  const offsetSeconds = Math.max(0, Math.floor((now - activeStartMs) / 1000));

  const advance = useCallback(() => {
    if (videos.length === 0) return;
    const currentIndex = activeAuto ? activeAuto.index : wall.index;
    setAuto((prev) => ({
      wallIndex: wall.index,
      index: (currentIndex + 1) % videos.length,
      startedAtMs: Date.now(),
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, [activeAuto, videos.length, wall.index]);
  advanceRef.current = advance;

  const handleEnded = useCallback(() => {
    advanceRef.current();
  }, []);

  const handlePlaying = useCallback(() => {
    errorStreakRef.current = 0;
  }, []);

  const handleError = useCallback(() => {
    errorStreakRef.current += 1;
    if (errorStreakRef.current >= Math.min(Math.max(videos.length, 1), 8)) {
      setFatalError(true);
      return;
    }
    window.setTimeout(() => advanceRef.current(), 450);
  }, [videos.length]);

  const handleRetry = useCallback(() => {
    errorStreakRef.current = 0;
    setFatalError(false);
    setAuto((prev) => ({
      wallIndex: wall.index,
      index: wall.index,
      startedAtMs: Date.now(),
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, [wall.index]);

  const upcoming = useMemo(() => {
    if (videos.length <= 1) return [];
    const list: BodyCamVideo[] = [];
    for (let step = 1; step <= 6 && step < videos.length; step++) {
      const video = videos[(activeIndex + step) % videos.length];
      if (video) list.push(video);
    }
    return list;
  }, [activeIndex, videos]);

  const playerKey = currentVideo
    ? `${currentVideo.videoId}:${activeStartMs}:${activeAuto ? `auto${auto?.seq ?? 0}` : 'wall'}`
    : 'empty';

  return (
    <div className="space-y-5">
      <div
        ref={containerRef}
        className={`relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-[#F8F7F3]/15 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.9)] ${
          isPseudoFullscreen ? 'player-pseudo-fullscreen-box' : ''
        }`}
      >
        {currentVideo ? (
          <PoliceYouTubePlayer
            key={playerKey}
            videoId={currentVideo.videoId}
            startSeconds={offsetSeconds}
            muted={muted}
            onEnded={handleEnded}
            onError={handleError}
            onPlaying={handlePlaying}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center p-6">
            <ShieldAlert className="w-8 h-8 text-[#A9B0C4]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#F8F7F3]">No police clips available right now</p>
            <p className="text-xs text-[#A9B0C4]">Check back soon — the feed refreshes automatically.</p>
          </div>
        )}

        {/* Top-left live flag */}
        <div className="absolute top-3 left-3 z-10 inline-flex flex-wrap items-center gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FF3B4E]/85 border border-[#F8F7F3]/20 text-[#F8F7F3] text-[10px] font-mono font-bold uppercase tracking-[0.16em] shadow-lg">
            <span className="relative flex w-2 h-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full rounded-full bg-[#F8F7F3] opacity-70 animate-ping" />
              <span className="relative inline-flex rounded-full w-2 h-2 bg-[#F8F7F3]" />
            </span>
            24/7 Live
          </span>
          <span className="px-2.5 py-1.5 rounded-full bg-black/60 border border-[#F8F7F3]/15 text-[#F8F7F3] text-[10px] font-mono font-semibold uppercase tracking-[0.14em] backdrop-blur-md">
            {channel.name}
          </span>
        </div>

        {/* Bottom info bar */}
        {currentVideo && (
          <div className="absolute inset-x-0 bottom-0 z-10 px-3 sm:px-4 pb-3 sm:pb-4 pt-10 bg-gradient-to-t from-black/90 via-black/55 to-transparent flex items-end justify-between gap-3">
            <div className="min-w-0 pointer-events-none">
              <p className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#E2B857]">
                <Radio className="w-3 h-3" aria-hidden="true" />
                Now Playing
              </p>
              <p className="font-display text-sm sm:text-base font-bold text-[#F8F7F3] truncate">
                {currentVideo.title}
              </p>
              <p className="text-[11px] text-[#CDD2E1] truncate">
                {currentVideo.channelName}
                {currentVideo.agency && currentVideo.agency !== 'Unspecified Agency'
                  ? ` · ${currentVideo.agency}`
                  : ''}
                {currentVideo.discretionRequired ? ' · Viewer discretion advised' : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMuted((prev) => !prev)}
                aria-label={muted ? 'Unmute live channel' : 'Mute live channel'}
                className="w-9 h-9 rounded-xl bg-black/60 border border-[#F8F7F3]/20 hover:border-[#F8F7F3]/60 text-[#F8F7F3] inline-flex items-center justify-center cursor-pointer backdrop-blur-md transition-colors"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="w-9 h-9 rounded-xl bg-black/60 border border-[#F8F7F3]/20 hover:border-[#F8F7F3]/60 text-[#F8F7F3] inline-flex items-center justify-center cursor-pointer backdrop-blur-md transition-colors"
              >
                {isFullscreen ? (
                  <Minimize className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Maximize className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        )}

        {fatalError && (
          <div className="absolute inset-0 z-40 bg-black/90 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <ShieldAlert className="w-9 h-9 text-[#FF9AA6]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#F8F7F3]">
              Unable to play this live channel right now
            </p>
            <p className="text-xs text-[#A9B0C4] max-w-sm leading-relaxed">
              The police clips for this channel could not be embedded. Try again or pick another
              channel.
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="px-4 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retry Channel</span>
            </button>
          </div>
        )}
      </div>

      {upcoming.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-[#A9B0C4]">
              Up Next on {channel.name}
            </p>
            <p className="text-[11px] font-mono text-[#7E8599] tabular-nums">
              {videos.length} clips in rotation
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {upcoming.map((video) => (
              <div
                key={video.videoId}
                className="flex items-center gap-3 rounded-xl glass-control border border-[#F8F7F3]/10 p-2.5 min-w-0"
              >
                {video.thumbnailUrl ? (
                  <img
                    src={video.thumbnailUrl}
                    alt=""
                    loading="lazy"
                    className="w-20 h-12 object-cover rounded-lg border border-[#F8F7F3]/10 shrink-0 bg-black/40"
                  />
                ) : (
                  <span className="w-20 h-12 rounded-lg border border-[#F8F7F3]/10 shrink-0 bg-[#F8F7F3]/[0.05] flex items-center justify-center">
                    <ShieldAlert className="w-4 h-4 text-[#7E8599]" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs font-semibold text-[#F8F7F3] truncate">{video.title}</p>
                  <p className="text-[11px] text-[#A9B0C4] truncate">
                    {video.channelName}
                    {video.region ? ` · ${video.region}` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
