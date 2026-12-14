import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Pause,
  Play,
  RotateCw,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CommentsSection } from '../components/CommentsSection';
import { MediaCarousel } from '../components/MediaCarousel';
import { WatchTogetherPanel } from '../components/WatchTogetherPanel';
import { useLibrary } from '../context/LibraryContext';
import { useWatchParty } from '../context/WatchPartyContext';
import {
  getMediaTitle,
  getMediaYear,
  getMovieDetails,
  getTmdbStillUrl,
  getTvDetails,
  getTvSeasonDetails,
} from '../services/tmdb';
import {
  MediaKind,
  TmdbEpisode,
  TmdbMovieDetails,
  TmdbSeasonDetails,
  TmdbTvDetails,
} from '../types/tmdb';
import {
  buildCineSrcMovieUrl,
  buildCineSrcTvUrl,
  CINESRC_ORIGIN,
  parseCineSrcMessage,
  sendCineSrcCommand,
} from '../utils/cinesrc';

interface WatchPageProps {
  mediaType: MediaKind;
  tmdbId: number;
  season?: number;
  episode?: number;
  onReturnToDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onChangeWatchTarget: (
    mediaType: MediaKind,
    tmdbId: number,
    season?: number,
    episode?: number,
    replaceUrl?: boolean
  ) => void;
}

