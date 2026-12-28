import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Maximize,
  Minimize,
  Play,
  Plus,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { BodyCamCard, formatBodyCamDate } from '../components/BodyCamCard';
import { PreRollIntroPlayer } from '../components/PreRollIntroPlayer';
import { WatchTogetherPanel } from '../components/WatchTogetherPanel';
import type { WatchPartyTitleSelection } from '../components/WatchPartyTitleFinder';
import { useBodyCams } from '../context/BodyCamsContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useWatchParty } from '../context/WatchPartyContext';
import { usePlayerFullscreen } from '../hooks/usePlayerFullscreen';
import { useWatchTimeTracker } from '../hooks/useWatchTimeTracker';
import { YOUTUBE_VIDEO_ID_REGEX } from '../types/bodycam';
import type { MediaKind } from '../types/tmdb';
import type { WatchPartyRoomState } from '../types/watchParty';
import { sanitizeIntroVideoUrlOrEmpty } from '../utils/introVideo';
import {
  loadYouTubeIframeApi,
  type YouTubePlayerInstance,
} from '../utils/youtubeIframeApi';

interface BodyCamWatchPageProps {
  videoId: string;
  onBack: () => void;
  onSelectVideo: (videoId: string) => void;
  onSwitchToWatch: (
    mediaType: MediaKind,
    tmdbId: number,
    season?: number,
    episode?: number,
    replaceUrl?: boolean
  ) => void;
}

const QUICK_MOBILE_EMOJIS = ['❤️', '🔥', '😂', '🍿'] as const;

