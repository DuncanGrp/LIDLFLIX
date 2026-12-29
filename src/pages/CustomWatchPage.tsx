import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Film, Flag, Maximize, Minimize, Play, Tv } from 'lucide-react';
import { CommentsSection } from '../components/CommentsSection';
import { LidlflixPlayerControls, PlayerTrackOption } from '../components/LidlflixPlayerControls';
import { PreRollIntroPlayer } from '../components/PreRollIntroPlayer';
import { ReportStreamModal } from '../components/ReportStreamModal';
import { useAdmin } from '../context/AdminContext';
import { usePresence } from '../context/PresenceContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { usePlayerFullscreen } from '../hooks/usePlayerFullscreen';
import { useWatchTimeTracker } from '../hooks/useWatchTimeTracker';
import { recordMediaWatchInFirestore } from '../services/firebaseAdmin';
import { getTmdbBackdropUrl, getTmdbPosterUrl } from '../services/tmdb';
import { sanitizeIntroVideoUrlOrEmpty } from '../utils/introVideo';
import { getLiveElapsedSeconds } from '../utils/liveRoom';

interface CustomWatchPageProps {
  customId: string;
  onBack: () => void;
  livePlayback?: { startsAtMs: number; endsAtMs?: number };
}

interface NativeAudioTrack {
  id: string;
  label?: string;
  language?: string;
  enabled: boolean;
}

interface NativeAudioTrackList {
  length: number;
  [index: number]: NativeAudioTrack;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

function getSafeHttpsUrl(raw?: string): string {
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : '';
  } catch {
    return '';
  }
}

function convertSrtToVtt(raw: string): string {
  const normalized = raw.replace(/\r+/g, '').trim();
  const converted = normalized.replace(
    /(\d{2}:\d{2}:\d{2}),(\d{3})/g,
    '$1.$2'
  );
  return `WEBVTT\n\n${converted}\n`;
}

