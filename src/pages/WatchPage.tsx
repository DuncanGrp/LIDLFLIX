import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  RotateCw,
  Users,
} from 'lucide-react';
import { CommentsSection } from '../components/CommentsSection';
import { LidlflixPlayerControls, PlayerTrackOption } from '../components/LidlflixPlayerControls';
import { MediaCarousel } from '../components/MediaCarousel';
import { ServerSelector } from '../components/ServerSelector';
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
  CineSrcCommand,
  CINESRC_ORIGIN,
  parseCineSrcMessage,
  sendCineSrcCommand,
} from '../utils/cinesrc';
import {
  DEFAULT_STREAMING_SERVER_ID,
  getStreamingServerById,
  StreamingServerId,
} from '../utils/streamingServers';
import {
  parseVidSrcMessage,
  sendVidSrcCommand,
  VIDSRC_BUZZ_ORIGIN,
} from '../utils/vidsrc';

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

const SUBTITLE_STORAGE_KEY = 'lidlflix_subtitle_lang';
const AUDIO_STORAGE_KEY = 'lidlflix_audio_lang';

const SUBTITLE_OPTIONS: PlayerTrackOption[] = [
  { id: 'off', label: 'Off' },
  { id: 'auto', label: 'Auto' },
  { id: 'English', label: 'English' },
  { id: 'Spanish', label: 'Spanish' },
  { id: 'French', label: 'French' },
  { id: 'German', label: 'German' },
  { id: 'Japanese', label: 'Japanese' },
  { id: 'Korean', label: 'Korean' },
  { id: 'Portuguese', label: 'Portuguese' },
  { id: 'Italian', label: 'Italian' },
  { id: 'Arabic', label: 'Arabic' },
];

const AUDIO_OPTIONS: PlayerTrackOption[] = [
  { id: 'default', label: 'Original / Default' },
  { id: 'English', label: 'English' },
  { id: 'Japanese', label: 'Japanese' },
  { id: 'Spanish', label: 'Spanish' },
  { id: 'French', label: 'French' },
  { id: 'German', label: 'German' },
  { id: 'Korean', label: 'Korean' },
];