function formatClock(sec: number): string {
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

export function WatchPage({
  mediaType,
  tmdbId,
  season = 1,
  episode = 1,
  onReturnToDetails,
  onSelectDetails,
  onChangeWatchTarget,
}: WatchPageProps) {
  const { isInWatchlist, toggleWatchlist, getHistoryEntry, saveWatchProgress } = useLibrary();
  const { room, isHost, playbackSignal, emitHostSync } = useWatchParty();

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [showPartySetup, setShowPartySetup] = useState(false);
  const [movie, setMovie] = useState<TmdbMovieDetails | null>(null);
  const [tv, setTv] = useState<TmdbTvDetails | null>(null);
  const [seasonData, setSeasonData] = useState<TmdbSeasonDetails | null>(null);
  const [selectedSeasonTab, setSelectedSeasonTab] = useState<number>(season);
  const [metaLoading, setMetaLoading] = useState(true);

  // Separate iframe source target from display episode so internal CineSRC navigation never forces an iframe reload
  const [iframeTarget, setIframeTarget] = useState(() => ({
    mediaType,
    tmdbId,
    season,
    episode,
    reloadNonce: 0,
  }));

  const [displayEpisodeMeta, setDisplayEpisodeMeta] = useState<{
    season: number;
    episode: number;
  }>({ season, episode });

  // CineSRC Player State
  const [playerReady, setPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [playerError, setPlayerError] = useState<string | null>(null);

  const historyEntry = getHistoryEntry(mediaType, tmdbId);

  // Capture initial resume timestamp ONLY when switching media/episode (or matching active Watch Party timestamp)
  const initialSeekSeconds = useMemo(() => {
    if (
      room &&
      !isHost &&
      room.mediaType === iframeTarget.mediaType &&
      room.tmdbId === iframeTarget.tmdbId &&
      (room.mediaType === 'movie' ||
        (room.season === iframeTarget.season && room.episode === iframeTarget.episode)) &&
      room.playbackSeconds > 5
    ) {
      return Math.floor(room.playbackSeconds);
    }
    if (!historyEntry || historyEntry.completed) return 0;
    if (mediaType === 'tv') {
      if (
        historyEntry.seasonNumber === iframeTarget.season &&
        historyEntry.episodeNumber === iframeTarget.episode &&
        historyEntry.progressSeconds > 10
      ) {
        return Math.floor(historyEntry.progressSeconds);
      }
      return 0;
    }
    return historyEntry.progressSeconds > 10 ? Math.floor(historyEntry.progressSeconds) : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iframeTarget.mediaType, iframeTarget.tmdbId, iframeTarget.season, iframeTarget.episode]);

  const iframeSrc = useMemo(() => {
    if (iframeTarget.mediaType === 'tv') {
      return buildCineSrcTvUrl(
        iframeTarget.tmdbId,
        iframeTarget.season,
        iframeTarget.episode,
        { seekSeconds: initialSeekSeconds, accentHex: '#FFF000' }
      );
    }
    return buildCineSrcMovieUrl(iframeTarget.tmdbId, {
      seekSeconds: initialSeekSeconds,
      accentHex: '#FFF000',
    });
  }, [iframeTarget, initialSeekSeconds]);

  const suppressIframeSyncRef = useRef<{ season: number; episode: number } | null>(null);

  // Sync props to iframeTarget when user navigates externally (e.g. selecting an episode in UI)
  useEffect(() => {
    setDisplayEpisodeMeta({ season, episode });
    setSelectedSeasonTab(season);

    if (
      mediaType === 'tv' &&
      suppressIframeSyncRef.current &&
      suppressIframeSyncRef.current.season === season &&
      suppressIframeSyncRef.current.episode === episode
    ) {
      suppressIframeSyncRef.current = null;
      return;
    }
    suppressIframeSyncRef.current = null;

    setIframeTarget((prev) => {
      if (
        prev.mediaType === mediaType &&
        prev.tmdbId === tmdbId &&
        prev.season === season &&
        prev.episode === episode
      ) {
        return prev;
      }
      setPlayerReady(false);
      setPlayerError(null);
      setCurrentTime(0);
      setDuration(0);
      return { mediaType, tmdbId, season, episode, reloadNonce: prev.reloadNonce };
    });
  }, [mediaType, tmdbId, season, episode]);

  const handleManualEpisodeChange = useCallback(
    (targetSeason: number, targetEpisode: number) => {
      if (room && !isHost) return;
      suppressIframeSyncRef.current = null;
      setPlayerReady(false);
      setPlayerError(null);
      setCurrentTime(0);
      setDuration(0);
      setIframeTarget((prev) => ({
        mediaType: 'tv',
        tmdbId,
        season: targetSeason,
        episode: targetEpisode,
        reloadNonce:
          prev.mediaType === 'tv' &&
          prev.tmdbId === tmdbId &&
          prev.season === targetSeason &&
          prev.episode === targetEpisode
            ? prev.reloadNonce + 1
            : prev.reloadNonce,
      }));
      if (room && isHost) {
        emitHostSync({
          action: 'change-media',
          mediaType: 'tv',
          tmdbId,
          season: targetSeason,
          episode: targetEpisode,
          title: activeTitleRef.current,
          playbackSeconds: 0,
          isPlaying: true,
        });
      }
      onChangeWatchTarget('tv', tmdbId, targetSeason, targetEpisode);
    },
    [emitHostSync, isHost, onChangeWatchTarget, room, tmdbId]
  );

  // Load TMDB details for movie or TV show
  useEffect(() => {
    let cancelled = false;
    setMetaLoading(true);
    setMovie(null);
    setTv(null);

    if (mediaType === 'movie') {
      getMovieDetails(tmdbId)
        .then((data) => {
          if (!cancelled) setMovie(data);
        })
        .catch(() => {
          // Non-fatal; embed still loads by TMDB ID
        })
        .finally(() => {
          if (!cancelled) setMetaLoading(false);
        });
    } else {
      getTvDetails(tmdbId)
        .then((data) => {
          if (!cancelled) setTv(data);
        })
        .catch(() => {
          // Non-fatal
        })
        .finally(() => {
          if (!cancelled) setMetaLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [mediaType, tmdbId]);

  // Load TV Season episodes when viewing a TV show
  useEffect(() => {
    if (mediaType !== 'tv') return;
    let cancelled = false;

    getTvSeasonDetails(tmdbId, selectedSeasonTab)
      .then((data) => {
        if (!cancelled) setSeasonData(data);
      })
      .catch(() => {
        if (!cancelled) setSeasonData(null);
      });

    return () => {
      cancelled = true;
    };
  }, [mediaType, tmdbId, selectedSeasonTab]);

  // Safety timeout so loading overlay clears smoothly if upstream embed suppresses cinesrc:ready
  useEffect(() => {
    if (playerReady) return;
    const t = window.setTimeout(() => setPlayerReady(true), 4500);
    return () => window.clearTimeout(t);
  }, [playerReady, iframeSrc]);

  const activeDetails = mediaType === 'tv' ? tv : movie;
  const activeTitle = activeDetails ? getMediaTitle(activeDetails) : `Title #${tmdbId}`;
  const activeYear = activeDetails ? getMediaYear(activeDetails) : '';
  const posterPath = activeDetails?.poster_path ?? null;
  const backdropPath = activeDetails?.backdrop_path ?? null;
  const voteAverage = activeDetails?.vote_average ?? 0;

  const episodes = seasonData?.episodes || [];
  const activeEpisodeObj: TmdbEpisode | undefined = useMemo(() => {
    if (mediaType !== 'tv') return undefined;
    return episodes.find(
      (e) =>
        e.season_number === displayEpisodeMeta.season &&
        e.episode_number === displayEpisodeMeta.episode
    );
  }, [episodes, mediaType, displayEpisodeMeta]);

  const regularSeasons = useMemo(
    () => (tv?.seasons || []).filter((s) => s.season_number >= 1 && s.episode_count > 0),
    [tv]
  );

  // Compute adjacent TV episodes across season boundaries
  const computeAdjacentEpisode = useCallback(
    (direction: -1 | 1): { season: number; episode: number } | null => {
      if (mediaType !== 'tv' || !tv) return null;
      const currentSeasonInfo = regularSeasons.find((s) => s.season_number === displayEpisodeMeta.season);
      const seasonCount = currentSeasonInfo?.episode_count ?? episodes.length;

      if (direction === 1) {
        if (displayEpisodeMeta.episode < seasonCount) {
          return { season: displayEpisodeMeta.season, episode: displayEpisodeMeta.episode + 1 };
        }
        const nextSeason = regularSeasons.find((s) => s.season_number > displayEpisodeMeta.season);
        if (nextSeason) {
          return { season: nextSeason.season_number, episode: 1 };
        }
        return null;
      }

      if (displayEpisodeMeta.episode > 1) {
        return { season: displayEpisodeMeta.season, episode: displayEpisodeMeta.episode - 1 };
      }
      const prevSeasons = regularSeasons.filter((s) => s.season_number < displayEpisodeMeta.season);
      const prevSeason = prevSeasons[prevSeasons.length - 1];
      if (prevSeason) {
        return { season: prevSeason.season_number, episode: Math.max(1, prevSeason.episode_count) };
      }
      return null;
    },
    [displayEpisodeMeta, episodes.length, mediaType, regularSeasons, tv]
  );

  const prevEpisodeTarget = computeAdjacentEpisode(-1);
  const nextEpisodeTarget = computeAdjacentEpisode(1);

  const persistProgress = useCallback(
    (
      nextTime: number,
      nextDuration: number,
      completed: boolean,
      immediate: boolean,
      epOverride?: { season: number; episode: number; title?: string }
    ) => {
      void saveWatchProgress({
        tmdbId,
        mediaType,
        title: activeTitle,
        posterPath,
        backdropPath,
        releaseYear: activeYear,
        voteAverage,
        seasonNumber: mediaType === 'tv' ? (epOverride?.season ?? displayEpisodeMeta.season) : 0,
        episodeNumber: mediaType === 'tv' ? (epOverride?.episode ?? displayEpisodeMeta.episode) : 0,
        episodeTitle:
          mediaType === 'tv'
            ? epOverride?.title || activeEpisodeObj?.name || `Episode ${displayEpisodeMeta.episode}`
            : '',
        progressSeconds: nextTime,
        durationSeconds: nextDuration,
        completed,
        immediate,
      });
    },
    [
      activeEpisodeObj?.name,
      activeTitle,
      activeYear,
      backdropPath,
      displayEpisodeMeta.episode,
      displayEpisodeMeta.season,
      mediaType,
      posterPath,
      saveWatchProgress,
      tmdbId,
      voteAverage,
    ]
  );

  // Record entry in Continue Watching when Watch Page loads metadata
  useEffect(() => {
    if (!activeDetails) return;
    persistProgress(initialSeekSeconds, duration, false, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDetails?.id, displayEpisodeMeta.season, displayEpisodeMeta.episode]);

  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);
  const isPlayingRef = useRef(false);
  const autoNextRef = useRef(autoNext);
  const nextEpisodeTargetRef = useRef(nextEpisodeTarget);
  const persistProgressRef = useRef(persistProgress);
  const activeTitleRef = useRef(activeTitle);
  const roomRef = useRef(room);
  const isHostRef = useRef(isHost);
  const emitHostSyncRef = useRef(emitHostSync);
  const applyingRemoteSyncUntilRef = useRef(0);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    autoNextRef.current = autoNext;
  }, [autoNext]);

  useEffect(() => {
    nextEpisodeTargetRef.current = nextEpisodeTarget;
  }, [nextEpisodeTarget]);

  useEffect(() => {
    persistProgressRef.current = persistProgress;
  }, [persistProgress]);

  useEffect(() => {
    activeTitleRef.current = activeTitle;
  }, [activeTitle]);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    isHostRef.current = isHost;
  }, [isHost]);

  useEffect(() => {
    emitHostSyncRef.current = emitHostSync;
  }, [emitHostSync]);

  // If guest in a Watch Together room, automatically follow host's active movie or TV episode
  useEffect(() => {
    if (!room || isHost) return;
    const targetSeason = room.mediaType === 'tv' ? room.season : undefined;
    const targetEpisode = room.mediaType === 'tv' ? room.episode : undefined;
    const mismatch =
      room.mediaType !== mediaType ||
      room.tmdbId !== tmdbId ||
      (room.mediaType === 'tv' && (room.season !== season || room.episode !== episode));
    if (mismatch) {
      onChangeWatchTarget(room.mediaType, room.tmdbId, targetSeason, targetEpisode, true);
    }
  }, [episode, isHost, mediaType, onChangeWatchTarget, room, season, tmdbId]);

  // If host switches titles while hosting, sync the room to the new title
  useEffect(() => {
    if (!room || !isHost || !activeDetails) return;
    const mismatch =
      room.mediaType !== mediaType ||
      room.tmdbId !== tmdbId ||
      (mediaType === 'tv' && (room.season !== season || room.episode !== episode));
    if (mismatch) {
      emitHostSync({
        action: 'change-media',
        mediaType,
        tmdbId,
        season: mediaType === 'tv' ? season : 1,
        episode: mediaType === 'tv' ? episode : 1,
        title: activeTitle,
        playbackSeconds: 0,
        isPlaying: true,
      });
    }
  }, [activeDetails, activeTitle, emitHostSync, episode, isHost, mediaType, room, season, tmdbId]);

  // Apply incoming host playback updates to guest CineSRC iframe
  const applyRemoteStateToIframe = useCallback(
    (targetPlaying: boolean, targetSeconds: number, forceSeek: boolean) => {
      applyingRemoteSyncUntilRef.current = Date.now() + 1400;
      const drift = Math.abs(currentTimeRef.current - targetSeconds);
      if (forceSeek || drift > 2.5) {
        const clamped = Math.max(0, Math.floor(targetSeconds));
        currentTimeRef.current = clamped;
        setCurrentTime(clamped);
        sendCineSrcCommand(iframeRef.current, 'seek', [clamped]);
      }
      setIsPlaying(targetPlaying);
      sendCineSrcCommand(iframeRef.current, targetPlaying ? 'play' : 'pause');
    },
    []
  );

  const lastSyncedRoomCodeRef = useRef<string | null>(null);
  useEffect(() => {
    if (!room || isHost) {
      lastSyncedRoomCodeRef.current = room?.code || null;
      return;
    }
    if (lastSyncedRoomCodeRef.current === room.code) return;
    if (
      room.mediaType === mediaType &&
      room.tmdbId === tmdbId &&
      (room.mediaType === 'movie' || (room.season === season && room.episode === episode))
    ) {
      lastSyncedRoomCodeRef.current = room.code;
      const elapsed = room.isPlaying ? Math.max(0, (Date.now() - room.updatedAtMs) / 1000) : 0;
      applyRemoteStateToIframe(room.isPlaying, room.playbackSeconds + elapsed, true);
    }
  }, [applyRemoteStateToIframe, episode, isHost, mediaType, room, season, tmdbId]);

  useEffect(() => {
    if (!playbackSignal || isHost) return;
    const ev = playbackSignal.event;
    if (ev.mediaType !== mediaType || ev.tmdbId !== tmdbId) return;
    if (ev.mediaType === 'tv' && (ev.season !== season || ev.episode !== episode)) return;
    applyRemoteStateToIframe(ev.isPlaying, ev.playbackSeconds, ev.action === 'seek');
  }, [applyRemoteStateToIframe, episode, isHost, mediaType, playbackSignal, season, tmdbId]);

  // Periodic host heartbeat so guests stay aligned even after buffering
  useEffect(() => {
    if (!room || !isHost) return;
    const interval = window.setInterval(() => {
      if (isPlayingRef.current) {
        emitHostSyncRef.current({
          action: 'heartbeat',
          isPlaying: true,
          playbackSeconds: currentTimeRef.current,
        });
      }
    }, 6000);
    return () => window.clearInterval(interval);
  }, [isHost, room]);

  // Official CineSRC postMessage Event Listener (origin verified, stable subscription)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== CINESRC_ORIGIN) return;
      const parsed = parseCineSrcMessage(event);
      if (!parsed) return;

      const isApplyingRemote = Date.now() < applyingRemoteSyncUntilRef.current;

      switch (parsed.type) {
        case 'cinesrc:ready': {
          setPlayerReady(true);
          setPlayerError(null);
          sendCineSrcCommand(iframeRef.current, 'getVolume');
          const activeRoom = roomRef.current;
          if (activeRoom && !isHostRef.current) {
            const elapsed = activeRoom.isPlaying
              ? Math.max(0, (Date.now() - activeRoom.updatedAtMs) / 1000)
              : 0;
            applyRemoteStateToIframe(activeRoom.isPlaying, activeRoom.playbackSeconds + elapsed, true);
          } else {
            sendCineSrcCommand(iframeRef.current, 'play');
          }
          break;
        }
        case 'cinesrc:play': {
          setPlayerReady(true);
          setIsPlaying(true);
          if (roomRef.current && isHostRef.current && !isApplyingRemote) {
            emitHostSyncRef.current({
              action: 'play',
              isPlaying: true,
              playbackSeconds: parsed.currentTime ?? currentTimeRef.current,
            });
          }
          break;
        }
        case 'cinesrc:pause': {
          setIsPlaying(false);
          const time = parsed.currentTime ?? currentTimeRef.current;
          const dur = parsed.duration ?? durationRef.current;
          persistProgressRef.current(time, dur, false, true);
          if (roomRef.current && isHostRef.current && !isApplyingRemote) {
            emitHostSyncRef.current({
              action: 'pause',
              isPlaying: false,
              playbackSeconds: time,
            });
          }
          break;
        }
        case 'cinesrc:timeupdate': {
          const nextTime = parsed.currentTime ?? currentTimeRef.current;
          const nextDur = parsed.duration ?? durationRef.current;
          if (parsed.currentTime !== undefined) {
            currentTimeRef.current = parsed.currentTime;
            setCurrentTime(parsed.currentTime);
          }
          if (parsed.duration !== undefined) {
            durationRef.current = parsed.duration;
            setDuration(parsed.duration);
          }
          const finished = nextDur > 60 && nextTime / nextDur >= 0.94;
          persistProgressRef.current(nextTime, nextDur, finished, false);
          break;
        }
        case 'cinesrc:seeking': {
          setIsSeeking(true);
          break;
        }
        case 'cinesrc:seeked': {
          setIsSeeking(false);
          const nextTime = parsed.currentTime ?? currentTimeRef.current;
          const nextDur = parsed.duration ?? durationRef.current;
          if (parsed.currentTime !== undefined) {
            currentTimeRef.current = parsed.currentTime;
            setCurrentTime(parsed.currentTime);
          }
          persistProgressRef.current(nextTime, nextDur, false, true);
          if (roomRef.current && isHostRef.current && !isApplyingRemote) {
            emitHostSyncRef.current({
              action: 'seek',
              isPlaying: isPlayingRef.current,
              playbackSeconds: nextTime,
            });
          }
          break;
        }
        case 'cinesrc:volumechange': {
          if (parsed.volume !== undefined) setVolume(parsed.volume);
          if (parsed.muted !== undefined) setMuted(parsed.muted);
          break;
        }
        case 'cinesrc:response': {
          if (parsed.command === 'getVolume' && typeof parsed.result === 'number') {
            setVolume(parsed.result);
          }
          break;
        }
        case 'cinesrc:nextepisode': {
          if (roomRef.current && !isHostRef.current) break;
          // Respect internal episode navigation without reloading iframe unnecessarily
          const fallbackNext = nextEpisodeTargetRef.current;
          const targetSeason = parsed.season ?? fallbackNext?.season;
          const targetEpisode = parsed.episode ?? fallbackNext?.episode;
          if (mediaType === 'tv' && targetSeason && targetEpisode) {
            suppressIframeSyncRef.current = { season: targetSeason, episode: targetEpisode };
            setDisplayEpisodeMeta({ season: targetSeason, episode: targetEpisode });
            setSelectedSeasonTab(targetSeason);
            currentTimeRef.current = 0;
            setCurrentTime(0);
            persistProgressRef.current(0, 0, false, true, {
              season: targetSeason,
              episode: targetEpisode,
            });
            if (roomRef.current && isHostRef.current) {
              emitHostSyncRef.current({
                action: 'change-media',
                mediaType: 'tv',
                tmdbId,
                season: targetSeason,
                episode: targetEpisode,
                title: activeTitleRef.current,
                playbackSeconds: 0,
                isPlaying: true,
              });
            }
            onChangeWatchTarget('tv', tmdbId, targetSeason, targetEpisode, true);
          }
          break;
        }
        case 'cinesrc:ended': {
          setIsPlaying(false);
          const dur = durationRef.current;
          const time = dur || currentTimeRef.current;
          persistProgressRef.current(time, dur, true, true);
          const nextTarget = nextEpisodeTargetRef.current;
          if (
            mediaType === 'tv' &&
            autoNextRef.current &&
            nextTarget &&
            (!roomRef.current || isHostRef.current)
          ) {
            if (roomRef.current && isHostRef.current) {
              emitHostSyncRef.current({
                action: 'change-media',
                mediaType: 'tv',
                tmdbId,
                season: nextTarget.season,
                episode: nextTarget.episode,
                title: activeTitleRef.current,
                playbackSeconds: 0,
                isPlaying: true,
              });
            }
            onChangeWatchTarget('tv', tmdbId, nextTarget.season, nextTarget.episode);
          }
          break;
        }
        case 'cinesrc:error': {
          setPlayerReady(true);
          setPlayerError(
            parsed.message || 'The video stream reported an error. You can retry or switch episodes.'
          );
          break;
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [applyRemoteStateToIframe, mediaType, tmdbId, onChangeWatchTarget]);

  const handleTogglePlayPause = () => {
    if (room && !isHost) return;
    const nextPlaying = !isPlaying;
    setIsPlaying(nextPlaying);
    sendCineSrcCommand(iframeRef.current, nextPlaying ? 'play' : 'pause');
    if (room && isHost) {
      emitHostSync({
        action: nextPlaying ? 'play' : 'pause',
        isPlaying: nextPlaying,
        playbackSeconds: currentTimeRef.current,
      });
    }
  };

  const handleSeekTo = (nextSeconds: number) => {
    if (room && !isHost) return;
    const clamped = Math.max(0, Math.min(duration || nextSeconds, nextSeconds));
    currentTimeRef.current = clamped;
    setCurrentTime(clamped);
    sendCineSrcCommand(iframeRef.current, 'seek', [clamped]);
    if (room && isHost) {
      emitHostSync({
        action: 'seek',
        isPlaying,
        playbackSeconds: clamped,
      });
    }
  };

  const handleResyncGuest = useCallback(() => {
    if (!room) return;
    const elapsed = room.isPlaying ? Math.max(0, (Date.now() - room.updatedAtMs) / 1000) : 0;
    applyRemoteStateToIframe(room.isPlaying, room.playbackSeconds + elapsed, true);
  }, [applyRemoteStateToIframe, room]);

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    setMuted(nextVol === 0);
    sendCineSrcCommand(iframeRef.current, 'setVolume', [nextVol]);
  };

  const handleToggleMute = () => {
    const nextVol = muted || volume === 0 ? 1 : 0;
    handleVolumeChange(nextVol);
  };

  const handleFullscreen = () => {
    const target = playerContainerRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void target.requestFullscreen?.();
    }
  };

  const handleRetryPlayer = () => {
    setPlayerError(null);
    setPlayerReady(false);
    setIframeTarget((prev) => ({ ...prev, reloadNonce: prev.reloadNonce + 1 }));
  };

  const saved = isInWatchlist(mediaType, tmdbId);
  const recommendations =
    (mediaType === 'tv'
      ? tv?.recommendations?.results || tv?.similar?.results
      : movie?.recommendations?.results || movie?.similar?.results) || [];

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-6 pb-20 space-y-8">
      {/* Top Return & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onReturnToDetails(mediaType, tmdbId)}
          className="px-4 py-2 rounded-lg bg-[#0F1420] border border-white/15 hover:border-[#0050AA] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#FFF000]" />
          <span>Return to {mediaType === 'tv' ? 'Show' : 'Movie'} Details</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowPartySetup((prev) => !prev)}
            className={`px-4 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${
              room
                ? 'bg-[#0050AA] border-[#FFF000] text-white'
                : showPartySetup
                  ? 'bg-[#FFF000] border-[#FFF000] text-[#07090F]'
                  : 'bg-[#0F1420] border-white/15 hover:border-[#FFF000] text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {room
                ? `Party ${room.code} · ${room.members.length} watching`
                : 'Watch Together'}
            </span>
          </button>

          {activeDetails && (
            <button
              type="button"
              onClick={() =>
                void toggleWatchlist({
                  tmdbId,
                  mediaType,
                  title: activeTitle,
                  posterPath,
                  backdropPath,
                  releaseYear: activeYear,
                  voteAverage,
                })
              }
              className={`px-4 py-2 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                saved
                  ? 'bg-[#FFF000] border-[#FFF000] text-[#07090F]'
                  : 'bg-[#0F1420] border-white/15 hover:border-white/35 text-white'
              }`}
            >
              {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
              <span>{saved ? 'In My List' : 'Add to My List'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Large Responsive 16:9 CineSRC Video Player + Optional Watch Together Panel */}
      <div
        className={
          room || showPartySetup
            ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
            : 'space-y-3'
        }
      >
        <div className={room || showPartySetup ? 'lg:col-span-8 space-y-3' : 'space-y-3'}>
          <div
            ref={playerContainerRef}
            className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl"
          >
            {!playerReady && !playerError && (
              <div className="absolute inset-0 z-10 bg-[#07090F] flex flex-col items-center justify-center gap-3 pointer-events-none">
                <div className="w-10 h-10 rounded-full border-2 border-[#FFF000] border-t-transparent animate-spin" />
                <p className="text-xs font-mono text-[#CBD5E1]">
                  Connecting to video player...
                </p>
              </div>
            )}

            {playerError && (
              <div className="absolute inset-0 z-20 bg-[#07090F]/95 flex flex-col items-center justify-center p-6 text-center gap-4">
                <AlertTriangle className="w-10 h-10 text-[#E60A14]" />
                <div className="space-y-1 max-w-md">
                  <h2 className="font-display text-lg font-bold text-white">Playback Error</h2>
                  <p className="text-sm text-[#CBD5E1]">{playerError}</p>
                </div>
                <button
                  type="button"
                  onClick={handleRetryPlayer}
                  className="px-5 py-2.5 rounded-lg bg-[#FFF000] text-[#07090F] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Retry Stream</span>
                </button>
              </div>
            )}

            <iframe
              key={`${iframeTarget.mediaType}_${iframeTarget.tmdbId}_${iframeTarget.season}_${iframeTarget.episode}_${iframeTarget.reloadNonce}`}
              ref={iframeRef}
              src={iframeSrc}
              title={`Lidlflix Player — ${activeTitle}`}
              className="w-full h-full border-0"
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              onLoad={() => setPlayerReady(true)}
            />
          </div>

          {/* Companion Player Control & Telemetry Strip */}
          <div className="bg-[#0F1420] border border-white/10 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={Boolean(room && !isHost)}
                onClick={handleTogglePlayPause}
                title={room && !isHost ? 'Host controls playback' : undefined}
                className="px-3.5 py-1.5 rounded-lg bg-[#0050AA] hover:bg-[#0060CC] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="w-8 h-8 rounded-lg bg-[#07090F] border border-white/10 text-white flex items-center justify-center cursor-pointer"
                  aria-label={muted ? 'Unmute' : 'Mute'}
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
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label="Volume"
                  className="w-20 accent-[#FFF000] cursor-pointer"
                />
              </div>

              <span className="text-xs font-mono text-[#CBD5E1] tabular-nums">
                {formatClock(currentTime)}
                {duration > 0 ? ` / ${formatClock(duration)}` : ''}
                {isSeeking ? ' · Seeking' : ''}
              </span>

              {duration > 0 && (
                <input
                  type="range"
                  min={0}
                  max={Math.floor(duration)}
                  step={1}
                  disabled={Boolean(room && !isHost)}
                  value={Math.min(Math.floor(currentTime), Math.floor(duration))}
                  onChange={(e) => handleSeekTo(Number(e.target.value))}
                  aria-label="Seek timeline"
                  className="w-28 sm:w-44 accent-[#FFF000] cursor-pointer disabled:opacity-50"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {mediaType === 'tv' && (
                <>
                  <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoNext}
                      disabled={Boolean(room && !isHost)}
                      onChange={(e) => setAutoNext(e.target.checked)}
                      className="accent-[#FFF000] rounded"
                    />
                    <span>Auto-Next Episode</span>
                  </label>

                  <button
                    type="button"
                    disabled={!prevEpisodeTarget || Boolean(room && !isHost)}
                    onClick={() =>
                      prevEpisodeTarget &&
                      handleManualEpisodeChange(prevEpisodeTarget.season, prevEpisodeTarget.episode)
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#07090F] border border-white/15 hover:border-white/35 text-xs font-semibold text-white inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev Ep</span>
                  </button>

                  <button
                    type="button"
                    disabled={!nextEpisodeTarget || Boolean(room && !isHost)}
                    onClick={() =>
                      nextEpisodeTarget &&
                      handleManualEpisodeChange(nextEpisodeTarget.season, nextEpisodeTarget.episode)
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next Ep</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleFullscreen}
                className="w-8 h-8 rounded-lg bg-[#07090F] border border-white/15 hover:border-[#FFF000] text-white flex items-center justify-center cursor-pointer"
                title="Toggle Fullscreen"
                aria-label="Toggle Fullscreen"
              >
                <Maximize className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {(room || showPartySetup) && (
          <div className="lg:col-span-4">
            <WatchTogetherPanel
              mediaType={mediaType}
              tmdbId={tmdbId}
              season={displayEpisodeMeta.season}
              episode={displayEpisodeMeta.episode}
              title={activeTitle}
              currentTimeSeconds={currentTime}
              isPlaying={isPlaying}
              onResyncGuest={handleResyncGuest}
              onJoinedRoom={(joined) => {
                setShowPartySetup(false);
                onChangeWatchTarget(
                  joined.mediaType,
                  joined.tmdbId,
                  joined.mediaType === 'tv' ? joined.season : undefined,
                  joined.mediaType === 'tv' ? joined.episode : undefined,
                  true
                );
              }}
              onCloseSetup={() => setShowPartySetup(false)}
            />
          </div>
        )}
      </div>

      {/* Movie or Episode Information Underneath */}
      <section className="bg-[#0F1420] border border-white/10 rounded-2xl p-6 space-y-3">
        {metaLoading ? (
          <div className="h-20 bg-[#07090F] rounded-xl animate-pulse" />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#94A3B8] tabular-nums">
              <span className="text-[#FFF000] font-semibold">
                {mediaType === 'tv'
                  ? `S${String(displayEpisodeMeta.season).padStart(2, '0')}E${String(displayEpisodeMeta.episode).padStart(2, '0')}`
                  : 'Movie'}
              </span>
              {activeYear && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activeYear}</span>
                </>
              )}
              {voteAverage > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>★ {voteAverage.toFixed(1)}</span>
                </>
              )}
              {activeEpisodeObj?.runtime && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activeEpisodeObj.runtime}m</span>
                </>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {mediaType === 'tv' && activeEpisodeObj
                ? `${activeTitle} — ${activeEpisodeObj.name}`
                : activeTitle}
            </h1>

            <p className="text-sm sm:text-[15px] text-[#CBD5E1] leading-relaxed max-w-4xl">
              {(mediaType === 'tv' && activeEpisodeObj?.overview) ||
                activeDetails?.overview ||
                'Streaming via CineSRC.'}
            </p>
          </>
        )}
      </section>

      {/* Season & Episode Selection for TV Shows */}
      {mediaType === 'tv' && tv && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-3">
            <h2 className="font-display text-xl font-bold text-white">
              Seasons &amp; Episodes
            </h2>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              {regularSeasons.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSeasonTab(s.season_number)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    selectedSeasonTab === s.season_number
                      ? 'bg-[#0050AA] border-[#0050AA] text-white'
                      : 'bg-[#0F1420] border-white/10 text-[#CBD5E1] hover:border-white/30'
                  }`}
                >
                  Season {s.season_number}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {episodes.map((ep) => {
              const isCurrent =
                ep.season_number === displayEpisodeMeta.season &&
                ep.episode_number === displayEpisodeMeta.episode;
              const still = getTmdbStillUrl(ep.still_path, 'w300');

              return (
                <button
                  key={ep.id}
                  type="button"
                  disabled={Boolean(room && !isHost)}
                  onClick={() => handleManualEpisodeChange(ep.season_number, ep.episode_number)}
                  className={`text-left rounded-xl border overflow-hidden transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                    isCurrent
                      ? 'bg-[#0050AA]/25 border-[#FFF000]'
                      : 'bg-[#0F1420] border-white/10 hover:border-[#0050AA]'
                  }`}
                >
                  {still && (
                    <div className="aspect-video bg-[#07090F]">
                      <img
                        src={still}
                        alt={ep.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-3 space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono text-[#94A3B8] tabular-nums">
                      <span className={isCurrent ? 'text-[#FFF000] font-semibold' : ''}>
                        S{String(ep.season_number).padStart(2, '0')}E
                        {String(ep.episode_number).padStart(2, '0')}
                      </span>
                      {ep.runtime && <span>{ep.runtime}m</span>}
                    </div>
                    <p className="font-display text-sm font-semibold text-white truncate">
                      {ep.name}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Viewer Comments */}
      <CommentsSection
        targetKey={`${mediaType}_${tmdbId}`}
        title={activeTitle}
        mediaType={mediaType}
        seasonNumber={mediaType === 'tv' ? displayEpisodeMeta.season : undefined}
        episodeNumber={mediaType === 'tv' ? displayEpisodeMeta.episode : undefined}
      />

      {/* Recommended Content Underneath */}
      <MediaCarousel
        title="Recommended Next"
        items={recommendations}
        mediaKindOverride={mediaType}
        onSelectDetails={onSelectDetails}
        onQuickWatch={(kind, id) =>
          onChangeWatchTarget(kind, id, kind === 'tv' ? 1 : undefined, kind === 'tv' ? 1 : undefined)
        }
      />
    </div>
  );
}