export function CustomWatchPage({ customId, onBack, livePlayback }: CustomWatchPageProps) {
  const { customCatalogLoaded, getCustomItemById } = useAdmin();
  const { setWatchingActivity } = usePresence();
  const { siteConfig } = useSiteConfig();
  const item = getCustomItemById(customId);

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const recordedCustomIdRef = useRef<string>('');
  const isLiveRoom = Boolean(livePlayback);
  const livePlaybackRef = useRef(livePlayback);
  livePlaybackRef.current = livePlayback;

  const [showReportModal, setShowReportModal] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [videoError, setVideoError] = useState(false);
  const [introDismissed, setIntroDismissed] = useState(false);
  const [liveNeedsGesture, setLiveNeedsGesture] = useState(false);

  const [subtitleTracks, setSubtitleTracks] = useState<PlayerTrackOption[]>([
    { id: 'off', label: 'Off' },
  ]);
  const [selectedSubtitleId, setSelectedSubtitleId] = useState('off');
  const [uploadedTrackUrl, setUploadedTrackUrl] = useState<string | null>(null);
  const [uploadedTrackLabel, setUploadedTrackLabel] = useState('Custom Subtitles');

  const [audioTracks, setAudioTracks] = useState<PlayerTrackOption[]>([]);
  const [selectedAudioId, setSelectedAudioId] = useState('default');
  useWatchTimeTracker(isPlaying);

  const safeStreamUrl = useMemo(
    () => getSafeHttpsUrl(item?.streamUrl),
    [item?.streamUrl]
  );

  const isDirectVideo = useMemo(() => {
    if (!safeStreamUrl) return false;
    try {
      const parsed = new URL(safeStreamUrl);
      return /\.(mp4|webm|m4v|ogg)(\?|$)/i.test(parsed.pathname);
    } catch {
      return false;
    }
  }, [safeStreamUrl]);

  const [completedPreRollKey, setCompletedPreRollKey] = useState('');
  const [directVideoReady, setDirectVideoReady] = useState(false);
  const directAudioRampRafRef = useRef<number | null>(null);
  const preRollHandoffStartedRef = useRef(false);

  const safePreRollUrl = useMemo(
    () =>
      siteConfig.introEnabled
        ? sanitizeIntroVideoUrlOrEmpty(siteConfig.introVideoUrl, 500)
        : '',
    [siteConfig.introEnabled, siteConfig.introVideoUrl]
  );
  const preRollKey = `custom_${customId}`;
  const showPreRoll = !isLiveRoom && Boolean(safePreRollUrl && completedPreRollKey !== preRollKey);

  const {
    isFullscreen,
    isPseudoFullscreen,
    toggleFullscreen: handleFullscreen,
    exitFullscreen,
  } = usePlayerFullscreen(playerContainerRef, {
    videoRef,
    preferNativeVideoFullscreen: isDirectVideo && !showPreRoll,
  });

  const handlePreRollHandoff = useCallback(() => {
    if (preRollHandoffStartedRef.current) return;
    preRollHandoffStartedRef.current = true;
    if (!isDirectVideo) return;
    const video = videoRef.current;
    if (!video) return;

    const targetVol = muted ? 0 : Math.max(0.05, volume || 1);
    try {
      video.muted = targetVol === 0;
      video.volume = 0;
    } catch {
      // Ignore read-only volume on iOS Safari
    }

    void video.play().catch(() => undefined);

    if (targetVol <= 0) return;
    if (directAudioRampRafRef.current !== null) {
      window.cancelAnimationFrame(directAudioRampRafRef.current);
    }
    const startAt = performance.now();
    const rampMs = 720;
    const step = (now: number) => {
      const t = Math.min(1, (now - startAt) / rampMs);
      const eased = 1 - Math.pow(1 - t, 2);
      try {
        if (videoRef.current) {
          videoRef.current.volume = Math.min(1, Math.max(0, targetVol * eased));
        }
      } catch {
        directAudioRampRafRef.current = null;
        return;
      }
      if (t < 1) {
        directAudioRampRafRef.current = window.requestAnimationFrame(step);
      } else {
        directAudioRampRafRef.current = null;
      }
    };
    directAudioRampRafRef.current = window.requestAnimationFrame(step);
  }, [isDirectVideo, muted, volume]);

  const handlePreRollComplete = useCallback(() => {
    setCompletedPreRollKey(preRollKey);
    if (isDirectVideo && videoRef.current?.paused) {
      void videoRef.current.play().catch(() => undefined);
    }
  }, [isDirectVideo, preRollKey]);

  useEffect(() => {
    preRollHandoffStartedRef.current = false;
    setDirectVideoReady(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackRate(1);
    setVideoError(false);
    setIntroDismissed(false);
    setLiveNeedsGesture(false);
    setSelectedSubtitleId('off');
    setSelectedAudioId('default');
    return () => {
      if (directAudioRampRafRef.current !== null) {
        window.cancelAnimationFrame(directAudioRampRafRef.current);
        directAudioRampRafRef.current = null;
      }
    };
  }, [safeStreamUrl]);

  useEffect(() => {
    if (!item) return;
    if (recordedCustomIdRef.current !== item.id) {
      recordedCustomIdRef.current = item.id;
      void recordMediaWatchInFirestore({
        mediaType: item.mediaType,
        customId: item.id,
        title: item.title,
        posterPath: item.posterUrl,
        backdropPath: item.backdropUrl,
        releaseYear: item.year,
        voteAverage: item.voteAverage,
      });
    }
    setWatchingActivity({
      mediaType: item.mediaType,
      customId: item.id,
      title: item.title,
    });
    return () => {
      setWatchingActivity(null);
    };
  }, [item, setWatchingActivity]);

  useEffect(() => {
    return () => {
      if (uploadedTrackUrl) {
        URL.revokeObjectURL(uploadedTrackUrl);
      }
    };
  }, [uploadedTrackUrl]);

  const syncNativeTracks = useCallback(() => {
    const video = videoRef.current as (HTMLVideoElement & {
      audioTracks?: NativeAudioTrackList;
    }) | null;
    if (!video) return;

    const nextSubs: PlayerTrackOption[] = [{ id: 'off', label: 'Off' }];
    let activeSub = 'off';
    const textList = video.textTracks;
    for (let i = 0; i < textList.length; i++) {
      const tr = textList[i];
      const label = tr.label || tr.language || `Track ${i + 1}`;
      nextSubs.push({ id: String(i), label });
      if (tr.mode === 'showing') {
        activeSub = String(i);
      }
    }
    setSubtitleTracks(nextSubs);
    setSelectedSubtitleId(activeSub);

    const audioList = video.audioTracks;
    if (audioList && audioList.length > 0) {
      const nextAudio: PlayerTrackOption[] = [];
      let activeAudio = '0';
      for (let i = 0; i < audioList.length; i++) {
        const at = audioList[i];
        const label = at.label || at.language || `Audio Track ${i + 1}`;
        nextAudio.push({ id: String(i), label });
        if (at.enabled) {
          activeAudio = String(i);
        }
      }
      setAudioTracks(nextAudio);
      setSelectedAudioId(activeAudio);
    } else {
      setAudioTracks([]);
    }
  }, []);

  const handleTogglePlayPause = useCallback(() => {
    if (isLiveRoom) return;
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      void video.play().catch(() => {
        // Autoplay or playback failure handled by state/error events
      });
    } else {
      video.pause();
    }
  }, [isLiveRoom]);

  const handleSeekTo = useCallback((seconds: number) => {
    if (isLiveRoom) return;
    const video = videoRef.current;
    if (!video) return;
    const maxDur = Number.isFinite(video.duration) ? video.duration : seconds;
    const clamped = Math.max(0, Math.min(maxDur, seconds));
    video.currentTime = clamped;
    setCurrentTime(clamped);
  }, [isLiveRoom]);

  const handleVolumeChange = useCallback((nextVol: number) => {
    const video = videoRef.current;
    if (video) {
      video.volume = nextVol;
      video.muted = nextVol === 0;
    }
    setVolume(nextVol);
    setMuted(nextVol === 0);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextVol = muted || volume === 0 ? 1 : 0;
    handleVolumeChange(nextVol);
  }, [handleVolumeChange, muted, volume]);

  const handleChangePlaybackRate = useCallback((rate: number) => {
    if (isLiveRoom) return;
    const video = videoRef.current;
    if (video) {
      video.playbackRate = rate;
    }
    setPlaybackRate(rate);
  }, [isLiveRoom]);

  // Keep custom live streams pinned to the shared wall-clock timeline
  useEffect(() => {
    if (!isLiveRoom || !isDirectVideo || showPreRoll || !safeStreamUrl || liveNeedsGesture) return;
    const syncToLiveClock = (forceSeek: boolean) => {
      const video = videoRef.current;
      const live = livePlaybackRef.current;
      if (!video || !live || !(live.startsAtMs > 0)) return;
      const target = getLiveElapsedSeconds(live.startsAtMs, Date.now());
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      if (dur > 0 && target >= dur - 1) return;
      const drift = Math.abs(video.currentTime - target);
      if (forceSeek || drift > 3) {
        try {
          video.currentTime = target;
          setCurrentTime(target);
        } catch {
          // Ignore seek errors before metadata is ready
        }
      }
      if (video.paused) {
        void video.play().catch(() => setLiveNeedsGesture(true));
      }
    };
    syncToLiveClock(true);
    const interval = window.setInterval(() => syncToLiveClock(false), 3000);
    return () => window.clearInterval(interval);
  }, [isDirectVideo, isLiveRoom, liveNeedsGesture, safeStreamUrl, showPreRoll]);

  const handleLiveTapToJoin = useCallback(() => {
    const video = videoRef.current;
    const live = livePlaybackRef.current;
    if (!video || !live || !(live.startsAtMs > 0)) return;
    const target = getLiveElapsedSeconds(live.startsAtMs, Date.now());
    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const clampedTarget = dur > 0 ? Math.min(target, Math.max(0, dur - 1)) : target;
    try {
      video.currentTime = clampedTarget;
      setCurrentTime(clampedTarget);
    } catch {
      // Ignore seek errors
    }
    void video
      .play()
      .then(() => setLiveNeedsGesture(false))
      .catch(() => undefined);
  }, []);

  const handleSelectSubtitle = useCallback((id: string) => {
    const video = videoRef.current;
    if (!video) return;
    const tracks = video.textTracks;
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].mode = String(i) === id ? 'showing' : 'disabled';
    }
    setSelectedSubtitleId(id);
  }, []);

  const handleUploadSubtitleFile = useCallback(
    async (file: File) => {
      const text = await file.text();
      const vttContent = file.name.toLowerCase().endsWith('.srt')
        ? convertSrtToVtt(text)
        : text.startsWith('WEBVTT')
          ? text
          : `WEBVTT\n\n${text}`;
      const blob = new Blob([vttContent], { type: 'text/vtt' });
      const nextUrl = URL.createObjectURL(blob);
      setUploadedTrackUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return nextUrl;
      });
      setUploadedTrackLabel(file.name.replace(/\.(vtt|srt)$/i, '') || 'Loaded Subtitles');
      window.setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        const tracks = video.textTracks;
        const targetIdx = tracks.length - 1;
        for (let i = 0; i < tracks.length; i++) {
          tracks[i].mode = i === targetIdx ? 'showing' : 'disabled';
        }
        syncNativeTracks();
        if (targetIdx >= 0) {
          setSelectedSubtitleId(String(targetIdx));
        }
      }, 60);
    },
    [syncNativeTracks]
  );

  const handleSelectAudio = useCallback((id: string) => {
    const video = videoRef.current as (HTMLVideoElement & {
      audioTracks?: NativeAudioTrackList;
    }) | null;
    if (!video?.audioTracks) return;
    for (let i = 0; i < video.audioTracks.length; i++) {
      video.audioTracks[i].enabled = String(i) === id;
    }
    setSelectedAudioId(id);
  }, []);

  useEffect(() => {
    if (!isDirectVideo || showPreRoll) return;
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

      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handleTogglePlayPause();
      } else if (e.key === 'ArrowLeft' && duration > 0) {
        e.preventDefault();
        handleSeekTo(Math.max(0, currentTime - 10));
      } else if (e.key === 'ArrowRight' && duration > 0) {
        e.preventDefault();
        handleSeekTo(Math.min(duration, currentTime + 10));
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        handleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentTime,
    duration,
    handleFullscreen,
    handleSeekTo,
    handleToggleMute,
    handleTogglePlayPause,
    isDirectVideo,
    showPreRoll,
  ]);

  if (!customCatalogLoaded) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-10">
        <div className="aspect-video rounded-2xl glass-surface animate-pulse" />
      </div>
    );
  }

  if (!item || !safeStreamUrl) {
    return (
      <div className="max-w-xl mx-auto px-6 py-20 text-center space-y-4">
        <div className="glass-elevated !border-[#E61E2A]/45 rounded-3xl p-8 space-y-4">
          <AlertTriangle className="w-10 h-10 text-[#E61E2A] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#FFFFFF]">Stream Unavailable</h1>
          <p className="text-sm text-[#D2D2D2]">
            This custom title could not be found or its stream link is unavailable.
          </p>
          <button
            type="button"
            onClick={onBack}
            className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold cursor-pointer"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const poster = getTmdbBackdropUrl(item.backdropUrl || item.posterUrl, 'w1280') ||
    getTmdbPosterUrl(item.posterUrl, 'w780');

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-6 pb-20 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl glass-control text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#FFFFFF]" />
          <span>Back to Browse</span>
        </button>

        <div className="flex items-center gap-2">
          {!isDirectVideo && (
            <button
              type="button"
              onClick={handleFullscreen}
              className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/80 text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {isFullscreen ? (
                <Minimize className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
              ) : (
                <Maximize className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
              )}
              <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#E61E2A]/70 text-[#FCA5A5] hover:text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Report Issue</span>
          </button>
        </div>
      </div>

      <div
        ref={playerContainerRef}
        className={`relative aspect-video w-full rounded-2xl overflow-hidden bg-black/95 border border-[#FFFFFF]/20 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] ${
          isPseudoFullscreen ? 'player-pseudo-fullscreen-box' : ''
        }`}
      >
        {showPreRoll && (
          <PreRollIntroPlayer
            key={preRollKey}
            src={safePreRollUrl}
            skipAfterSeconds={siteConfig.introSkipAfterSeconds ?? 5}
            isFullscreen={isFullscreen}
            targetReady={isDirectVideo ? directVideoReady : true}
            leadOutSeconds={0.95}
            onToggleFullscreen={handleFullscreen}
            onBeforeComplete={handlePreRollHandoff}
            onComplete={handlePreRollComplete}
          />
        )}
        {isDirectVideo ? (
          <>
            <video
              ref={videoRef}
              src={safeStreamUrl}
              poster={poster || undefined}
              playsInline
              loop={isLiveRoom}
              preload="auto"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onLoadedData={() => setDirectVideoReady(true)}
              onCanPlay={() => setDirectVideoReady(true)}
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setDuration(dur);
                syncNativeTracks();
                const live = livePlaybackRef.current;
                if (live && live.startsAtMs > 0) {
                  const target = getLiveElapsedSeconds(live.startsAtMs, Date.now());
                  const clampedTarget =
                    Number.isFinite(dur) && dur > 0
                      ? Math.min(Math.max(0, target), Math.max(0, dur - 1))
                      : Math.max(0, target);
                  try {
                    e.currentTarget.currentTime = clampedTarget;
                    setCurrentTime(clampedTarget);
                  } catch {
                    // Ignore seek errors
                  }
                  void e.currentTarget.play().catch(() => setLiveNeedsGesture(true));
                }
              }}
              onTimeUpdate={(e) => {
                setCurrentTime(e.currentTarget.currentTime);
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setDuration(dur);
              }}
              onVolumeChange={(e) => {
                setVolume(e.currentTarget.volume);
                setMuted(e.currentTarget.muted);
              }}
              onError={() => {
                setIsPlaying(false);
                setVideoError(true);
              }}
              className="w-full h-full bg-black pointer-events-none select-none"
            >
              {uploadedTrackUrl && (
                <track
                  kind="subtitles"
                  label={uploadedTrackLabel}
                  src={uploadedTrackUrl}
                  default
                />
              )}
            </video>

            {videoError ? (
              <div className="absolute inset-0 z-20 bg-[#0F0F0F]/88 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center gap-3">
                <AlertTriangle className="w-10 h-10 text-[#E61E2A]" />
                <p className="text-sm text-[#D2D2D2]">
                  Unable to load this video stream. Check the stream URL in the admin dashboard.
                </p>
                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  className="px-4 py-2 rounded-xl glass-control hover:!border-[#E61E2A]/70 text-[#FCA5A5] hover:text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Report Stream</span>
                </button>
              </div>
            ) : !showPreRoll ? (
              <LidlflixPlayerControls
                title={item.title}
                subtitle={item.year || undefined}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={duration}
                volume={volume}
                muted={muted}
                isFullscreen={isFullscreen}
                controlsLocked={isLiveRoom}
                startQuiet={Boolean(safePreRollUrl && completedPreRollKey === preRollKey)}
                onTogglePlayPause={handleTogglePlayPause}
                onSeekTo={handleSeekTo}
                onVolumeChange={handleVolumeChange}
                onToggleMute={handleToggleMute}
                onToggleFullscreen={handleFullscreen}
                subtitleOptions={subtitleTracks}
                selectedSubtitleId={selectedSubtitleId}
                onSelectSubtitle={handleSelectSubtitle}
                onUploadSubtitleFile={(file) => void handleUploadSubtitleFile(file)}
                audioOptions={audioTracks}
                selectedAudioId={selectedAudioId}
                onSelectAudio={handleSelectAudio}
                audioEmptyNote="This video file uses a single default audio track."
                playbackRate={playbackRate}
                onChangePlaybackRate={handleChangePlaybackRate}
                activeSkipSegment={
                  item.mediaType === 'tv' &&
                  !introDismissed &&
                  currentTime >= 1 &&
                  currentTime < 150 &&
                  duration > 240
                    ? {
                        type: 'intro',
                        label: 'Skip Intro (+85s)',
                        startSeconds: currentTime,
                        endSeconds: Math.min(duration - 10, currentTime + 85),
                        isApproximate: true,
                      }
                    : null
                }
                onSkipSegment={() => {
                  setIntroDismissed(true);
                  handleSeekTo(Math.min(duration - 10, currentTime + 85));
                }}
                onDismissSkipSegment={() => setIntroDismissed(true)}
              />
            ) : null}

            {isLiveRoom && !showPreRoll && liveNeedsGesture && !videoError && (
              <div
                className="absolute inset-0 z-30 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center gap-3.5 cursor-pointer select-none"
                onClick={handleLiveTapToJoin}
              >
                <div className="w-16 h-16 rounded-full glass-gold flex items-center justify-center text-[#141414] shadow-[0_0_30px_rgba(242,184,102,0.5)] transition-transform hover:scale-105 active:scale-95">
                  <Play className="w-8 h-8 fill-current translate-x-0.5" />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-lg font-bold text-[#FFFFFF]">Tap to Join Live Screening</p>
                  <p className="text-xs text-[#D2D2D2] max-w-xs leading-relaxed">
                    The public screening is live. Tap once to jump in at the live moment in sync.
                  </p>
                </div>
              </div>
            )}
          </>
        ) : !showPreRoll ? (
          <>
            <iframe
              src={safeStreamUrl}
              title={`LIDLFLIX Player — ${item.title}`}
              className="w-full h-full border-0"
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
            {isPseudoFullscreen && (
              <button
                type="button"
                onClick={exitFullscreen}
                className="absolute top-3 right-3 player-floating-exit-fs z-30 px-3 py-1.5 rounded-xl glass-player-hud text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                aria-label="Exit Fullscreen"
              >
                <Minimize className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                <span>Exit Fullscreen</span>
              </button>
            )}
          </>
        ) : null}
      </div>

      {isLiveRoom && !isDirectVideo && (
        <p className="text-xs text-[#B3B3B3] leading-relaxed">
          This live title uses an embedded player: press play inside the frame to watch the public
          screening in sync with everyone else.
        </p>
      )}

      <section className="glass-surface rounded-2xl p-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#B3B3B3] tabular-nums">
          <span className="inline-flex items-center gap-1 text-[#FFFFFF] font-semibold">
            {item.mediaType === 'tv' ? (
              <Tv className="w-3.5 h-3.5" />
            ) : (
              <Film className="w-3.5 h-3.5" />
            )}
            <span>{item.mediaType === 'tv' ? 'TV Show' : 'Movie'}</span>
          </span>
          {item.year && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.year}</span>
            </>
          )}
          {item.genre && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.genre}</span>
            </>
          )}
          {item.voteAverage > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>★ {item.voteAverage.toFixed(1)}</span>
            </>
          )}
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#FFFFFF]">{item.title}</h1>

        {item.overview && (
          <p className="text-sm sm:text-[15px] text-[#D2D2D2] leading-relaxed max-w-4xl">
            {item.overview}
          </p>
        )}
      </section>

      <CommentsSection
        targetKey={item.id.startsWith('custom_') ? item.id : `custom_${item.id}`}
        title={item.title}
        mediaType={item.mediaType}
      />

      <ReportStreamModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        mediaType={item.mediaType}
        customId={item.id}
        title={item.title}
        serverId="custom-stream"
      />
    </div>
  );
}