function readSavedPref(key: string, fallback: string): string {
  try {
    return window.localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeSavedPref(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota errors
  }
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

  // Server & Player State (Server 1 CineSRC loads by default)
  const [activeServerId, setActiveServerId] = useState<StreamingServerId>(
    DEFAULT_STREAMING_SERVER_ID
  );
  const activeServer = useMemo(
    () => getStreamingServerById(activeServerId),
    [activeServerId]
  );
  const isSyncedServer = activeServer.controlMode === 'synced';
  const [isNestedPreviewFrame] = useState(() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  });

  const [playerReady, setPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [autoNext, setAutoNext] = useState(true);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [subtitleLang, setSubtitleLang] = useState(() => readSavedPref(SUBTITLE_STORAGE_KEY, 'off'));
  const [audioLang, setAudioLang] = useState(() => readSavedPref(AUDIO_STORAGE_KEY, 'default'));
  const [trackSeekOverride, setTrackSeekOverride] = useState<number | null>(null);
  const [streamMenuUnlocked, setStreamMenuUnlocked] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);

  const historyEntry = getHistoryEntry(mediaType, tmdbId);

  // Capture initial resume timestamp when switching media/episode (or matching active Watch Party / track reload timestamp)
  const initialSeekSeconds = useMemo(() => {
    if (trackSeekOverride !== null && trackSeekOverride > 5) {
      return Math.floor(trackSeekOverride);
    }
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
  }, [
    iframeTarget.mediaType,
    iframeTarget.tmdbId,
    iframeTarget.season,
    iframeTarget.episode,
    iframeTarget.reloadNonce,
    trackSeekOverride,
  ]);

  const iframeSrc = useMemo(() => {
    const embedOpts = {
      seekSeconds: initialSeekSeconds,
      accentHex: '#FFF000',
      subtitles: subtitleLang === 'off' ? 'off' : 'auto',
      subtitleLang,
      audioLang,
    };
    if (iframeTarget.mediaType === 'tv') {
      return activeServer.buildTvUrl(
        iframeTarget.tmdbId,
        iframeTarget.season,
        iframeTarget.episode,
        embedOpts
      );
    }
    return activeServer.buildMovieUrl(iframeTarget.tmdbId, embedOpts);
  }, [activeServer, audioLang, iframeTarget, initialSeekSeconds, subtitleLang]);

  const suppressIframeSyncRef = useRef<{ season: number; episode: number } | null>(null);
  const prevMediaTargetRef = useRef({ mediaType, tmdbId, season, episode });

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

    const prev = prevMediaTargetRef.current;
    if (
      prev.mediaType !== mediaType ||
      prev.tmdbId !== tmdbId ||
      prev.season !== season ||
      prev.episode !== episode
    ) {
      prevMediaTargetRef.current = { mediaType, tmdbId, season, episode };
      setPlayerReady(false);
      setPlayerError(null);
      setTrackSeekOverride(null);
      setStreamMenuUnlocked(false);
      setCurrentTime(0);
      setDuration(0);
      setIframeTarget((t) => ({
        ...t,
        mediaType,
        tmdbId,
        season,
        episode,
      }));
    }
  }, [mediaType, tmdbId, season, episode]);

  const handleManualEpisodeChange = useCallback(
    (targetSeason: number, targetEpisode: number) => {
      if (room && !isHost) return;
      suppressIframeSyncRef.current = null;
      setPlayerReady(false);
      setPlayerError(null);
      setTrackSeekOverride(null);
      setStreamMenuUnlocked(false);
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

  // Safety timeout so loading overlay clears smoothly if upstream embed suppresses ready event
  useEffect(() => {
    if (playerReady) return;
    const delayMs = isSyncedServer ? 4500 : 2500;
    const t = window.setTimeout(() => setPlayerReady(true), delayMs);
    return () => window.clearTimeout(t);
  }, [iframeSrc, isSyncedServer, playerReady]);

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

  const fallbackDuration = useMemo(() => {
    if (mediaType === 'tv') {
      const epRuntime = activeEpisodeObj?.runtime;
      if (epRuntime && epRuntime > 0) return epRuntime * 60;
      const tvRuntime = tv?.episode_run_time?.[0];
      if (tvRuntime && tvRuntime > 0) return tvRuntime * 60;
      return 45 * 60;
    }
    const movieRuntime = movie?.runtime;
    if (movieRuntime && movieRuntime > 0) return movieRuntime * 60;
    return 115 * 60;
  }, [activeEpisodeObj?.runtime, mediaType, movie?.runtime, tv?.episode_run_time]);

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
      queueMicrotask(() => {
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
  const playbackRateRef = useRef(playbackRate);
  const nextEpisodeTargetRef = useRef(nextEpisodeTarget);
  const persistProgressRef = useRef(persistProgress);
  const activeTitleRef = useRef(activeTitle);
  const roomRef = useRef(room);
  const isHostRef = useRef(isHost);
  const emitHostSyncRef = useRef(emitHostSync);
  const activeServerIdRef = useRef<StreamingServerId>(activeServerId);
  const applyingRemoteSyncUntilRef = useRef(0);

  useEffect(() => {
    activeServerIdRef.current = activeServerId;
  }, [activeServerId]);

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
    playbackRateRef.current = playbackRate;
  }, [playbackRate]);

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

  // Helper to send playback commands to whichever server iframe is active
  const sendActivePlayerCommand = useCallback(
    (command: CineSrcCommand, args: unknown[] = []) => {
      if (activeServerIdRef.current === 'cinesrc') {
        sendCineSrcCommand(iframeRef.current, command, args);
        return;
      }
      if (
        command === 'play' ||
        command === 'pause' ||
        command === 'seek' ||
        command === 'setVolume' ||
        command === 'setPlaybackRate'
      ) {
        sendVidSrcCommand(iframeRef.current, command, args);
      }
    },
    []
  );

  // Track last native timeupdate from VidSrc.buzz so local timer fallback stays silent if embed reports time
  const lastVidSrcNativeTickRef = useRef(0);

  // Official CineSRC & Best-Effort VidSrc.buzz postMessage Event Listener
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (activeServerIdRef.current === 'vidsrc_buzz') {
        if (event.origin !== VIDSRC_BUZZ_ORIGIN) return;
        const vidParsed = parseVidSrcMessage(event);
        if (!vidParsed) return;
        switch (vidParsed.type) {
          case 'play':
            setPlayerReady(true);
            setIsPlaying(true);
            break;
          case 'pause':
            setIsPlaying(false);
            break;
          case 'timeupdate':
            lastVidSrcNativeTickRef.current = Date.now();
            if (vidParsed.currentTime !== undefined) {
              currentTimeRef.current = vidParsed.currentTime;
              setCurrentTime(vidParsed.currentTime);
            }
            if (vidParsed.duration !== undefined && vidParsed.duration > 0) {
              durationRef.current = vidParsed.duration;
              setDuration(vidParsed.duration);
            }
            persistProgressRef.current(
              vidParsed.currentTime ?? currentTimeRef.current,
              vidParsed.duration ?? (durationRef.current || fallbackDuration),
              false,
              false
            );
            break;
          case 'volumechange':
            if (vidParsed.volume !== undefined) setVolume(vidParsed.volume);
            if (vidParsed.muted !== undefined) setMuted(vidParsed.muted);
            break;
          case 'ended':
            setIsPlaying(false);
            break;
        }
        return;
      }

      if (activeServerIdRef.current !== 'cinesrc') return;
      if (event.origin !== CINESRC_ORIGIN) return;
      const parsed = parseCineSrcMessage(event);
      if (!parsed) return;

      const isApplyingRemote = Date.now() < applyingRemoteSyncUntilRef.current;

      switch (parsed.type) {
        case 'cinesrc:ready': {
          setPlayerReady(true);
          setPlayerError(null);
          sendCineSrcCommand(iframeRef.current, 'getVolume');
          sendCineSrcCommand(iframeRef.current, 'getDuration');
          sendCineSrcCommand(iframeRef.current, 'getCurrentTime');
          if (playbackRateRef.current !== 1) {
            sendCineSrcCommand(iframeRef.current, 'setPlaybackRate', [playbackRateRef.current]);
          }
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
          } else if (
            parsed.command === 'getDuration' &&
            typeof parsed.result === 'number' &&
            Number.isFinite(parsed.result) &&
            parsed.result > 0
          ) {
            durationRef.current = parsed.result;
            setDuration(parsed.result);
          } else if (
            parsed.command === 'getCurrentTime' &&
            typeof parsed.result === 'number' &&
            Number.isFinite(parsed.result) &&
            parsed.result >= 0
          ) {
            currentTimeRef.current = parsed.result;
            setCurrentTime(parsed.result);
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
  }, [applyRemoteStateToIframe, fallbackDuration, mediaType, tmdbId, onChangeWatchTarget]);

  // Fallback playback clock for Server 2 when VidSrc.buzz does not emit native timeupdate messages
  useEffect(() => {
    if (isSyncedServer || !isPlaying) return;
    const targetDuration = duration > 0 ? duration : fallbackDuration;
    const interval = window.setInterval(() => {
      if (Date.now() - lastVidSrcNativeTickRef.current < 2200) return;
      const next = Math.min(targetDuration, currentTimeRef.current + playbackRateRef.current);
      currentTimeRef.current = next;
      setCurrentTime(next);
      const finished = targetDuration > 60 && next / targetDuration >= 0.94;
      persistProgressRef.current(next, targetDuration, finished, false);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [duration, fallbackDuration, isPlaying, isSyncedServer]);

  const handleTogglePlayPause = useCallback(() => {
    if (room && !isHost) return;
    const nextPlaying = !isPlaying;
    setIsPlaying(nextPlaying);
    sendActivePlayerCommand(nextPlaying ? 'play' : 'pause');
    if (room && isHost) {
      emitHostSync({
        action: nextPlaying ? 'play' : 'pause',
        isPlaying: nextPlaying,
        playbackSeconds: currentTimeRef.current,
      });
    }
  }, [emitHostSync, isHost, isPlaying, room, sendActivePlayerCommand]);

  const handleSeekTo = useCallback(
    (nextSeconds: number) => {
      if (room && !isHost) return;
      const maxDur = duration > 0 ? duration : fallbackDuration;
      const clamped = Math.max(0, Math.min(maxDur || nextSeconds, nextSeconds));
      currentTimeRef.current = clamped;
      setCurrentTime(clamped);
      sendActivePlayerCommand('seek', [clamped]);
      if (room && isHost) {
        emitHostSync({
          action: 'seek',
          isPlaying,
          playbackSeconds: clamped,
        });
      }
    },
    [duration, emitHostSync, fallbackDuration, isHost, isPlaying, room, sendActivePlayerCommand]
  );

  const handleResyncGuest = useCallback(() => {
    if (!room) return;
    const elapsed = room.isPlaying ? Math.max(0, (Date.now() - room.updatedAtMs) / 1000) : 0;
    applyRemoteStateToIframe(room.isPlaying, room.playbackSeconds + elapsed, true);
  }, [applyRemoteStateToIframe, room]);

  const handleVolumeChange = useCallback(
    (nextVol: number) => {
      setVolume(nextVol);
      setMuted(nextVol === 0);
      sendActivePlayerCommand('setVolume', [nextVol]);
    },
    [sendActivePlayerCommand]
  );

  const handleToggleMute = useCallback(() => {
    const nextVol = muted || volume === 0 ? 1 : 0;
    handleVolumeChange(nextVol);
  }, [handleVolumeChange, muted, volume]);

  const handleFullscreen = useCallback(() => {
    const target = playerContainerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    if (!target) return;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    if (document.fullscreenElement || doc.webkitFullscreenElement) {
      if (document.exitFullscreen) {
        void document.exitFullscreen();
      } else {
        void doc.webkitExitFullscreen?.();
      }
    } else if (target.requestFullscreen) {
      void target.requestFullscreen();
    } else {
      void target.webkitRequestFullscreen?.();
    }
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const fsEl = document.fullscreenElement || doc.webkitFullscreenElement || null;
      setIsFullscreen(fsEl === playerContainerRef.current);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, []);

  useEffect(() => {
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
        handleFullscreen();
        return;
      }

      const activeMaxDuration = duration > 0 ? duration : fallbackDuration;

      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        handleTogglePlayPause();
      } else if (e.key === 'ArrowLeft' && activeMaxDuration > 0) {
        e.preventDefault();
        handleSeekTo(Math.max(0, currentTimeRef.current - 10));
      } else if (e.key === 'ArrowRight' && activeMaxDuration > 0) {
        e.preventDefault();
        handleSeekTo(Math.min(activeMaxDuration, currentTimeRef.current + 10));
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    duration,
    fallbackDuration,
    handleFullscreen,
    handleSeekTo,
    handleToggleMute,
    handleTogglePlayPause,
  ]);

  const handleSelectSubtitle = useCallback((nextLang: string) => {
    setSubtitleLang(nextLang);
    writeSavedPref(SUBTITLE_STORAGE_KEY, nextLang);
    setTrackSeekOverride(Math.floor(currentTimeRef.current));
    setPlayerReady(false);
    setPlayerError(null);
    setIframeTarget((prev) => ({ ...prev, reloadNonce: prev.reloadNonce + 1 }));
  }, []);

  const handleSelectAudio = useCallback((nextAudio: string) => {
    setAudioLang(nextAudio);
    writeSavedPref(AUDIO_STORAGE_KEY, nextAudio);
    setTrackSeekOverride(Math.floor(currentTimeRef.current));
    setPlayerReady(false);
    setPlayerError(null);
    setIframeTarget((prev) => ({ ...prev, reloadNonce: prev.reloadNonce + 1 }));
  }, []);

  const handleChangePlaybackRate = useCallback(
    (rate: number) => {
      setPlaybackRate(rate);
      sendActivePlayerCommand('setPlaybackRate', [rate]);
    },
    [sendActivePlayerCommand]
  );

  const handleRetryPlayer = () => {
    setPlayerError(null);
    setPlayerReady(false);
    setTrackSeekOverride(isSyncedServer ? Math.floor(currentTimeRef.current) : null);
    setIframeTarget((prev) => ({ ...prev, reloadNonce: prev.reloadNonce + 1 }));
  };

  const handleSelectServer = useCallback(
    (nextServerId: StreamingServerId) => {
      if (nextServerId === activeServerId) return;
      setActiveServerId(nextServerId);
      setPlayerError(null);
      setPlayerReady(false);
      setStreamMenuUnlocked(false);
      setIsPlaying(false);
      setIsSeeking(false);
      setTrackSeekOverride(
        nextServerId === 'cinesrc' && currentTimeRef.current > 5
          ? Math.floor(currentTimeRef.current)
          : null
      );
      setIframeTarget((prev) => ({ ...prev, reloadNonce: prev.reloadNonce + 1 }));
    },
    [activeServerId]
  );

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
              <div className="absolute inset-0 z-20 bg-[#07090F] flex flex-col items-center justify-center gap-3 pointer-events-none">
                <div className="w-10 h-10 rounded-full border-2 border-[#FFF000] border-t-transparent animate-spin" />
                <p className="text-xs font-mono text-[#CBD5E1]">
                  Connecting to {activeServer.name}...
                </p>
              </div>
            )}

            {playerError && (
              <div className="absolute inset-0 z-30 bg-[#07090F]/95 flex flex-col items-center justify-center p-6 text-center gap-4">
                <AlertTriangle className="w-10 h-10 text-[#E60A14]" />
                <div className="space-y-1 max-w-md">
                  <h2 className="font-display text-lg font-bold text-white">Playback Error</h2>
                  <p className="text-sm text-[#CBD5E1]">{playerError}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleRetryPlayer}
                    className="px-4 py-2 rounded-lg bg-[#FFF000] hover:brightness-95 text-[#07090F] text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer shadow-lg transition-transform active:scale-95"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Retry Stream</span>
                  </button>
                  {activeServer.id !== 'vidsrc_buzz' && (
                    <button
                      type="button"
                      onClick={() => handleSelectServer('vidsrc_buzz')}
                      className="px-4 py-2 rounded-lg bg-[#0050AA] hover:bg-[#0060CC] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      Try Server 2 (VidSrc.buzz)
                    </button>
                  )}
                </div>
              </div>
            )}

            <iframe
              key={`${activeServer.id}_${iframeTarget.mediaType}_${iframeTarget.tmdbId}_${iframeTarget.season}_${iframeTarget.episode}_${iframeTarget.reloadNonce}`}
              ref={iframeRef}
              src={iframeSrc}
              title={`Lidlflix Player — ${activeTitle} (${activeServer.name})`}
              className={`w-full h-full border-0 ${
                streamMenuUnlocked ? 'pointer-events-auto' : 'pointer-events-none select-none'
              }`}
              allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
              allowFullScreen
              referrerPolicy={activeServer.referrerPolicy}
              onLoad={() => setPlayerReady(true)}
            />

            <LidlflixPlayerControls
              key={activeServer.id}
              title={activeTitle}
              subtitle={
                mediaType === 'tv'
                  ? `S${String(displayEpisodeMeta.season).padStart(2, '0')}E${String(displayEpisodeMeta.episode).padStart(2, '0')}${
                      activeEpisodeObj?.name ? ` · ${activeEpisodeObj.name}` : ''
                    }`
                  : activeYear || undefined
              }
              isPlaying={isPlaying}
              isSeeking={isSeeking}
              currentTime={currentTime}
              duration={duration > 0 ? duration : fallbackDuration}
              volume={volume}
              muted={muted}
              isFullscreen={isFullscreen}
              controlsLocked={Boolean(room && !isHost)}
              hideCenterPlay={!playerReady || Boolean(playerError)}
              onTogglePlayPause={handleTogglePlayPause}
              onSeekTo={handleSeekTo}
              onVolumeChange={handleVolumeChange}
              onToggleMute={handleToggleMute}
              onToggleFullscreen={handleFullscreen}
              subtitleOptions={SUBTITLE_OPTIONS}
              selectedSubtitleId={subtitleLang}
              onSelectSubtitle={handleSelectSubtitle}
              audioOptions={AUDIO_OPTIONS}
              selectedAudioId={audioLang}
              onSelectAudio={handleSelectAudio}
              playbackRate={playbackRate}
              onChangePlaybackRate={handleChangePlaybackRate}
              streamMenuUnlocked={streamMenuUnlocked}
              onToggleStreamMenu={() => setStreamMenuUnlocked((prev) => !prev)}
              showEpisodeControls={mediaType === 'tv'}
              autoNext={autoNext}
              onToggleAutoNext={setAutoNext}
              hasPrevEpisode={Boolean(prevEpisodeTarget)}
              hasNextEpisode={Boolean(nextEpisodeTarget)}
              onPrevEpisode={() =>
                prevEpisodeTarget &&
                handleManualEpisodeChange(prevEpisodeTarget.season, prevEpisodeTarget.episode)
              }
              onNextEpisode={() =>
                nextEpisodeTarget &&
                handleManualEpisodeChange(nextEpisodeTarget.season, nextEpisodeTarget.episode)
              }
            />
          </div>

          {isNestedPreviewFrame && activeServer.id === 'vidsrc_buzz' && (
            <div className="rounded-xl bg-[#0F1420] border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#CBD5E1]">
              <span>
                VidSrc.buzz blocks nested preview frames (like the AI Studio preview pane). Open the app in its own browser tab for Server 2, or use Server 1 here.
              </span>
              <button
                type="button"
                onClick={() => handleSelectServer('cinesrc')}
                className="px-3 py-1.5 rounded-lg bg-[#FFF000] text-[#07090F] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Use Server 1
              </button>
            </div>
          )}

          {room && !isSyncedServer && (
            <div className="rounded-xl bg-[#0F1420] border border-white/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#CBD5E1]">
              <span>
                Watch Together room synchronization requires Server 1 (CineSRC). Server 2 plays independently.
              </span>
              <button
                type="button"
                onClick={() => handleSelectServer('cinesrc')}
                className="px-3 py-1.5 rounded-lg bg-[#FFF000] text-[#07090F] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Switch to Server 1
              </button>
            </div>
          )}

          {/* Server Switcher & Quick Controls Bar Under Player */}
          <ServerSelector
            activeServerId={activeServer.id}
            onSelectServer={handleSelectServer}
            onReloadStream={handleRetryPlayer}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleFullscreen}
            isTv={mediaType === 'tv'}
            hasPrevEpisode={Boolean(prevEpisodeTarget)}
            hasNextEpisode={Boolean(nextEpisodeTarget)}
            onPrevEpisode={() =>
              prevEpisodeTarget &&
              handleManualEpisodeChange(prevEpisodeTarget.season, prevEpisodeTarget.episode)
            }
            onNextEpisode={() =>
              nextEpisodeTarget &&
              handleManualEpisodeChange(nextEpisodeTarget.season, nextEpisodeTarget.episode)
            }
          />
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
                `Streaming via ${activeServer.name}.`}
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