export function BodyCamWatchPage({
  videoId,
  onBack,
  onSelectVideo,
  onSwitchToWatch,
}: BodyCamWatchPageProps) {
  const { videos, loading, getVideoById } = useBodyCams();
  const { siteConfig } = useSiteConfig();
  const {
    room,
    isHost,
    connectionStatus,
    playbackSignal,
    emitHostSync,
    addToQueue,
    playQueueItem,
    reactions,
    sendReaction,
  } = useWatchParty();

  const isValidVideoId = YOUTUBE_VIDEO_ID_REGEX.test(videoId);
  const video = getVideoById(videoId);

  const [acknowledgedVideoId, setAcknowledgedVideoId] = useState<string>('');
  const [completedPreRollKey, setCompletedPreRollKey] = useState<string>('');
  const [descExpanded, setDescExpanded] = useState(false);

  const [showPartySetup, setShowPartySetup] = useState(false);
  const [showMobileSheet, setShowMobileSheet] = useState(false);
  const [desktopDockOpen, setDesktopDockOpen] = useState(true);
  const [playerReady, setPlayerReady] = useState(false);
  const [usePlainIframeFallback, setUsePlainIframeFallback] = useState(false);
  const [embedError, setEmbedError] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [needsGuestTap, setNeedsGuestTap] = useState(false);
  useWatchTimeTracker(isPlaying);

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const playerHostRef = useRef<HTMLDivElement>(null);
  const ytPlayerRef = useRef<YouTubePlayerInstance | null>(null);
  const {
    isFullscreen,
    isPseudoFullscreen,
    toggleFullscreen: handleFullscreen,
    exitFullscreen,
  } = usePlayerFullscreen(playerContainerRef);
  const isRemoteSyncRef = useRef(false);
  const remoteGuardTimerRef = useRef<number | null>(null);
  const lastHostPolledTimeRef = useRef(0);
  const lastHeartbeatAtRef = useRef(0);
  const isHostRef = useRef(isHost);
  const roomRef = useRef(room);
  const emitHostSyncRef = useRef(emitHostSync);
  const playQueueItemRef = useRef(playQueueItem);
  const lastProcessedSeqRef = useRef(0);
  const lastAppliedRoomSyncKeyRef = useRef('');
  const acknowledgedVideoIdRef = useRef(acknowledgedVideoId);
  const completedPreRollKeyRef = useRef(completedPreRollKey);

  isHostRef.current = isHost;
  roomRef.current = room;
  emitHostSyncRef.current = emitHostSync;
  playQueueItemRef.current = playQueueItem;
  acknowledgedVideoIdRef.current = acknowledgedVideoId;
  completedPreRollKeyRef.current = completedPreRollKey;

  // Warm-load the YouTube IFrame API as early as possible
  useEffect(() => {
    void loadYouTubeIframeApi().catch(() => {
      // Handled gracefully when mounting the player
    });
  }, []);

  useEffect(() => {
    setDescExpanded(false);
    setPlayerReady(false);
    setUsePlainIframeFallback(false);
    setEmbedError('');
    setCurrentTime(0);
    setIsPlaying(false);
    setNeedsGuestTap(false);
    lastHostPolledTimeRef.current = 0;
    lastProcessedSeqRef.current = 0;
    lastAppliedRoomSyncKeyRef.current = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [videoId]);

  // Close setup drawer and ensure desktop dock is visible once a room is joined/created
  useEffect(() => {
    if (room) {
      setShowPartySetup(false);
      setDesktopDockOpen(true);
    }
  }, [room]);

  const waitingForVideoMeta = loading && !video;
  const needsWarning = Boolean(
    video?.discretionRequired && acknowledgedVideoId !== videoId
  );

  const safePreRollUrl = useMemo(
    () =>
      siteConfig.introEnabled && !room
        ? sanitizeIntroVideoUrlOrEmpty(siteConfig.introVideoUrl, 500)
        : '',
    [siteConfig.introEnabled, siteConfig.introVideoUrl, room]
  );

  const preRollKey = `bodycam_${videoId}`;
  const preRollKeyRef = useRef(preRollKey);
  preRollKeyRef.current = preRollKey;

  const showPreRoll = Boolean(
    isValidVideoId &&
      !waitingForVideoMeta &&
      !needsWarning &&
      safePreRollUrl &&
      completedPreRollKey !== preRollKey
  );
  const showPreRollRef = useRef(showPreRoll);
  showPreRollRef.current = showPreRoll;
  const preRollHandoffDoneRef = useRef(false);
  const ytVolumeRampTimersRef = useRef<number[]>([]);

  useEffect(() => {
    preRollHandoffDoneRef.current = false;
    ytVolumeRampTimersRef.current.forEach((id) => window.clearTimeout(id));
    ytVolumeRampTimersRef.current = [];
    return () => {
      ytVolumeRampTimersRef.current.forEach((id) => window.clearTimeout(id));
      ytVolumeRampTimersRef.current = [];
    };
  }, [preRollKey]);

  const handlePreRollHandoff = useCallback(() => {
    if (preRollHandoffDoneRef.current) return;
    preRollHandoffDoneRef.current = true;
    const player = ytPlayerRef.current;
    if (!player) return;

    ytVolumeRampTimersRef.current.forEach((id) => window.clearTimeout(id));
    ytVolumeRampTimersRef.current = [];

    try {
      player.unMute?.();
      player.setVolume?.(0);
      player.playVideo();
      const steps = [
        { delayMs: 90, vol: 18 },
        { delayMs: 220, vol: 40 },
        { delayMs: 360, vol: 66 },
        { delayMs: 510, vol: 86 },
        { delayMs: 650, vol: 100 },
      ];
      ytVolumeRampTimersRef.current = steps.map(({ delayMs, vol }) =>
        window.setTimeout(() => {
          try {
            ytPlayerRef.current?.setVolume?.(vol);
          } catch {
            // Ignore volume ramp error
          }
        }, delayMs)
      );
    } catch {
      // Ignore YT API handoff error
    }
  }, []);

  const handlePreRollComplete = useCallback(() => {
    setCompletedPreRollKey(preRollKey);
    const player = ytPlayerRef.current;
    if (player && !preRollHandoffDoneRef.current) {
      handlePreRollHandoff();
    }
  }, [handlePreRollHandoff, preRollKey]);

  const activeTitle = video?.title || 'Police Body Cam Video';
  const activeThumb =
    video?.thumbnailUrl ||
    (isValidVideoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

  const markRemoteSync = useCallback((durationMs = 900) => {
    isRemoteSyncRef.current = true;
    if (remoteGuardTimerRef.current !== null) {
      window.clearTimeout(remoteGuardTimerRef.current);
    }
    remoteGuardTimerRef.current = window.setTimeout(() => {
      isRemoteSyncRef.current = false;
      remoteGuardTimerRef.current = null;
    }, durationMs);
  }, []);

  useEffect(() => {
    return () => {
      if (remoteGuardTimerRef.current !== null) {
        window.clearTimeout(remoteGuardTimerRef.current);
      }
    };
  }, []);

  const getSafePlayerTime = useCallback((): number => {
    try {
      const t = ytPlayerRef.current?.getCurrentTime?.();
      return typeof t === 'number' && Number.isFinite(t) && t >= 0 ? t : 0;
    } catch {
      return 0;
    }
  }, []);

  const applyRemoteTarget = useCallback(
    (targetSeconds: number, shouldPlay: boolean, updatedAtMs: number) => {
      const player = ytPlayerRef.current;
      if (!player) return;

      const elapsed = shouldPlay ? Math.max(0, (Date.now() - updatedAtMs) / 1000) : 0;
      const desiredTime = Math.max(0, Math.min(86400, targetSeconds + elapsed));

      markRemoteSync(1100);
      try {
        const localTime = player.getCurrentTime?.() ?? 0;
        if (Math.abs(localTime - desiredTime) > 2.2) {
          player.seekTo(desiredTime, true);
          setCurrentTime(desiredTime);
        }
        if (shouldPlay) {
          player.playVideo();
          setIsPlaying(true);
        } else {
          player.pauseVideo();
          setIsPlaying(false);
          setNeedsGuestTap(false);
        }
      } catch {
        // Ignore transient YouTube API readiness errors
      }
    },
    [markRemoteSync]
  );

  // Follow server-driven Watch Together room target (always for guests; and for hosts when room switches via Up Next queue)
  const roomCode = room?.code || '';
  const roomMediaType = room?.mediaType;
  const roomVideoId = room?.videoId;
  const roomTmdbId = room?.tmdbId;
  const roomSeason = room?.season;
  const roomEpisode = room?.episode;
  const roomTargetKey = !roomCode || !roomMediaType
    ? ''
    : roomMediaType === 'bodycam'
      ? `bodycam:${roomVideoId || ''}`
      : `${roomMediaType}:${roomTmdbId || 0}:${roomMediaType === 'tv' ? roomSeason || 1 : 1}:${roomMediaType === 'tv' ? roomEpisode || 1 : 1}`;
  const prevRoomTargetKeyRef = useRef<string>(roomTargetKey);

  useEffect(() => {
    if (!roomCode || !roomMediaType) {
      prevRoomTargetKeyRef.current = '';
      return;
    }

    const prevKey = prevRoomTargetKeyRef.current;
    prevRoomTargetKeyRef.current = roomTargetKey;

    const shouldFollow = !isHost || (prevKey !== '' && prevKey !== roomTargetKey);
    if (!shouldFollow) return;

    if (roomMediaType === 'bodycam') {
      if (roomVideoId && roomVideoId !== videoId) {
        onSelectVideo(roomVideoId);
      }
      return;
    }
    if (roomTmdbId && roomTmdbId > 0) {
      onSwitchToWatch(
        roomMediaType,
        roomTmdbId,
        roomMediaType === 'tv' ? roomSeason : undefined,
        roomMediaType === 'tv' ? roomEpisode : undefined,
        true
      );
    }
  }, [
    isHost,
    onSelectVideo,
    onSwitchToWatch,
    roomCode,
    roomEpisode,
    roomMediaType,
    roomSeason,
    roomTargetKey,
    roomTmdbId,
    roomVideoId,
    videoId,
  ]);

  // Mount YouTube IFrame Player API once discretion check clears (preloads silently behind pre-roll for instant cross-dissolve)
  const shouldMountPlayer =
    isValidVideoId &&
    !waitingForVideoMeta &&
    !needsWarning &&
    !usePlainIframeFallback &&
    !embedError;

  useEffect(() => {
    if (!shouldMountPlayer) return;
    const mountEl = playerHostRef.current;
    if (!mountEl) return;

    let cancelled = false;
    let readyFired = false;
    let guestTapCheckTimer: number | null = null;
    let readyWatchdogTimer: number | null = null;

    mountEl.innerHTML = '';
    const innerTarget = document.createElement('div');
    innerTarget.className = 'w-full h-full';
    mountEl.appendChild(innerTarget);

    const autoStart =
      !showPreRollRef.current &&
      (acknowledgedVideoIdRef.current === videoId ||
        completedPreRollKeyRef.current === preRollKeyRef.current ||
        Boolean(roomRef.current?.isPlaying));

    const playerVars: Record<string, string | number> = {
      rel: 0,
      modestbranding: 1,
      playsinline: 1,
      enablejsapi: 1,
      autoplay: autoStart ? 1 : 0,
    };
    if (typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin)) {
      playerVars.origin = window.location.origin;
    }

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled) return;

        readyWatchdogTimer = window.setTimeout(() => {
          if (!cancelled && !readyFired) {
            setUsePlainIframeFallback(true);
          }
        }, 7000);

        const player = new YT.Player(innerTarget, {
          videoId,
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          playerVars,
          events: {
            onReady: () => {
              if (cancelled) return;
              readyFired = true;
              if (readyWatchdogTimer !== null) {
                window.clearTimeout(readyWatchdogTimer);
                readyWatchdogTimer = null;
              }
              ytPlayerRef.current = player;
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

              setPlayerReady(true);

              const activeRoom = roomRef.current;
              const waitingBehindPreRoll =
                showPreRollRef.current && !preRollHandoffDoneRef.current;

              if (waitingBehindPreRoll) {
                try {
                  player.setVolume?.(0);
                  player.pauseVideo?.();
                } catch {
                  // Ignore YT API pre-roll hold errors
                }
              } else if (
                activeRoom &&
                !isHostRef.current &&
                activeRoom.mediaType === 'bodycam' &&
                activeRoom.videoId === videoId
              ) {
                lastAppliedRoomSyncKeyRef.current = `${activeRoom.code}_${videoId}_ready`;
                applyRemoteTarget(
                  activeRoom.playbackSeconds,
                  activeRoom.isPlaying,
                  activeRoom.updatedAtMs
                );
                if (activeRoom.isPlaying) {
                  guestTapCheckTimer = window.setTimeout(() => {
                    if (cancelled) return;
                    try {
                      const state = player.getPlayerState?.();
                      if (state !== YT.PlayerState.PLAYING && state !== YT.PlayerState.BUFFERING) {
                        setIsPlaying(false);
                        setNeedsGuestTap(true);
                      }
                    } catch {
                      // Ignore state query errors
                    }
                  }, 1200);
                }
              } else if (preRollHandoffDoneRef.current) {
                try {
                  player.unMute?.();
                  player.setVolume?.(100);
                  player.playVideo();
                } catch {
                  // Ignore late YT API auto-start errors
                }
              }
            },
            onError: (err) => {
              if (cancelled) return;
              readyFired = true;
              if (readyWatchdogTimer !== null) {
                window.clearTimeout(readyWatchdogTimer);
                readyWatchdogTimer = null;
              }
              const code = err?.data;
              if (code === 101 || code === 150) {
                setEmbedError(
                  'This video owner has disabled embedded playback. You can watch it directly on YouTube.'
                );
              } else if (code === 100 || code === 2) {
                setEmbedError(
                  'This YouTube video is unavailable or has been removed.'
                );
              } else {
                setUsePlainIframeFallback(true);
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const nowTime = (() => {
                try {
                  return player.getCurrentTime?.() ?? 0;
                } catch {
                  return 0;
                }
              })();
              setCurrentTime(nowTime);

              if (event.data === YT.PlayerState.PLAYING) {
                setIsPlaying(true);
                setNeedsGuestTap(false);
                if (
                  isHostRef.current &&
                  !isRemoteSyncRef.current &&
                  roomRef.current?.mediaType === 'bodycam'
                ) {
                  lastHostPolledTimeRef.current = nowTime;
                  lastHeartbeatAtRef.current = Date.now();
                  emitHostSyncRef.current({
                    action: 'play',
                    isPlaying: true,
                    playbackSeconds: nowTime,
                  });
                }
              } else if (event.data === YT.PlayerState.PAUSED) {
                setIsPlaying(false);
                if (
                  isHostRef.current &&
                  !isRemoteSyncRef.current &&
                  roomRef.current?.mediaType === 'bodycam'
                ) {
                  lastHostPolledTimeRef.current = nowTime;
                  emitHostSyncRef.current({
                    action: 'pause',
                    isPlaying: false,
                    playbackSeconds: nowTime,
                  });
                }
              } else if (event.data === YT.PlayerState.ENDED) {
                setIsPlaying(false);
                if (
                  isHostRef.current &&
                  !isRemoteSyncRef.current &&
                  roomRef.current?.mediaType === 'bodycam'
                ) {
                  if ((roomRef.current.queue?.length ?? 0) > 0) {
                    window.setTimeout(() => {
                      if (!cancelled && isHostRef.current && (roomRef.current?.queue?.length ?? 0) > 0) {
                        playQueueItemRef.current();
                      }
                    }, 900);
                  } else {
                    lastHostPolledTimeRef.current = nowTime;
                    emitHostSyncRef.current({
                      action: 'pause',
                      isPlaying: false,
                      playbackSeconds: nowTime,
                    });
                  }
                }
              }
            },
          },
        });
        ytPlayerRef.current = player;
      })
      .catch(() => {
        if (!cancelled) {
          setUsePlainIframeFallback(true);
        }
      });

    return () => {
      cancelled = true;
      if (guestTapCheckTimer !== null) {
        window.clearTimeout(guestTapCheckTimer);
      }
      if (readyWatchdogTimer !== null) {
        window.clearTimeout(readyWatchdogTimer);
      }
      setPlayerReady(false);
      const existing = ytPlayerRef.current;
      ytPlayerRef.current = null;
      if (existing) {
        try {
          existing.destroy();
        } catch {
          // Ignore destroy errors
        }
      }
      if (mountEl) {
        mountEl.innerHTML = '';
      }
    };
  }, [applyRemoteTarget, shouldMountPlayer, videoId]);

  // Continuously track current time while playing, and emit host seek/heartbeat when hosting
  useEffect(() => {
    if (!playerReady) return;

    const timer = window.setInterval(() => {
      const player = ytPlayerRef.current;
      if (!player) return;
      const t = getSafePlayerTime();
      setCurrentTime(t);

      const activeRoom = roomRef.current;
      if (
        !isHostRef.current ||
        !activeRoom ||
        activeRoom.mediaType !== 'bodycam' ||
        activeRoom.videoId !== videoId ||
        isRemoteSyncRef.current
      ) {
        lastHostPolledTimeRef.current = t;
        return;
      }

      let playingNow = false;
      try {
        playingNow = player.getPlayerState?.() === window.YT?.PlayerState.PLAYING;
      } catch {
        return;
      }

      const delta = Math.abs(t - lastHostPolledTimeRef.current);
      const now = Date.now();
      if (delta > 3.0) {
        lastHostPolledTimeRef.current = t;
        lastHeartbeatAtRef.current = now;
        emitHostSyncRef.current({
          action: 'seek',
          isPlaying: playingNow,
          playbackSeconds: t,
        });
      } else if (playingNow && now - lastHeartbeatAtRef.current >= 4000) {
        lastHostPolledTimeRef.current = t;
        lastHeartbeatAtRef.current = now;
        emitHostSyncRef.current({
          action: 'heartbeat',
          isPlaying: true,
          playbackSeconds: t,
        });
      } else {
        lastHostPolledTimeRef.current = t;
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [getSafePlayerTime, playerReady, videoId]);

  // Sync guest whenever room catches up to the active videoId (handles party:state switches cleanly)
  useEffect(() => {
    if (!roomCode || isHost || !playerReady || !room) return;
    if (room.mediaType !== 'bodycam' || room.videoId !== videoId) return;

    const syncKey = `${roomCode}_${videoId}_ready`;
    if (lastAppliedRoomSyncKeyRef.current === syncKey) return;
    lastAppliedRoomSyncKeyRef.current = syncKey;

    applyRemoteTarget(room.playbackSeconds, room.isPlaying, room.updatedAtMs);
  }, [applyRemoteTarget, isHost, playerReady, room, roomCode, videoId]);

  // Guest listens to incoming real-time playback events from host
  useEffect(() => {
    if (!playbackSignal || isHost || !playerReady) return;
    if (playbackSignal.seq === lastProcessedSeqRef.current) return;
    const ev = playbackSignal.event;
    if (ev.mediaType !== 'bodycam' || ev.videoId !== videoId) return;

    lastProcessedSeqRef.current = playbackSignal.seq;
    applyRemoteTarget(ev.playbackSeconds, ev.isPlaying, ev.updatedAtMs);
  }, [applyRemoteTarget, isHost, playbackSignal, playerReady, videoId]);

  const handleResyncGuest = useCallback(() => {
    const activeRoom = roomRef.current;
    if (!activeRoom) return;
    applyRemoteTarget(
      activeRoom.playbackSeconds,
      activeRoom.isPlaying,
      activeRoom.updatedAtMs
    );
    setNeedsGuestTap(false);
  }, [applyRemoteTarget]);

  const handleGuestTapToPlay = useCallback(() => {
    setNeedsGuestTap(false);
    const activeRoom = roomRef.current;
    if (activeRoom) {
      applyRemoteTarget(
        activeRoom.playbackSeconds,
        true,
        activeRoom.updatedAtMs
      );
    } else {
      try {
        ytPlayerRef.current?.playVideo();
      } catch {
        // Ignore play errors
      }
    }
  }, [applyRemoteTarget]);

  const handleSelectRelatedVideo = useCallback(
    (nextVideoId: string) => {
      const nextVid = getVideoById(nextVideoId);
      if (room && isHost) {
        emitHostSync({
          action: 'change-media',
          mediaType: 'bodycam',
          videoId: nextVideoId,
          tmdbId: 0,
          title: nextVid?.title || 'Police Body Cam Video',
          posterPath:
            nextVid?.thumbnailUrl ||
            `https://i.ytimg.com/vi/${nextVideoId}/hqdefault.jpg`,
          playbackSeconds: 0,
          isPlaying: true,
        });
      }
      onSelectVideo(nextVideoId);
    },
    [emitHostSync, getVideoById, isHost, onSelectVideo, room]
  );

  const handleWatchPartySwitchMedia = useCallback(
    (selection: WatchPartyTitleSelection) => {
      if (selection.mediaType === 'bodycam' && selection.videoId) {
        if (room && isHost) {
          emitHostSync({
            action: 'change-media',
            mediaType: 'bodycam',
            tmdbId: 0,
            videoId: selection.videoId,
            season: 1,
            episode: 1,
            title: selection.title,
            posterPath: selection.posterPath,
            playbackSeconds: 0,
            isPlaying: true,
          });
        }
        onSelectVideo(selection.videoId);
        return;
      }
      if (selection.mediaType === 'bodycam') return;
      if (room && isHost) {
        emitHostSync({
          action: 'change-media',
          mediaType: selection.mediaType,
          tmdbId: selection.tmdbId,
          season: 1,
          episode: 1,
          title: selection.title,
          posterPath: selection.posterPath,
          playbackSeconds: 0,
          isPlaying: true,
        });
      }
      onSwitchToWatch(
        selection.mediaType,
        selection.tmdbId,
        selection.mediaType === 'tv' ? 1 : undefined,
        selection.mediaType === 'tv' ? 1 : undefined
      );
    },
    [emitHostSync, isHost, onSelectVideo, onSwitchToWatch, room]
  );

  const handleJoinedRoom = useCallback(
    (joined: WatchPartyRoomState) => {
      setShowPartySetup(false);
      setShowMobileSheet(false);
      if (joined.mediaType === 'bodycam' && joined.videoId) {
        if (joined.videoId !== videoId) {
          onSelectVideo(joined.videoId);
        }
        return;
      }
      if (joined.mediaType !== 'bodycam' && joined.tmdbId > 0) {
        onSwitchToWatch(
          joined.mediaType,
          joined.tmdbId,
          joined.mediaType === 'tv' ? joined.season : undefined,
          joined.mediaType === 'tv' ? joined.episode : undefined,
          true
        );
      }
    },
    [onSelectVideo, onSwitchToWatch, videoId]
  );

  const relatedVideos = useMemo(() => {
    if (!video) return videos.filter((v) => v.videoId !== videoId).slice(0, 4);
    const sameRegion = videos.filter(
      (v) =>
        v.videoId !== video.videoId &&
        !v.hidden &&
        (v.region || 'US') === (video.region || 'US')
    );
    const sameAgencyOrType = sameRegion.filter(
      (v) =>
        (v.agency !== 'Unspecified Agency' && v.agency === video.agency) ||
        v.incidentType === video.incidentType ||
        v.channelId === video.channelId
    );
    const seen = new Set(sameAgencyOrType.map((v) => v.videoId));
    const filler = [...sameRegion, ...videos].filter(
      (v) => v.videoId !== video.videoId && !seen.has(v.videoId)
    );
    const uniqueFiller: typeof videos = [];
    for (const v of filler) {
      if (!seen.has(v.videoId)) {
        seen.add(v.videoId);
        uniqueFiller.push(v);
      }
    }
    return [...sameAgencyOrType, ...uniqueFiller].slice(0, 4);
  }, [video, videos, videoId]);

  const fallbackEmbedUrl = useMemo(() => {
    if (!isValidVideoId) return '';
    const params = new URLSearchParams({
      rel: '0',
      modestbranding: '1',
      playsinline: '1',
      autoplay:
        acknowledgedVideoId === videoId || completedPreRollKey === preRollKey
          ? '1'
          : '0',
    });
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;
  }, [isValidVideoId, videoId, acknowledgedVideoId, completedPreRollKey, preRollKey]);

  const watchExternalUrl = isValidVideoId
    ? `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
    : '';

  if (!isValidVideoId) {
    return (
      <div className="glass-surface rounded-2xl p-10 text-center space-y-4">
        <ShieldAlert className="w-8 h-8 text-[#FCA5A5] mx-auto" aria-hidden="true" />
        <h1 className="font-display text-xl font-bold text-[#FFFFFF]">Invalid Video Link</h1>
        <p className="text-sm text-[#B3B3B3]">
          That body camera link doesn&apos;t look valid. Return to the library to pick a video.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl glass-gold text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Body Cams</span>
        </button>
      </div>
    );
  }

  const dockOpen = Boolean((room && desktopDockOpen) || showPartySetup);

  return (
    <div className="space-y-6 pb-10">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#FFFFFF] text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
          <span>Back to Body Cams</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {siteConfig.watchTogetherEnabled !== false && (
          <button
            type="button"
            onClick={() => {
              if (room) {
                if (window.matchMedia('(min-width: 1024px)').matches) {
                  setDesktopDockOpen((prev) => !prev);
                } else {
                  setShowMobileSheet(true);
                }
              } else {
                setShowPartySetup((prev) => !prev);
              }
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
              room
                ? 'glass-cobalt text-[#141414]'
                : showPartySetup
                  ? 'glass-gold text-[#141414] font-bold'
                  : 'glass-control hover:!border-[#FFFFFF] text-[#FFFFFF]'
            }`}
          >
            {room && (
              <span className="w-2 h-2 rounded-full bg-[#FFFFFF] animate-pulse shrink-0" />
            )}
            <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {room
                ? `Room ${room.code} (${room.members.length})`
                : 'Watch Together'}
            </span>
          </button>
          )}

          <button
            type="button"
            onClick={handleFullscreen}
            className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#FFFFFF] text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
            ) : (
              <Maximize className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
            )}
            <span>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
          </button>

          {watchExternalUrl && (
            <a
              href={watchExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/40 text-xs font-semibold text-[#D2D2D2] hover:text-[#FFFFFF] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Open on YouTube</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {/* Main Theater Grid (Player + Optional Side-by-Side Watch Together Dock) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div
          className={`${
            dockOpen ? 'lg:col-span-8' : 'lg:col-span-12'
          } space-y-4 min-w-0`}
        >
          {/* Theater Video Frame */}
          <div
            ref={playerContainerRef}
            className={`relative aspect-video w-full rounded-2xl overflow-hidden bg-black/95 border border-[#FFFFFF]/20 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] ${
              isPseudoFullscreen ? 'player-pseudo-fullscreen-box' : ''
            }`}
          >
            {waitingForVideoMeta ? (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-[#B3B3B3]">
                <div className="w-9 h-9 rounded-full border-2 border-[#FFFFFF] border-t-transparent animate-spin" />
                <p className="text-xs font-medium">Loading footage…</p>
              </div>
            ) : needsWarning && video ? (
              <div className="absolute inset-0 z-20 flex items-center justify-center p-5 sm:p-8">
                {video.thumbnailUrl && (
                  <img
                    src={video.thumbnailUrl}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-40"
                  />
                )}
                <div
                  className="absolute inset-0 bg-[#0F0F0F]/82 backdrop-blur-xl"
                  aria-hidden="true"
                />

                <div className="relative z-10 max-w-lg w-full glass-elevated rounded-2xl p-6 sm:p-7 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#F59E0B]/15 border border-[#F59E0B]/40 flex items-center justify-center mx-auto">
                    <AlertTriangle className="w-6 h-6 text-[#FDE68A]" aria-hidden="true" />
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-mono text-[#FDE68A] tracking-wide">
                      Viewer Discretion Advised
                    </p>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-[#FFFFFF] [text-wrap:balance]">
                      Sensitive Footage Notice
                    </h2>
                    <p className="text-sm text-[#D2D2D2] leading-relaxed">
                      {video.discretionReason ||
                        'This police body camera video may contain intense situations, strong language, or graphic law enforcement footage.'}
                    </p>
                  </div>

                  <p className="text-xs text-[#B3B3B3] tabular-nums">
                    <span className="font-mono text-[#D2D2D2]">{video.region || 'US'}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{video.agency}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{video.incidentType}</span>
                    {video.city !== 'United States' && video.city !== 'United Kingdom' && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>{video.city}</span>
                      </>
                    )}
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onBack}
                      className="px-4 py-2.5 rounded-xl glass-control text-xs sm:text-sm font-semibold text-[#FFFFFF] whitespace-nowrap cursor-pointer"
                    >
                      Go Back
                    </button>
                    <button
                      type="button"
                      onClick={() => setAcknowledgedVideoId(videoId)}
                      className="px-5 py-2.5 rounded-xl glass-gold text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>Continue to Video</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {showPreRoll && (
                  <PreRollIntroPlayer
                    key={preRollKey}
                    src={safePreRollUrl}
                    skipAfterSeconds={siteConfig.introSkipAfterSeconds ?? 5}
                    isFullscreen={isFullscreen}
                    targetReady={playerReady || usePlainIframeFallback}
                    leadOutSeconds={0.95}
                    onToggleFullscreen={handleFullscreen}
                    onBeforeComplete={handlePreRollHandoff}
                    onComplete={handlePreRollComplete}
                  />
                )}
                {embedError ? (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 text-center gap-4 bg-[#141414]">
                    <ShieldAlert className="w-9 h-9 text-[#FCA5A5]" aria-hidden="true" />
                    <div className="space-y-1 max-w-md">
                      <p className="font-display text-lg font-bold text-[#FFFFFF]">Playback Unavailable Here</p>
                      <p className="text-xs sm:text-sm text-[#B3B3B3] leading-relaxed">{embedError}</p>
                    </div>
                    {watchExternalUrl && (
                      <a
                        href={watchExternalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-5 py-2.5 rounded-xl glass-gold text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap"
                      >
                        <span>Watch on YouTube</span>
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                ) : usePlainIframeFallback ? (
                  <iframe
                    key={`fallback-${videoId}`}
                    src={fallbackEmbedUrl}
                    title={activeTitle}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                    className="w-full h-full border-0"
                  />
                ) : (
                  <div ref={playerHostRef} className="w-full h-full" />
                )}
              </>
            )}

            {isPseudoFullscreen && !showPreRoll && (
              <button
                type="button"
                onClick={exitFullscreen}
                className="absolute top-3 right-3 player-floating-exit-fs z-50 px-3 py-1.5 rounded-xl glass-player-hud text-[#FFFFFF] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                aria-label="Exit Fullscreen"
              >
                <Minimize className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                <span>Exit Fullscreen</span>
              </button>
            )}

            {/* Floating Watch Together Emoji Reactions */}
            {room && reactions.length > 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-16 top-4 overflow-hidden z-30"
              >
                {reactions.slice(-10).map((rx, idx) => (
                  <motion.div
                    key={rx.id}
                    initial={{ opacity: 0, y: 24, scale: 0.7 }}
                    animate={{ opacity: [0, 1, 1, 0], y: -150, scale: 1.15 }}
                    transition={{ duration: 2.6, ease: 'easeOut' }}
                    style={{ left: `${14 + ((idx * 17) % 72)}%` }}
                    className="absolute bottom-2 flex flex-col items-center gap-0.5"
                  >
                    <span className="text-3xl drop-shadow-[0_4px_10px_rgba(0,0,0,0.85)]">
                      {rx.emoji}
                    </span>
                    <span className="text-[10px] font-semibold text-[#FFFFFF] bg-black/60 px-1.5 py-0.5 rounded-full">
                      {rx.displayName}
                    </span>
                  </motion.div>
                ))}
              </div>
            )}

            {/* Guest Autoplay Sync Prompt */}
            {room && !isHost && needsGuestTap && !needsWarning && !showPreRoll && (
              <div
                role="button"
                tabIndex={0}
                onClick={handleGuestTapToPlay}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleGuestTapToPlay();
                }}
                className="absolute inset-0 z-40 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center gap-3.5 cursor-pointer select-none"
              >
                <div className="w-16 h-16 rounded-full glass-gold flex items-center justify-center text-[#141414] shadow-[0_0_30px_rgba(242,184,102,0.5)] transition-transform hover:scale-105 active:scale-95">
                  <Play className="w-8 h-8 fill-current translate-x-0.5" />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-lg font-bold text-[#FFFFFF]">
                    Tap to Play &amp; Sync
                  </p>
                  <p className="text-xs text-[#D2D2D2] max-w-xs leading-relaxed">
                    Your host is streaming this clip live. Tap once to start playback in sync.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Mobile Watch Together Action Bar */}
          <AnimatePresence>
            {room && (
              <motion.div
                key="bodycam-watch-together-mobile-bar"
                initial={{ opacity: 0, y: 18, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.985 }}
                transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                className={`lg:hidden rounded-2xl theater-dock-bar ${
                  connectionStatus === 'connected' ? 'theater-dock-live' : ''
                } p-3 flex flex-wrap items-center justify-between gap-3 will-change-transform`}
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FFFFFF] shrink-0 animate-pulse" />
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[#FFFFFF] tracking-wider truncate">
                      ROOM {room.code}
                    </p>
                    <p className="text-[11px] text-[#B3B3B3] truncate">
                      {room.members.length}{' '}
                      {room.members.length === 1 ? 'viewer' : 'viewers'} ·{' '}
                      {isHost ? 'Host' : 'Guest'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1">
                    {QUICK_MOBILE_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => sendReaction(emoji)}
                        className="w-8 h-8 rounded-xl glass-control flex items-center justify-center text-sm cursor-pointer hover:scale-110 active:scale-95 transition-transform"
                        aria-label={`Send ${emoji} reaction`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowMobileSheet(true)}
                    className="px-3 py-1.5 rounded-xl glass-cobalt text-xs font-semibold text-[#141414] whitespace-nowrap cursor-pointer tabular-nums"
                  >
                    {room.queue.length > 0 ? `Chat & Queue (${room.queue.length})` : 'Chat & Queue'}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Metadata Panel */}
          <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
            {loading && !video ? (
              <div className="space-y-2.5">
                <div className="h-6 w-2/3 rounded bg-[#FFFFFF]/5 animate-pulse" />
                <div className="h-4 w-1/3 rounded bg-[#FFFFFF]/5 animate-pulse" />
              </div>
            ) : video ? (
              <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#B3B3B3] tabular-nums">
                    <span className="text-[#FFFFFF] font-semibold">
                      {video.channelName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#D2D2D2]">
                      {video.region || 'US'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{video.agency}</span>
                    <span aria-hidden="true">·</span>
                    <span>{video.city}</span>
                    <span aria-hidden="true">·</span>
                    <span>{video.incidentType}</span>
                    {video.publishedAtMs > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          {formatBodyCamDate(video.publishedAtMs)}
                        </span>
                      </>
                    )}
                    {video.discretionRequired && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[#FDE68A]">
                          <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                          <span>Viewer Discretion</span>
                        </span>
                      </>
                    )}
                  </div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#FFFFFF] leading-snug">
                    {video.title}
                  </h1>
                </div>

                {video.description && (
                  <div className="space-y-2 border-t border-[#FFFFFF]/10 pt-3">
                    <p
                      className={`text-sm text-[#D2D2D2] leading-relaxed whitespace-pre-line max-w-4xl ${
                        descExpanded ? '' : 'line-clamp-3'
                      }`}
                    >
                      {video.description}
                    </p>
                    {video.description.length > 220 && (
                      <button
                        type="button"
                        onClick={() => setDescExpanded((prev) => !prev)}
                        className="text-xs font-semibold text-[#FFFFFF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        {descExpanded ? (
                          <>
                            <span>Show Less</span>
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          </>
                        ) : (
                          <>
                            <span>Read More</span>
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

                <p className="text-xs text-[#B3B3B3] border-t border-[#FFFFFF]/10 pt-3">
                  Playback blocked by the video owner?{' '}
                  <a
                    href={watchExternalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#FFFFFF] hover:underline font-medium"
                  >
                    Watch directly on YouTube
                  </a>
                  .
                </p>
              </>
            ) : (
              <div className="space-y-2">
                <h1 className="font-display text-xl font-bold text-[#FFFFFF]">
                  Police Body Cam Video
                </h1>
                <p className="text-xs text-[#B3B3B3]">
                  This video isn&apos;t in the current feed snapshot, but playback is available directly from YouTube above.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Desktop Side-by-Side Theater Dock */}
        {dockOpen && (
          <motion.div
            key={room ? `bodycam-dock-room-${room.code}` : 'bodycam-dock-setup'}
            initial={{ opacity: 0, y: 28, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="hidden lg:block lg:col-span-4 sticky top-20 will-change-transform"
          >
            <WatchTogetherPanel
              mediaType="bodycam"
              tmdbId={0}
              videoId={videoId}
              season={1}
              episode={1}
              title={activeTitle}
              posterPath={activeThumb}
              currentTimeSeconds={currentTime}
              isPlaying={isPlaying}
              onResyncGuest={handleResyncGuest}
              onSwitchMedia={handleWatchPartySwitchMedia}
              onJoinedRoom={handleJoinedRoom}
              onCloseSetup={() => setShowPartySetup(false)}
            />
          </motion.div>
        )}
      </div>

      {/* Mobile Slide-Up Bottom Sheet Drawer */}
      <AnimatePresence>
        {(showMobileSheet || (showPartySetup && !room)) && (
          <motion.div
            key="bodycam-watch-together-mobile-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
            className="lg:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex flex-col justify-end p-0"
            role="dialog"
            aria-modal="true"
            onClick={() => {
              setShowMobileSheet(false);
              setShowPartySetup(false);
            }}
          >
            <motion.div
              initial={{ y: '100%', opacity: 0.7 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0.6 }}
              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-h-[85vh] flex flex-col will-change-transform"
              onClick={(e) => e.stopPropagation()}
            >
              <WatchTogetherPanel
                isMobileSheet
                mediaType="bodycam"
                tmdbId={0}
                videoId={videoId}
                season={1}
                episode={1}
                title={activeTitle}
                posterPath={activeThumb}
                currentTimeSeconds={currentTime}
                isPlaying={isPlaying}
                onResyncGuest={handleResyncGuest}
                onSwitchMedia={handleWatchPartySwitchMedia}
                onJoinedRoom={handleJoinedRoom}
                onCloseMobileSheet={() => {
                  setShowMobileSheet(false);
                  setShowPartySetup(false);
                }}
                onCloseSetup={() => {
                  setShowMobileSheet(false);
                  setShowPartySetup(false);
                }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Related Body Cams */}
      {relatedVideos.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#FFFFFF]">
              Related Body Cams
            </h2>
            {room && (
              <p className="text-xs text-[#B3B3B3]">
                Queue clips for your Watch Together room
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedVideos.map((rel, idx) => {
              const isQueued = Boolean(
                room?.queue.some(
                  (q) => q.mediaType === 'bodycam' && q.videoId === rel.videoId
                )
              );
              return (
                <div key={rel.videoId} className="flex flex-col gap-2">
                  <BodyCamCard
                    video={rel}
                    index={idx}
                    onSelect={handleSelectRelatedVideo}
                  />
                  {room && (
                    <button
                      type="button"
                      disabled={isQueued}
                      onClick={() =>
                        addToQueue({
                          mediaType: 'bodycam',
                          tmdbId: 0,
                          videoId: rel.videoId,
                          season: 1,
                          episode: 1,
                          title: rel.title,
                          posterPath:
                            rel.thumbnailUrl ||
                            `https://i.ytimg.com/vi/${rel.videoId}/hqdefault.jpg`,
                        })
                      }
                      className={`w-full py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                        isQueued
                          ? 'glass-control text-[#B3B3B3] opacity-70 cursor-default'
                          : 'glass-control hover:!border-[#FFFFFF] text-[#FFFFFF] cursor-pointer'
                      }`}
                    >
                      {isQueued ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                          <span>In Up Next</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                          <span>Add to Up Next</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
