import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  Flag,
  Minimize,
  Play,
  RotateCw,
  Search,
  SkipForward,
  Users,
  X,
} from 'lucide-react';
import { CommentsSection } from '../components/CommentsSection';
import {
  LidlflixPlayerControls,
  PlayerEpisodeOption,
  PlayerSeasonOption,
  PlayerTrackOption,
  PlayerUpNextInfo,
} from '../components/LidlflixPlayerControls';
import { MediaCarousel } from '../components/MediaCarousel';
import { PreRollIntroPlayer } from '../components/PreRollIntroPlayer';
import { QualityBadge } from '../components/QualityBadge';
import { ReportStreamModal } from '../components/ReportStreamModal';
import { ServerSelector } from '../components/ServerSelector';
import { StreamingAvailabilityBadges } from '../components/StreamingAvailabilityBadges';
import { WatchTogetherPanel } from '../components/WatchTogetherPanel';
import type { WatchPartyTitleSelection } from '../components/WatchPartyTitleFinder';
import { useLibrary } from '../context/LibraryContext';
import { useMediaQuality } from '../hooks/useMediaQuality';
import { usePlayerFullscreen } from '../hooks/usePlayerFullscreen';
import { useWatchTimeTracker } from '../hooks/useWatchTimeTracker';
import { usePresence } from '../context/PresenceContext';
import { useProfile } from '../context/ProfileContext';
import { useSiteConfig } from '../context/SiteConfigContext';
import { useWatchParty } from '../context/WatchPartyContext';
import { recordMediaWatchInFirestore } from '../services/firebaseAdmin';
import {
  getMediaTitle,
  getMediaYear,
  getMovieDetails,
  getSkipSegments,
  getTmdbStillUrl,
  getTvDetails,
  getTvSeasonDetails,
  resolveApiBase,
  SkipSegment,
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
import { parseBackupPlayerMessage } from '../utils/backupPlayer';
import {
  CINESRC_SERVERS,
  CineSrcServerOption,
  fetchLiveCineSrcServers,
  getCineSrcServerById,
  getNextCineSrcServerId,
  readPreferredCineSrcServer,
  type ServerHealthStatus,
  writePreferredCineSrcServer,
} from '../utils/streamingServers';
import { sanitizeIntroVideoUrlOrEmpty } from '../utils/introVideo';
import { detectIOSInAppBrowser } from '../utils/inAppBrowser';
import { copyTextToClipboard } from '../utils/clipboard';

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
  onOpenBodyCam?: (videoId: string, replaceUrl?: boolean) => void;
  livePlayback?: { startsAtMs: number; endsAtMs?: number };
  /** Next film in an active Movie Marathon — enables Netflix-style Up Next autoplay for movies. */
  marathonNext?: {
    title: string;
    imageUrl?: string;
    runtimeMinutes?: number;
    caption?: string;
  } | null;
  onPlayMarathonNext?: () => void;
}

const SUBTITLE_STORAGE_KEY = 'lidlflix_subtitle_lang';
const AUDIO_STORAGE_KEY = 'lidlflix_audio_lang';
const AUTO_SKIP_STORAGE_KEY = 'lidlflix_auto_skip_intro';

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

const SUBTITLE_CODE_TO_LABEL: Record<string, string> = {
  off: 'off',
  auto: 'auto',
  en: 'English',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  ja: 'Japanese',
  ko: 'Korean',
  ar: 'Arabic',
};

function normalizeSubtitlePref(pref?: string): string {
  if (!pref) return 'off';
  const trimmed = pref.trim();
  const mapped = SUBTITLE_CODE_TO_LABEL[trimmed.toLowerCase()];
  if (mapped) return mapped;
  const exact = SUBTITLE_OPTIONS.find((opt) => opt.id.toLowerCase() === trimmed.toLowerCase());
  return exact ? exact.id : 'off';
}

export function WatchPage({
  mediaType,
  tmdbId,
  season = 1,
  episode = 1,
  onReturnToDetails,
  onSelectDetails,
  onChangeWatchTarget,
  onOpenBodyCam,
  livePlayback,
  marathonNext = null,
  onPlayMarathonNext,
}: WatchPageProps) {
  const { isInWatchlist, toggleWatchlist, getHistoryEntry, saveWatchProgress } = useLibrary();
  const { setWatchingActivity } = usePresence();
  const { activeProfile } = useProfile();
  const { siteConfig, isBackupPlayerEnabled } = useSiteConfig();
  const {
    room,
    isHost,
    connectionStatus,
    playbackSignal,
    emitHostSync,
    playQueueItem,
    reactions,
    sendReaction,
  } = useWatchParty();

  const playerContainerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const recordedStatKeyRef = useRef<string>('');
  const isLiveRoom = Boolean(livePlayback);
  const livePlaybackRef = useRef(livePlayback);
  livePlaybackRef.current = livePlayback;
  const marathonNextRef = useRef(marathonNext);
  marathonNextRef.current = marathonNext;
  const onPlayMarathonNextRef = useRef(onPlayMarathonNext);
  onPlayMarathonNextRef.current = onPlayMarathonNext;

  const [showPartySetup, setShowPartySetup] = useState(false);
  const [showMobileSheet, setShowMobileSheet] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportDefaultScope, setReportDefaultScope] = useState<'episode' | 'season'>('episode');
  const [reportSeasonOverride, setReportSeasonOverride] = useState<number | null>(null);
  const [guestNeedsGesture, setGuestNeedsGesture] = useState(false);
  const [syncBanner, setSyncBanner] = useState<{ id: number; message: string } | null>(null);
  const [movie, setMovie] = useState<TmdbMovieDetails | null>(null);
  const [tv, setTv] = useState<TmdbTvDetails | null>(null);
  const [seasonData, setSeasonData] = useState<TmdbSeasonDetails | null>(null);
  const [seasonLoading, setSeasonLoading] = useState(false);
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

  // CineSRC Server & Player State
  const [cineSrcServers, setCineSrcServers] = useState<CineSrcServerOption[]>(CINESRC_SERVERS);
  const [selectedCineSrcServer, setSelectedCineSrcServer] = useState<string>(() =>
    readPreferredCineSrcServer()
  );
  const [activeCineSrcSourceId, setActiveCineSrcSourceId] = useState<string | null>(null);
  const safePreRollUrl = useMemo(
    () =>
      siteConfig.introEnabled
        ? sanitizeIntroVideoUrlOrEmpty(siteConfig.introVideoUrl, 500)
        : '',
    [siteConfig.introEnabled, siteConfig.introVideoUrl]
  );
  const preRollKey = `${iframeTarget.mediaType}_${iframeTarget.tmdbId}_${
    iframeTarget.mediaType === 'tv' ? `${iframeTarget.season}_${iframeTarget.episode}` : 'm'
  }`;
  const [completedPreRollKey, setCompletedPreRollKey] = useState<string>('');
  const showPreRoll = !isLiveRoom && Boolean(safePreRollUrl && completedPreRollKey !== preRollKey);
  const showPreRollRef = useRef(showPreRoll);
  showPreRollRef.current = showPreRoll;
  const preRollReleasingRef = useRef(false);
  const autoPlayAfterPreRollRef = useRef(false);
  const cineSrcReadyRef = useRef(false);
  const preRollWarmedRef = useRef(false);
  const preRollRewoundRef = useRef(false);
  const preRollAutoRetryCountRef = useRef(0);
  const preRollLastHoldAtRef = useRef(0);
  const preRollHandoffTimerRef = useRef<number | null>(null);
  const preRollVolumeRampTimersRef = useRef<number[]>([]);
  const ignoreVolumeEventsUntilRef = useRef(0);
  const restoreVolumeTargetRef = useRef(1);
  const isUsingBackupPlayer = isBackupPlayerEnabled(
    iframeTarget.mediaType,
    iframeTarget.tmdbId,
    iframeTarget.mediaType === 'tv' ? iframeTarget.season : 0,
    iframeTarget.mediaType === 'tv' ? iframeTarget.episode : 0
  );
  const [backupStreamState, setBackupStreamState] = useState<{
    loading: boolean;
    embedUrl: string;
    origin: string;
    supportsOverlay: boolean;
    error: string | null;
  }>({
    loading: false,
    embedUrl: '',
    origin: '',
    supportsOverlay: false,
    error: null,
  });
  const backupSupportsEvents = isUsingBackupPlayer && backupStreamState.supportsOverlay;
  // EmbedMaster / CodeSpecters public embeds do not accept reliable cross-origin playback commands
  // (play/pause/seek), so keep the native player directly interactive instead of placing a blocking overlay over it.
  const hasOverlayControls = !isUsingBackupPlayer;
  const hasOverlayControlsRef = useRef(hasOverlayControls);
  hasOverlayControlsRef.current = hasOverlayControls;

  useEffect(() => {
    let cancelled = false;
    void fetchLiveCineSrcServers().then((liveServers) => {
      if (!cancelled && liveServers.length > 0) {
        setCineSrcServers(liveServers);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const [playerReady, setPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [autoNext, setAutoNext] = useState(() => {
    return activeProfile?.preferences?.autoplayNextEpisode !== undefined
      ? activeProfile.preferences.autoplayNextEpisode
      : true;
  });
  const [playbackRate, setPlaybackRate] = useState(1);
  const [subtitleLang, setSubtitleLang] = useState(() => {
    const pref = activeProfile?.preferences?.defaultSubtitles;
    if (pref) return normalizeSubtitlePref(pref);
    return normalizeSubtitlePref(readSavedPref(SUBTITLE_STORAGE_KEY, 'off'));
  });

  useEffect(() => {
    if (activeProfile?.preferences?.autoplayNextEpisode !== undefined) {
      setAutoNext(activeProfile.preferences.autoplayNextEpisode);
    }
    if (activeProfile?.preferences?.defaultSubtitles) {
      setSubtitleLang(normalizeSubtitlePref(activeProfile.preferences.defaultSubtitles));
    }
  }, [activeProfile?.preferences?.autoplayNextEpisode, activeProfile?.preferences?.defaultSubtitles]);
  const [audioLang, setAudioLang] = useState(() => readSavedPref(AUDIO_STORAGE_KEY, 'default'));
  const [autoSkipIntro, setAutoSkipIntro] = useState(
    () => readSavedPref(AUTO_SKIP_STORAGE_KEY, 'false') === 'true'
  );
  const [skipSegments, setSkipSegments] = useState<SkipSegment[]>([]);
  const [dismissedSkipKeys, setDismissedSkipKeys] = useState<Record<string, boolean>>({});
  const [trackSeekOverride, setTrackSeekOverride] = useState<number | null>(null);
  // iOS in-app browsers (WhatsApp, Instagram, Messenger...) block autoplay, so hand the embed its own controls
  const [iosInAppBrowser] = useState(() => detectIOSInAppBrowser());
  const preferNativePlayer = iosInAppBrowser !== null;
  const [streamMenuUnlocked, setStreamMenuUnlocked] = useState(preferNativePlayer);
  const [iosLinkCopied, setIosLinkCopied] = useState(false);
  useWatchTimeTracker(isPlaying);
  const {
    isFullscreen,
    isPseudoFullscreen,
    toggleFullscreen: handleFullscreen,
    exitFullscreen,
  } = usePlayerFullscreen(playerContainerRef);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [serverHealth, setServerHealth] = useState<Record<string, ServerHealthStatus>>({});
  const serverHealthRef = useRef(serverHealth);
  serverHealthRef.current = serverHealth;
  const [streamStalled, setStreamStalled] = useState(false);
  const [stallBannerDismissed, setStallBannerDismissed] = useState(false);
  const [menuToggleRequest, setMenuToggleRequest] = useState<{
    menu: 'subtitles' | 'audio' | 'episodes';
    nonce: number;
  } | null>(null);
  const [episodeSearchQuery, setEpisodeSearchQuery] = useState('');
  const [lastSeenMobileChatCount, setLastSeenMobileChatCount] = useState(0);

  const historyEntry = getHistoryEntry(mediaType, tmdbId);
  const historyEntryRef = useRef(historyEntry);
  historyEntryRef.current = historyEntry;
  const roomForSeekRef = useRef(room);
  roomForSeekRef.current = room;
  const isHostForSeekRef = useRef(isHost);
  isHostForSeekRef.current = isHost;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const selectedCineSrcServerRef = useRef(selectedCineSrcServer);
  selectedCineSrcServerRef.current = selectedCineSrcServer;
  const activeCineSrcSourceIdRef = useRef(activeCineSrcSourceId);
  activeCineSrcSourceIdRef.current = activeCineSrcSourceId;
  const cineSrcServersRef = useRef(cineSrcServers);
  cineSrcServersRef.current = cineSrcServers;

  // Capture initial resume timestamp ONLY when target movie/episode, track reload, or manual reload changes.
  // Never recompute on progress updates (pause/timeupdate/seek) or Watch Party heartbeats, or the iframe will reload.
  const liveStartMs = livePlayback?.startsAtMs ?? 0;
  const initialSeekSeconds = useMemo(() => {
    if (liveStartMs > 0) {
      return Math.max(0, Math.floor((Date.now() - liveStartMs) / 1000));
    }
    if (trackSeekOverride !== null && trackSeekOverride > 0) {
      return Math.floor(trackSeekOverride);
    }
    const activeRoom = roomForSeekRef.current;
    const host = isHostForSeekRef.current;
    if (
      activeRoom &&
      !host &&
      activeRoom.mediaType === iframeTarget.mediaType &&
      activeRoom.tmdbId === iframeTarget.tmdbId &&
      (activeRoom.mediaType === 'movie' ||
        (activeRoom.season === iframeTarget.season && activeRoom.episode === iframeTarget.episode))
    ) {
      const elapsed = activeRoom.isPlaying
        ? Math.max(0, (Date.now() - activeRoom.updatedAtMs) / 1000)
        : 0;
      return Math.max(0, Math.floor(activeRoom.playbackSeconds + elapsed));
    }
    const savedEntry = historyEntryRef.current;
    if (!savedEntry || savedEntry.completed) return 0;
    if (iframeTarget.mediaType === 'tv') {
      if (
        savedEntry.seasonNumber === iframeTarget.season &&
        savedEntry.episodeNumber === iframeTarget.episode &&
        savedEntry.progressSeconds > 10
      ) {
        return Math.floor(savedEntry.progressSeconds);
      }
      return 0;
    }
    return savedEntry.progressSeconds > 10 ? Math.floor(savedEntry.progressSeconds) : 0;
  }, [
    iframeTarget.episode,
    iframeTarget.mediaType,
    iframeTarget.reloadNonce,
    iframeTarget.season,
    iframeTarget.tmdbId,
    liveStartMs,
    trackSeekOverride,
  ]);

  // Resolve backup stream strictly server-side so no API key ever reaches the browser
  useEffect(() => {
    if (!isUsingBackupPlayer) {
      setBackupStreamState({
        loading: false,
        embedUrl: '',
        origin: '',
        supportsOverlay: false,
        error: null,
      });
      return;
    }

    let cancelled = false;
    setBackupStreamState({
      loading: true,
      embedUrl: '',
      origin: '',
      supportsOverlay: false,
      error: null,
    });
    setPlayerReady(false);
    setPlayerError(null);
    setStreamMenuUnlocked(preferNativePlayer);
    setIsPlaying(false);
    setIsSeeking(false);

    const base = resolveApiBase();
    const params = new URLSearchParams({
      mediaType: iframeTarget.mediaType,
      tmdbId: String(iframeTarget.tmdbId),
    });
    if (iframeTarget.mediaType === 'tv') {
      params.set('season', String(iframeTarget.season));
      params.set('episode', String(iframeTarget.episode));
    }

    void fetch(`${base}/api/backup-player/resolve?${params.toString()}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          embedUrl?: string;
          origin?: string;
          supportsOverlay?: boolean;
          error?: string;
        } | null;
        if (!res.ok || !data?.embedUrl || !data?.origin) {
          throw new Error(data?.error || 'Could not load this video stream right now.');
        }
        if (!cancelled) {
          setBackupStreamState({
            loading: false,
            embedUrl: data.embedUrl,
            origin: data.origin,
            supportsOverlay: Boolean(data.supportsOverlay),
            error: null,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const message =
            err instanceof Error ? err.message : 'Could not load this video stream right now.';
          setBackupStreamState({
            loading: false,
            embedUrl: '',
            origin: '',
            supportsOverlay: false,
            error: message,
          });
          setPlayerReady(true);
          setPlayerError(message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    iframeTarget.episode,
    iframeTarget.mediaType,
    iframeTarget.reloadNonce,
    iframeTarget.season,
    iframeTarget.tmdbId,
    isUsingBackupPlayer,
  ]);

  const iframeSrc = useMemo(() => {
    if (isUsingBackupPlayer) {
      return backupStreamState.embedUrl;
    }
    const embedOpts = {
      startTimeSeconds: initialSeekSeconds,
      preferredServerId: selectedCineSrcServer,
      accentHex: '#F8F7F3',
      subtitles: subtitleLang === 'off' ? 'off' : 'auto',
      subtitleLang,
      audioLang,
    };
    if (iframeTarget.mediaType === 'tv') {
      return buildCineSrcTvUrl(
        iframeTarget.tmdbId,
        iframeTarget.season,
        iframeTarget.episode,
        embedOpts
      );
    }
    return buildCineSrcMovieUrl(iframeTarget.tmdbId, embedOpts);
  }, [
    audioLang,
    backupStreamState.embedUrl,
    iframeTarget,
    initialSeekSeconds,
    isUsingBackupPlayer,
    selectedCineSrcServer,
    subtitleLang,
  ]);

  const initialSeekRef = useRef(initialSeekSeconds);
  initialSeekRef.current = initialSeekSeconds;

  // Reset pre-roll preload/handoff flags cleanly whenever target movie/episode changes
  useEffect(() => {
    preRollReleasingRef.current = false;
    autoPlayAfterPreRollRef.current = false;
    cineSrcReadyRef.current = false;
    preRollWarmedRef.current = false;
    preRollRewoundRef.current = false;
    preRollAutoRetryCountRef.current = 0;
    preRollLastHoldAtRef.current = 0;
    ignoreVolumeEventsUntilRef.current = 0;
    if (preRollHandoffTimerRef.current !== null) {
      window.clearTimeout(preRollHandoffTimerRef.current);
      preRollHandoffTimerRef.current = null;
    }
    preRollVolumeRampTimersRef.current.forEach((id) => window.clearTimeout(id));
    preRollVolumeRampTimersRef.current = [];
    return () => {
      if (preRollHandoffTimerRef.current !== null) {
        window.clearTimeout(preRollHandoffTimerRef.current);
        preRollHandoffTimerRef.current = null;
      }
      preRollVolumeRampTimersRef.current.forEach((id) => window.clearTimeout(id));
      preRollVolumeRampTimersRef.current = [];
    };
  }, [preRollKey]);

  // Keep preloading CineSRC silent via volume=0 (without ?muted=true URL lock) until ready behind pre-roll
  useEffect(() => {
    if (!showPreRoll || isUsingBackupPlayer || !iframeSrc) return;
    const interval = window.setInterval(() => {
      if (preRollReleasingRef.current || !showPreRollRef.current) {
        window.clearInterval(interval);
        return;
      }
      if (!cineSrcReadyRef.current && iframeRef.current) {
        sendCineSrcCommand(iframeRef.current, 'setVolume', [0]);
      }
    }, 120);
    return () => window.clearInterval(interval);
  }, [iframeSrc, isUsingBackupPlayer, showPreRoll]);

  const prevBackupModeRef = useRef(isUsingBackupPlayer);
  useEffect(() => {
    if (prevBackupModeRef.current !== isUsingBackupPlayer) {
      prevBackupModeRef.current = isUsingBackupPlayer;
      setPlayerReady(false);
      setPlayerError(null);
      setIsPlaying(false);
      setIsSeeking(false);
      setStreamMenuUnlocked(preferNativePlayer);
    }
  }, [isUsingBackupPlayer]);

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
      setActiveCineSrcSourceId(null);
      setTrackSeekOverride(null);
      setStreamMenuUnlocked(preferNativePlayer);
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
      if ((room && !isHost) || isLiveRoom) return;
      suppressIframeSyncRef.current = null;
      setPlayerReady(false);
      setPlayerError(null);
      setActiveCineSrcSourceId(null);
      setTrackSeekOverride(null);
      setStreamMenuUnlocked(preferNativePlayer);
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
          posterPath: posterPathRef.current,
          playbackSeconds: 0,
          isPlaying: true,
        });
      }
      onChangeWatchTarget('tv', tmdbId, targetSeason, targetEpisode);
    },
    [emitHostSync, isHost, isLiveRoom, onChangeWatchTarget, room, tmdbId]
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
    setSeasonLoading(true);

    getTvSeasonDetails(tmdbId, selectedSeasonTab)
      .then((data) => {
        if (!cancelled) setSeasonData(data);
      })
      .catch(() => {
        if (!cancelled) setSeasonData(null);
      })
      .finally(() => {
        if (!cancelled) setSeasonLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mediaType, tmdbId, selectedSeasonTab]);

  // Safety timeout so loading overlay clears smoothly if upstream embed suppresses ready event
  useEffect(() => {
    if (playerReady || showPreRoll) return;
    const t = window.setTimeout(() => setPlayerReady(true), 4500);
    return () => window.clearTimeout(t);
  }, [iframeSrc, playerReady, showPreRoll]);

  const activeDetails = mediaType === 'tv' ? tv : movie;
  const activeTitle = activeDetails ? getMediaTitle(activeDetails) : `Title #${tmdbId}`;
  const activeYear = activeDetails ? getMediaYear(activeDetails) : '';
  const posterPath = activeDetails?.poster_path ?? null;
  const backdropPath = activeDetails?.backdrop_path ?? null;
  const voteAverage = activeDetails?.vote_average ?? 0;
  const activeQuality = useMediaQuality(
    mediaType,
    tmdbId,
    mediaType === 'tv' ? tv?.first_air_date : movie?.release_date,
    { movieDetails: mediaType === 'movie' ? movie : null }
  );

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

  // Record 1 view in Firestore watch analytics & update live viewer presence
  useEffect(() => {
    if (!activeDetails) return;
    const statKey = `${mediaType}_${tmdbId}`;
    if (recordedStatKeyRef.current !== statKey) {
      recordedStatKeyRef.current = statKey;
      void recordMediaWatchInFirestore({
        mediaType,
        tmdbId,
        title: activeTitle,
        posterPath,
        backdropPath,
        releaseYear: activeYear,
        voteAverage,
      });
    }
  }, [activeDetails, activeTitle, activeYear, backdropPath, mediaType, posterPath, tmdbId, voteAverage]);

  useEffect(() => {
    const label =
      mediaType === 'tv'
        ? `${activeTitle} (S${String(displayEpisodeMeta.season).padStart(2, '0')}E${String(displayEpisodeMeta.episode).padStart(2, '0')})`
        : activeTitle;
    setWatchingActivity({
      mediaType,
      tmdbId,
      title: label,
      partyCode: room?.code || '',
    });
    return () => {
      setWatchingActivity(null);
    };
  }, [
    activeTitle,
    displayEpisodeMeta.episode,
    displayEpisodeMeta.season,
    mediaType,
    room?.code,
    setWatchingActivity,
    tmdbId,
  ]);

  const currentTimeRef = useRef(0);
  const durationRef = useRef(0);
  const isPlayingRef = useRef(false);
  const autoNextRef = useRef(autoNext);
  const playbackRateRef = useRef(playbackRate);
  const nextEpisodeTargetRef = useRef(nextEpisodeTarget);
  const persistProgressRef = useRef(persistProgress);
  const activeTitleRef = useRef(activeTitle);
  const posterPathRef = useRef<string | null>(posterPath);
  const roomRef = useRef(room);
  const isHostRef = useRef(isHost);
  const emitHostSyncRef = useRef(emitHostSync);
  const playQueueItemRef = useRef(playQueueItem);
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
    posterPathRef.current = posterPath;
  }, [posterPath]);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    isHostRef.current = isHost;
  }, [isHost]);

  useEffect(() => {
    emitHostSyncRef.current = emitHostSync;
  }, [emitHostSync]);

  useEffect(() => {
    playQueueItemRef.current = playQueueItem;
  }, [playQueueItem]);

  const roomCode = room?.code || '';
  const roomMediaType = room?.mediaType;
  const roomTmdbId = room?.tmdbId;
  const roomVideoId = room?.videoId;
  const roomSeason = room?.season;
  const roomEpisode = room?.episode;
  const roomIsPlaying = room?.isPlaying ?? false;

  const routeTargetKey = `${mediaType}:${tmdbId}:${mediaType === 'tv' ? season : 1}:${mediaType === 'tv' ? episode : 1}`;
  const roomTargetKey = !roomCode || !roomMediaType
    ? ''
    : roomMediaType === 'bodycam'
      ? `bodycam:${roomVideoId || ''}`
      : `${roomMediaType}:${roomTmdbId || 0}:${roomMediaType === 'tv' ? roomSeason || 1 : 1}:${roomMediaType === 'tv' ? roomEpisode || 1 : 1}`;

  const prevHostRoomTargetKeyRef = useRef<string>(roomTargetKey);
  const prevHostRouteTargetKeyRef = useRef<string>(routeTargetKey);

  // Follow server-driven room media changes (always for guests; and for hosts when room changes via Up Next queue)
  useEffect(() => {
    if (isLiveRoom) {
      prevHostRoomTargetKeyRef.current = roomTargetKey;
      return;
    }
    if (!roomCode || !roomMediaType) {
      prevHostRoomTargetKeyRef.current = '';
      return;
    }

    const prevServerKey = prevHostRoomTargetKeyRef.current;
    prevHostRoomTargetKeyRef.current = roomTargetKey;

    const shouldFollow = !isHost || (prevServerKey !== '' && prevServerKey !== roomTargetKey);
    if (!shouldFollow) return;

    if (roomMediaType === 'bodycam') {
      if (roomVideoId && onOpenBodyCam) {
        onOpenBodyCam(roomVideoId, true);
      }
      return;
    }
    if (!roomTmdbId) return;
    const targetSeason = roomMediaType === 'tv' ? roomSeason : undefined;
    const targetEpisode = roomMediaType === 'tv' ? roomEpisode : undefined;
    const mismatch =
      roomMediaType !== mediaType ||
      roomTmdbId !== tmdbId ||
      (roomMediaType === 'tv' && (roomSeason !== season || roomEpisode !== episode));
    if (mismatch) {
      onChangeWatchTarget(roomMediaType, roomTmdbId, targetSeason, targetEpisode, true);
    }
  }, [
    episode,
    isHost,
    isLiveRoom,
    mediaType,
    onChangeWatchTarget,
    onOpenBodyCam,
    roomCode,
    roomEpisode,
    roomMediaType,
    roomSeason,
    roomTargetKey,
    roomTmdbId,
    roomVideoId,
    season,
    tmdbId,
  ]);

  // If host manually navigates to a different title/episode on WatchPage, sync the room to the new route
  useEffect(() => {
    const prevRouteKey = prevHostRouteTargetKeyRef.current;
    prevHostRouteTargetKeyRef.current = routeTargetKey;

    if (isLiveRoom || !roomCode || !isHost || !activeDetails || !roomMediaType) return;
    if (prevRouteKey === routeTargetKey) return;
    if (roomTargetKey === routeTargetKey) return;

    emitHostSync({
      action: 'change-media',
      mediaType,
      tmdbId,
      season: mediaType === 'tv' ? season : 1,
      episode: mediaType === 'tv' ? episode : 1,
      title: activeTitle,
      posterPath,
      playbackSeconds: 0,
      isPlaying: true,
    });
  }, [
    activeDetails,
    activeTitle,
    emitHostSync,
    episode,
    isHost,
    isLiveRoom,
    mediaType,
    posterPath,
    roomCode,
    roomMediaType,
    roomTargetKey,
    routeTargetKey,
    season,
    tmdbId,
  ]);

  // Apply incoming host playback updates to guest player iframe
  const applyRemoteStateToIframe = useCallback(
    (targetPlaying: boolean, targetSeconds: number, forceSeek: boolean) => {
      if (!hasOverlayControls) return;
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
    [hasOverlayControls]
  );

  // Sync guest on room entry, media switch, or player ready — never on chat/member updates
  const lastSyncedTargetKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (isLiveRoom) {
      lastSyncedTargetKeyRef.current = null;
      return;
    }
    const activeRoom = roomRef.current;
    if (!roomCode || !activeRoom || isHost) {
      lastSyncedTargetKeyRef.current = null;
      return;
    }
    const matchesCurrentTarget =
      activeRoom.mediaType === mediaType &&
      activeRoom.tmdbId === tmdbId &&
      (activeRoom.mediaType === 'movie' ||
        (activeRoom.season === season && activeRoom.episode === episode));
    if (!matchesCurrentTarget) return;

    const targetKey = `${roomCode}_${mediaType}_${tmdbId}_${season}_${episode}_${playerReady ? 'ready' : 'init'}`;
    if (lastSyncedTargetKeyRef.current === targetKey) return;
    lastSyncedTargetKeyRef.current = targetKey;

    const elapsed = activeRoom.isPlaying
      ? Math.max(0, (Date.now() - activeRoom.updatedAtMs) / 1000)
      : 0;
    applyRemoteStateToIframe(activeRoom.isPlaying, activeRoom.playbackSeconds + elapsed, true);
  }, [
    applyRemoteStateToIframe,
    episode,
    isHost,
    isLiveRoom,
    mediaType,
    playerReady,
    roomCode,
    roomEpisode,
    roomMediaType,
    roomSeason,
    roomTmdbId,
    season,
    tmdbId,
  ]);

  // Keep the public live room pinned to the shared wall-clock timeline
  useEffect(() => {
    if (!isLiveRoom || !hasOverlayControls || !playerReady || guestNeedsGesture) return;
    const syncToLiveClock = (forceSeek: boolean) => {
      const live = livePlaybackRef.current;
      if (!live || !(live.startsAtMs > 0)) return;
      const target = Math.max(0, Math.floor((Date.now() - live.startsAtMs) / 1000));
      applyRemoteStateToIframe(true, target, forceSeek);
    };
    syncToLiveClock(true);
    const interval = window.setInterval(() => syncToLiveClock(false), 5000);
    return () => window.clearInterval(interval);
  }, [applyRemoteStateToIframe, guestNeedsGesture, hasOverlayControls, isLiveRoom, playerReady]);

  // Prompt guest if browser autoplay is blocked
  useEffect(() => {
    if (isLiveRoom) {
      if (!playerReady || isPlaying) {
        setGuestNeedsGesture(false);
        return;
      }
      const liveTimer = window.setTimeout(() => {
        if (!isPlayingRef.current) {
          setGuestNeedsGesture(true);
        }
      }, 1800);
      return () => window.clearTimeout(liveTimer);
    }
    if (!roomCode || isHost) {
      setGuestNeedsGesture(false);
      return;
    }
    if (!roomIsPlaying || isPlaying) {
      setGuestNeedsGesture(false);
      return;
    }

    const timer = window.setTimeout(() => {
      const activeRoom = roomRef.current;
      if (activeRoom && !isHostRef.current && activeRoom.isPlaying && !isPlayingRef.current) {
        setGuestNeedsGesture(true);
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [isHost, isLiveRoom, isPlaying, playerReady, roomCode, roomIsPlaying]);

  const handleGuestTapToPlay = useCallback(() => {
    setGuestNeedsGesture(false);
    const live = livePlaybackRef.current;
    if (live && live.startsAtMs > 0 && hasOverlayControls) {
      const liveTarget = Math.max(0, Math.floor((Date.now() - live.startsAtMs) / 1000));
      currentTimeRef.current = liveTarget;
      setCurrentTime(liveTarget);
      setPlayerReady(true);
      setIsPlaying(true);
      sendCineSrcCommand(iframeRef.current, 'seek', [liveTarget]);
      sendCineSrcCommand(iframeRef.current, 'play');
      return;
    }
    const activeRoom = roomRef.current;
    if (!activeRoom || !hasOverlayControls) return;
    const elapsed = activeRoom.isPlaying
      ? Math.max(0, (Date.now() - activeRoom.updatedAtMs) / 1000)
      : 0;
    const liveTarget = Math.max(0, Math.floor(activeRoom.playbackSeconds + elapsed));
    currentTimeRef.current = liveTarget;
    setCurrentTime(liveTarget);
    setPlayerReady(true);
    setIsPlaying(true);
    sendCineSrcCommand(iframeRef.current, 'seek', [liveTarget]);
    sendCineSrcCommand(iframeRef.current, 'play');
  }, [hasOverlayControls]);

  const handleWatchPartySwitchMedia = useCallback(
    (selection: WatchPartyTitleSelection) => {
      if (!roomCode || !isHost) return;
      if (selection.mediaType === 'bodycam' && selection.videoId) {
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
        setShowMobileSheet(false);
        onOpenBodyCam?.(selection.videoId);
        return;
      }
      if (selection.mediaType === 'bodycam') return;
      const nextSeason = selection.mediaType === 'tv' ? 1 : undefined;
      const nextEpisode = selection.mediaType === 'tv' ? 1 : undefined;
      emitHostSync({
        action: 'change-media',
        mediaType: selection.mediaType,
        tmdbId: selection.tmdbId,
        season: nextSeason ?? 1,
        episode: nextEpisode ?? 1,
        title: selection.title,
        posterPath: selection.posterPath,
        playbackSeconds: 0,
        isPlaying: true,
      });
      setShowMobileSheet(false);
      onChangeWatchTarget(selection.mediaType, selection.tmdbId, nextSeason, nextEpisode);
    },
    [emitHostSync, isHost, onChangeWatchTarget, onOpenBodyCam, roomCode]
  );

  useEffect(() => {
    if (!playbackSignal || isHost || isLiveRoom) return;
    const ev = playbackSignal.event;
    if (ev.mediaType !== mediaType || ev.tmdbId !== tmdbId) return;
    if (ev.mediaType === 'tv' && (ev.season !== season || ev.episode !== episode)) return;
    applyRemoteStateToIframe(ev.isPlaying, ev.playbackSeconds, ev.action === 'seek');

    let banner = '';
    if (ev.action === 'play') banner = 'Host started playback';
    else if (ev.action === 'pause') banner = 'Host paused stream';
    else if (ev.action === 'seek') {
      const mins = Math.floor(ev.playbackSeconds / 60);
      const secs = String(Math.floor(ev.playbackSeconds % 60)).padStart(2, '0');
      banner = `Host jumped to ${mins}:${secs}`;
    } else if (ev.action === 'change-media') {
      banner =
        ev.mediaType === 'tv'
          ? `Host switched episode to S${String(ev.season).padStart(2, '0')}E${String(ev.episode).padStart(2, '0')}`
          : `Host selected ${ev.title}`;
    }
    if (banner) {
      setSyncBanner({ id: Date.now(), message: banner });
    }
  }, [applyRemoteStateToIframe, episode, isHost, isLiveRoom, mediaType, playbackSignal, season, tmdbId]);

  useEffect(() => {
    if (!syncBanner) return;
    const t = window.setTimeout(() => setSyncBanner(null), 2600);
    return () => window.clearTimeout(t);
  }, [syncBanner]);

  // Periodic host heartbeat so guests stay aligned even after buffering
  useEffect(() => {
    if (!roomCode || !isHost) return;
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
  }, [isHost, roomCode]);

  // Official CineSRC postMessage Event Listener (origin verified)
  useEffect(() => {
    if (isUsingBackupPlayer) return;
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== CINESRC_ORIGIN) return;
      const parsed = parseCineSrcMessage(event);
      if (!parsed) return;

      const isApplyingRemote = Date.now() < applyingRemoteSyncUntilRef.current;
      const holdingBehindPreRoll = showPreRollRef.current && !preRollReleasingRef.current;

      switch (parsed.type) {
        case 'cinesrc:ready': {
          cineSrcReadyRef.current = true;
          setPlayerReady(true);
          setPlayerError(null);
          sendCineSrcCommand(iframeRef.current, 'getDuration');
          if (playbackRateRef.current !== 1) {
            sendCineSrcCommand(iframeRef.current, 'setPlaybackRate', [playbackRateRef.current]);
          }
          if (holdingBehindPreRoll) {
            // Keep preloaded CineSRC muted behind the pre-intro MP4 and trigger server lookup & buffering
            sendCineSrcCommand(iframeRef.current, 'setVolume', [0]);
            if (!preRollWarmedRef.current) {
              sendCineSrcCommand(iframeRef.current, 'play');
            } else {
              sendCineSrcCommand(iframeRef.current, 'pause');
            }
            break;
          }
          const targetVol =
            Date.now() < ignoreVolumeEventsUntilRef.current
              ? restoreVolumeTargetRef.current
              : mutedRef.current
                ? 0
                : Math.max(0.05, volumeRef.current || 1);
          const activeRoom = roomRef.current;
          const liveRoomState = livePlaybackRef.current;
          if (liveRoomState && liveRoomState.startsAtMs > 0) {
            autoPlayAfterPreRollRef.current = false;
            sendCineSrcCommand(iframeRef.current, 'setVolume', [targetVol]);
            applyRemoteStateToIframe(
              true,
              Math.max(0, Math.floor((Date.now() - liveRoomState.startsAtMs) / 1000)),
              true
            );
            sendCineSrcCommand(iframeRef.current, 'getCurrentTime');
            break;
          }
          if (activeRoom && !isHostRef.current) {
            if (autoPlayAfterPreRollRef.current) {
              autoPlayAfterPreRollRef.current = false;
              sendCineSrcCommand(iframeRef.current, 'setVolume', [targetVol]);
            }
            const elapsed = activeRoom.isPlaying
              ? Math.max(0, (Date.now() - activeRoom.updatedAtMs) / 1000)
              : 0;
            applyRemoteStateToIframe(activeRoom.isPlaying, activeRoom.playbackSeconds + elapsed, true);
          } else if (autoPlayAfterPreRollRef.current || isPlayingRef.current) {
            autoPlayAfterPreRollRef.current = false;
            sendCineSrcCommand(iframeRef.current, 'setVolume', [targetVol]);
            sendCineSrcCommand(iframeRef.current, 'play');
          } else {
            sendCineSrcCommand(iframeRef.current, 'getVolume');
          }
          sendCineSrcCommand(iframeRef.current, 'getCurrentTime');
          break;
        }
        case 'cinesrc:play': {
          cineSrcReadyRef.current = true;
          setPlayerReady(true);
          setStreamStalled(false);
          if (holdingBehindPreRoll) {
            // Server resolved & stream warmed silently behind the pre-intro MP4: park until intro completes
            preRollWarmedRef.current = true;
            sendCineSrcCommand(iframeRef.current, 'setVolume', [0]);
            sendCineSrcCommand(iframeRef.current, 'pause');
            break;
          }
          const healthySrv =
            activeCineSrcSourceIdRef.current ||
            (selectedCineSrcServerRef.current !== 'auto' ? selectedCineSrcServerRef.current : null);
          if (healthySrv) {
            setServerHealth((prev) =>
              prev[healthySrv] === 'ok' ? prev : { ...prev, [healthySrv]: 'ok' }
            );
          }
          if (
            Date.now() < ignoreVolumeEventsUntilRef.current &&
            preRollVolumeRampTimersRef.current.length === 0
          ) {
            sendCineSrcCommand(iframeRef.current, 'setVolume', [restoreVolumeTargetRef.current]);
          }
          autoPlayAfterPreRollRef.current = false;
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
          if (holdingBehindPreRoll) {
            if (!preRollRewoundRef.current) {
              const startTarget = initialSeekRef.current > 5 ? initialSeekRef.current : 0;
              const observedTime = parsed.currentTime ?? currentTimeRef.current;
              if (observedTime > startTarget + 0.75) {
                preRollRewoundRef.current = true;
                sendCineSrcCommand(iframeRef.current, 'seek', [startTarget]);
                currentTimeRef.current = startTarget;
              }
            }
            break;
          }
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
          if (parsed.duration !== undefined) {
            durationRef.current = parsed.duration;
            setDuration(parsed.duration);
          }
          if (holdingBehindPreRoll) {
            preRollWarmedRef.current = true;
            const now = Date.now();
            if (now - preRollLastHoldAtRef.current > 300) {
              preRollLastHoldAtRef.current = now;
              sendCineSrcCommand(iframeRef.current, 'setVolume', [0]);
              sendCineSrcCommand(iframeRef.current, 'pause');
            }
            if (parsed.currentTime !== undefined) {
              currentTimeRef.current = parsed.currentTime;
            }
            break;
          }
          const nextTime = parsed.currentTime ?? currentTimeRef.current;
          const nextDur = parsed.duration ?? durationRef.current;
          if (parsed.currentTime !== undefined) {
            currentTimeRef.current = parsed.currentTime;
            setCurrentTime(parsed.currentTime);
          }
          if (nextTime > 0) {
            setStreamStalled(false);
          }
          const finished = nextDur > 60 && nextTime / nextDur >= 0.94;
          persistProgressRef.current(nextTime, nextDur, finished, false);
          break;
        }
        case 'cinesrc:seeking': {
          if (!holdingBehindPreRoll) {
            setIsSeeking(true);
          }
          break;
        }
        case 'cinesrc:seeked': {
          setIsSeeking(false);
          if (holdingBehindPreRoll) {
            if (parsed.currentTime !== undefined) {
              currentTimeRef.current = parsed.currentTime;
            }
            break;
          }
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
          if (holdingBehindPreRoll || Date.now() < ignoreVolumeEventsUntilRef.current) {
            break;
          }
          if (parsed.volume !== undefined) setVolume(parsed.volume);
          if (parsed.muted !== undefined) setMuted(parsed.muted);
          break;
        }
        case 'cinesrc:ratechange': {
          if (parsed.playbackRate !== undefined) setPlaybackRate(parsed.playbackRate);
          break;
        }
        case 'cinesrc:loadedmetadata': {
          cineSrcReadyRef.current = true;
          if (parsed.duration !== undefined && parsed.duration > 0) {
            durationRef.current = parsed.duration;
            setDuration(parsed.duration);
          }
          break;
        }
        case 'cinesrc:sourceused': {
          if (parsed.sourceId) {
            setActiveCineSrcSourceId(parsed.sourceId);
          }
          break;
        }
        case 'cinesrc:response': {
          if (
            parsed.command === 'getVolume' &&
            typeof parsed.result === 'number' &&
            !holdingBehindPreRoll &&
            Date.now() >= ignoreVolumeEventsUntilRef.current
          ) {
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
          if (
            roomRef.current &&
            isHostRef.current &&
            (roomRef.current.queue?.length ?? 0) > 0
          ) {
            playQueueItemRef.current();
            break;
          }
          const nextTarget = nextEpisodeTargetRef.current;
          if (
            mediaType === 'tv' &&
            autoNextRef.current &&
            nextTarget &&
            (!roomRef.current || isHostRef.current)
          ) {
            // Show the interactive Up Next countdown overlay with instant Play Now / Cancel
            setUpNextEndedKey(currentEpisodeKeyRef.current);
          } else if (
            mediaType === 'movie' &&
            marathonNextRef.current &&
            onPlayMarathonNextRef.current &&
            (!roomRef.current || isHostRef.current)
          ) {
            // Movie Marathon: surface the Up Next card so the next film rolls in automatically
            setUpNextEndedKey(currentEpisodeKeyRef.current);
          }
          break;
        }
        case 'cinesrc:error': {
          const failedSrv =
            activeCineSrcSourceIdRef.current ||
            (selectedCineSrcServerRef.current !== 'auto' ? selectedCineSrcServerRef.current : null);
          if (failedSrv) {
            setServerHealth((prev) => ({ ...prev, [failedSrv]: 'failed' }));
          }
          if (holdingBehindPreRoll && preRollAutoRetryCountRef.current < 2) {
            // Silently switch to the next healthy CineSRC server while the pre-intro MP4 is still playing
            preRollAutoRetryCountRef.current += 1;
            const currentSrv =
              selectedCineSrcServerRef.current === 'auto' && activeCineSrcSourceIdRef.current
                ? activeCineSrcSourceIdRef.current
                : selectedCineSrcServerRef.current;
            const nextHealth = failedSrv
              ? { ...serverHealthRef.current, [failedSrv]: 'failed' as ServerHealthStatus }
              : serverHealthRef.current;
            const nextSrv = getNextCineSrcServerId(
              currentSrv,
              cineSrcServersRef.current,
              nextHealth
            );
            if (nextSrv && nextSrv !== selectedCineSrcServerRef.current) {
              setSelectedCineSrcServer(nextSrv);
              setActiveCineSrcSourceId(null);
              setPlayerReady(false);
              setPlayerError(null);
              setStreamStalled(false);
              cineSrcReadyRef.current = false;
              preRollWarmedRef.current = false;
              preRollRewoundRef.current = false;
              break;
            }
          }
          setPlayerReady(true);
          setStreamStalled(false);
          setPlayerError(
            parsed.message || 'The video stream reported an error. Try the next server or retry.'
          );
          break;
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [applyRemoteStateToIframe, isUsingBackupPlayer, mediaType, tmdbId, onChangeWatchTarget]);

  // Passive origin-verified EmbedMaster / PlayerJS postMessage listener for Continue Watching & Auto-Next
  useEffect(() => {
    if (!backupSupportsEvents || !backupStreamState.origin) return;
    const expectedOrigin = backupStreamState.origin;

    const handleBackupMessage = (event: MessageEvent) => {
      const parsed = parseBackupPlayerMessage(event, expectedOrigin);
      if (!parsed) return;

      switch (parsed.type) {
        case 'ready': {
          setPlayerReady(true);
          setPlayerError(null);
          break;
        }
        case 'play': {
          setPlayerReady(true);
          setIsPlaying(true);
          if (parsed.currentTime !== undefined) {
            currentTimeRef.current = parsed.currentTime;
            setCurrentTime(parsed.currentTime);
          }
          if (parsed.duration !== undefined && parsed.duration > 0) {
            durationRef.current = parsed.duration;
            setDuration(parsed.duration);
          }
          break;
        }
        case 'pause': {
          setIsPlaying(false);
          const time = parsed.currentTime ?? currentTimeRef.current;
          const dur = parsed.duration ?? durationRef.current;
          persistProgressRef.current(time, dur, false, true);
          break;
        }
        case 'timeupdate': {
          const nextTime = parsed.currentTime ?? currentTimeRef.current;
          const nextDur = parsed.duration ?? durationRef.current;
          if (parsed.currentTime !== undefined) {
            currentTimeRef.current = parsed.currentTime;
            setCurrentTime(parsed.currentTime);
          }
          if (parsed.duration !== undefined && parsed.duration > 0) {
            durationRef.current = parsed.duration;
            setDuration(parsed.duration);
          }
          const finished = nextDur > 60 && nextTime / nextDur >= 0.94;
          persistProgressRef.current(nextTime, nextDur, finished, false);
          break;
        }
        case 'duration': {
          if (parsed.duration !== undefined && parsed.duration > 0) {
            durationRef.current = parsed.duration;
            setDuration(parsed.duration);
          }
          break;
        }
        case 'seeked': {
          setIsSeeking(false);
          const nextTime = parsed.currentTime ?? currentTimeRef.current;
          const nextDur = parsed.duration ?? durationRef.current;
          if (parsed.currentTime !== undefined) {
            currentTimeRef.current = parsed.currentTime;
            setCurrentTime(parsed.currentTime);
          }
          persistProgressRef.current(nextTime, nextDur, false, true);
          break;
        }
        case 'volumechange': {
          if (parsed.volume !== undefined) setVolume(parsed.volume);
          if (parsed.muted !== undefined) setMuted(parsed.muted);
          break;
        }
        case 'ratechange': {
          if (parsed.playbackRate !== undefined) setPlaybackRate(parsed.playbackRate);
          break;
        }
        case 'ended': {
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
          } else if (
            mediaType === 'movie' &&
            marathonNextRef.current &&
            onPlayMarathonNextRef.current &&
            (!roomRef.current || isHostRef.current)
          ) {
            if (hasOverlayControlsRef.current) {
              // Movie Marathon: show the shared Up Next countdown card
              setUpNextEndedKey(currentEpisodeKeyRef.current);
            } else {
              // Native backup player has no overlay controls, so advance straight to the next film
              onPlayMarathonNextRef.current();
            }
          }
          break;
        }
        case 'error': {
          setPlayerReady(true);
          setPlayerError(
            parsed.message || 'The video stream reported an error. Please reload or report it.'
          );
          break;
        }
      }
    };

    window.addEventListener('message', handleBackupMessage);
    return () => window.removeEventListener('message', handleBackupMessage);
  }, [backupStreamState.origin, backupSupportsEvents, mediaType, onChangeWatchTarget, tmdbId]);

  const handleTogglePlayPause = useCallback(() => {
    if ((room && !isHost) || isLiveRoom || !hasOverlayControls) return;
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
  }, [emitHostSync, hasOverlayControls, isHost, isLiveRoom, isPlaying, room]);

  const handleSeekTo = useCallback(
    (nextSeconds: number) => {
      if ((room && !isHost) || isLiveRoom || !hasOverlayControls) return;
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
    },
    [duration, emitHostSync, hasOverlayControls, isHost, isLiveRoom, isPlaying, room]
  );

  // Load intro/recap/outro skip timestamps whenever title or episode changes
  useEffect(() => {
    let cancelled = false;
    setSkipSegments([]);
    setDismissedSkipKeys({});
    void getSkipSegments(
      mediaType,
      tmdbId,
      mediaType === 'tv' ? displayEpisodeMeta.season : undefined,
      mediaType === 'tv' ? displayEpisodeMeta.episode : undefined
    ).then((segments) => {
      if (!cancelled) {
        setSkipSegments(segments);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [displayEpisodeMeta.episode, displayEpisodeMeta.season, mediaType, tmdbId]);

  const introMarker = useMemo(() => {
    const introSeg = skipSegments.find((s) => s.type === 'intro');
    return introSeg
      ? { startSeconds: introSeg.startSeconds, endSeconds: introSeg.endSeconds }
      : null;
  }, [skipSegments]);

  const activeSkipSegment = useMemo(() => {
    const totalDur = duration > 0 ? duration : fallbackDuration;

    // 1. Check verified database intro/recap segments first
    for (const seg of skipSegments) {
      const key = `${seg.type}_${seg.startSeconds}`;
      if (dismissedSkipKeys[key]) continue;
      if (currentTime >= Math.max(0, seg.startSeconds - 0.5) && currentTime < seg.endSeconds - 1) {
        return {
          key,
          type: seg.type,
          label: seg.label,
          startSeconds: seg.startSeconds,
          endSeconds: seg.endSeconds,
          isApproximate: false,
        };
      }
    }

    // 2. Fallback quick Skip Intro (+85s) for TV episodes without database timestamps during opening 2.5 minutes
    const hasDatabaseIntro = skipSegments.some((s) => s.type === 'intro');
    if (
      mediaType === 'tv' &&
      !hasDatabaseIntro &&
      !dismissedSkipKeys.quick_intro &&
      currentTime >= 1 &&
      currentTime < 150 &&
      totalDur > 240
    ) {
      return {
        key: 'quick_intro',
        type: 'intro' as const,
        label: 'Skip Intro (+85s)',
        startSeconds: currentTime,
        endSeconds: Math.min(totalDur - 10, currentTime + 85),
        isApproximate: true,
      };
    }

    return null;
  }, [currentTime, dismissedSkipKeys, duration, fallbackDuration, mediaType, skipSegments]);

  // Auto-skip verified intro/recap segments when Auto-Skip is turned on
  useEffect(() => {
    if (!autoSkipIntro) return;
    if (room && !isHost) return;
    if (!activeSkipSegment || activeSkipSegment.isApproximate) return;
    if (activeSkipSegment.type !== 'intro' && activeSkipSegment.type !== 'recap') return;

    setDismissedSkipKeys((prev) => ({ ...prev, [activeSkipSegment.key]: true }));
    handleSeekTo(activeSkipSegment.endSeconds);
  }, [activeSkipSegment, autoSkipIntro, handleSeekTo, isHost, room]);

  const handleSkipSegment = useCallback(() => {
    if (!activeSkipSegment) return;
    setDismissedSkipKeys((prev) => ({ ...prev, [activeSkipSegment.key]: true }));
    handleSeekTo(activeSkipSegment.endSeconds);
  }, [activeSkipSegment, handleSeekTo]);

  const handleDismissSkipSegment = useCallback(() => {
    if (!activeSkipSegment) return;
    setDismissedSkipKeys((prev) => ({ ...prev, [activeSkipSegment.key]: true }));
  }, [activeSkipSegment]);

  const handleToggleAutoSkipIntro = useCallback((next: boolean) => {
    setAutoSkipIntro(next);
    writeSavedPref(AUTO_SKIP_STORAGE_KEY, String(next));
  }, []);

  // Netflix-style "Up Next" countdown card during closing credits / final 30 seconds or right after playback ends
  const currentEpisodeKey = `${tmdbId}_${displayEpisodeMeta.season}_${displayEpisodeMeta.episode}`;
  const currentEpisodeKeyRef = useRef(currentEpisodeKey);
  currentEpisodeKeyRef.current = currentEpisodeKey;
  const [upNextDismissedKey, setUpNextDismissedKey] = useState<string>('');
  const [upNextEndedKey, setUpNextEndedKey] = useState<string>('');
  const [upNextCountdown, setUpNextCountdown] = useState<number | null>(null);
  const [upNextTotalCountdown, setUpNextTotalCountdown] = useState<number>(15);
  const upNextFiredKeyRef = useRef<string>('');

  const isEndedUpNext = upNextEndedKey === currentEpisodeKey;
  const isMovieMarathonUpNext =
    mediaType === 'movie' && Boolean(marathonNext) && Boolean(onPlayMarathonNext);
  const upNextAutoplay = mediaType === 'movie' ? true : autoNext;

  const shouldShowUpNext = Boolean(
    ((mediaType === 'tv' && nextEpisodeTarget) || isMovieMarathonUpNext) &&
      !showPreRoll &&
      hasOverlayControls &&
      !(room && !isHost) &&
      !playerError &&
      upNextDismissedKey !== currentEpisodeKey &&
      (isEndedUpNext ||
        activeSkipSegment?.type === 'outro' ||
        (duration > 180 && currentTime > 60 && duration - currentTime <= 30 && duration - currentTime > 0))
  );

  // Reset countdown when episode changes or user seeks back before credits
  useEffect(() => {
    if (!shouldShowUpNext) {
      setUpNextCountdown(null);
      return;
    }
    if (!upNextAutoplay) {
      setUpNextCountdown(null);
      return;
    }
    setUpNextCountdown((prev) => {
      if (prev !== null) return prev;
      const initial = isEndedUpNext
        ? 8
        : Math.min(15, Math.max(5, Math.ceil(duration > currentTime ? duration - currentTime : 15)));
      setUpNextTotalCountdown(initial);
      return initial;
    });
  }, [currentEpisodeKey, currentTime, duration, isEndedUpNext, shouldShowUpNext, upNextAutoplay]);

  useEffect(() => {
    if (!shouldShowUpNext || !upNextAutoplay || upNextCountdown === null) return;
    if (!isPlaying && !isEndedUpNext) return;
    if (upNextCountdown <= 0) {
      if (upNextFiredKeyRef.current === currentEpisodeKey) return;
      if (mediaType === 'movie') {
        if (isMovieMarathonUpNext && onPlayMarathonNext) {
          upNextFiredKeyRef.current = currentEpisodeKey;
          setUpNextEndedKey('');
          onPlayMarathonNext();
        }
      } else if (nextEpisodeTarget) {
        upNextFiredKeyRef.current = currentEpisodeKey;
        setUpNextEndedKey('');
        handleManualEpisodeChange(nextEpisodeTarget.season, nextEpisodeTarget.episode);
      }
      return;
    }
    const timer = window.setTimeout(() => {
      setUpNextCountdown((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [
    currentEpisodeKey,
    handleManualEpisodeChange,
    isEndedUpNext,
    isMovieMarathonUpNext,
    isPlaying,
    mediaType,
    nextEpisodeTarget,
    onPlayMarathonNext,
    shouldShowUpNext,
    upNextAutoplay,
    upNextCountdown,
  ]);

  // Flush Continue Watching position reliably on tab switch, mobile app switch, pagehide, or unmount
  useEffect(() => {
    const flushNow = () => {
      const time = currentTimeRef.current;
      const dur = durationRef.current;
      if (time > 5) {
        const finished = dur > 60 && time / dur >= 0.94;
        persistProgressRef.current(time, dur, finished, true);
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      flushNow();
    };
  }, [mediaType, tmdbId, displayEpisodeMeta.season, displayEpisodeMeta.episode]);

  // Stream stall watchdog: if CineSRC hasn't confirmed playback/ready within 11s after pre-roll, suggest next healthy server
  useEffect(() => {
    setStreamStalled(false);
    setStallBannerDismissed(false);
    if (showPreRoll || isUsingBackupPlayer || playerError || isPlaying || currentTime > 1) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (!isPlayingRef.current && currentTimeRef.current <= 1 && !cineSrcReadyRef.current) {
        setStreamStalled(true);
        const srv =
          activeCineSrcSourceIdRef.current ||
          (selectedCineSrcServerRef.current !== 'auto' ? selectedCineSrcServerRef.current : null);
        if (srv) {
          setServerHealth((prev) => (prev[srv] ? prev : { ...prev, [srv]: 'slow' }));
        }
      }
    }, 11000);
    return () => window.clearTimeout(timer);
  }, [
    currentTime,
    iframeTarget.episode,
    iframeTarget.reloadNonce,
    iframeTarget.season,
    iframeTarget.tmdbId,
    isPlaying,
    isUsingBackupPlayer,
    playerError,
    selectedCineSrcServer,
    showPreRoll,
  ]);

  // Reset mobile chat unread count when opening mobile sheet or changing rooms
  const totalNonSystemChatCount = useMemo(
    () => (room ? room.chatHistory.filter((m) => !m.system).length : 0),
    [room]
  );

  useEffect(() => {
    if (!room) {
      setLastSeenMobileChatCount(0);
      return;
    }
    if (showMobileSheet) {
      setLastSeenMobileChatCount(totalNonSystemChatCount);
    }
  }, [room, showMobileSheet, totalNonSystemChatCount]);

  const unreadMobileChatCount = showMobileSheet
    ? 0
    : Math.max(0, totalNonSystemChatCount - lastSeenMobileChatCount);

  const upNextEpisodeInfo: PlayerUpNextInfo | null = useMemo(() => {
    if (!shouldShowUpNext) return null;
    if (mediaType === 'movie') {
      if (!marathonNext) return null;
      return {
        title: marathonNext.title,
        subtitle: marathonNext.caption,
        stillUrl: marathonNext.imageUrl || undefined,
        runtime: marathonNext.runtimeMinutes || undefined,
        countdownSeconds: upNextAutoplay ? upNextCountdown : null,
        totalCountdownSeconds: upNextTotalCountdown,
      };
    }
    if (!nextEpisodeTarget) return null;
    const matched = episodes.find(
      (ep) =>
        ep.season_number === nextEpisodeTarget.season &&
        ep.episode_number === nextEpisodeTarget.episode
    );
    const stillUrl =
      getTmdbStillUrl(matched?.still_path, 'w300') ||
      getTmdbStillUrl(backdropPath, 'w300') ||
      undefined;
    return {
      seasonNumber: nextEpisodeTarget.season,
      episodeNumber: nextEpisodeTarget.episode,
      title:
        matched?.name ||
        (nextEpisodeTarget.season > displayEpisodeMeta.season
          ? `Season ${nextEpisodeTarget.season} Premiere`
          : `Episode ${nextEpisodeTarget.episode}`),
      stillUrl,
      runtime: matched?.runtime || undefined,
      countdownSeconds: upNextAutoplay ? upNextCountdown : null,
      totalCountdownSeconds: upNextTotalCountdown,
    };
  }, [
    backdropPath,
    displayEpisodeMeta.season,
    episodes,
    marathonNext,
    mediaType,
    nextEpisodeTarget,
    shouldShowUpNext,
    upNextAutoplay,
    upNextCountdown,
    upNextTotalCountdown,
  ]);

  const drawerSeasons: PlayerSeasonOption[] = useMemo(
    () =>
      regularSeasons.map((s) => ({
        seasonNumber: s.season_number,
        name: s.name,
        episodeCount: s.episode_count,
      })),
    [regularSeasons]
  );

  const drawerEpisodes: PlayerEpisodeOption[] = useMemo(
    () =>
      episodes.map((ep) => ({
        id: ep.id,
        seasonNumber: ep.season_number,
        episodeNumber: ep.episode_number,
        name: ep.name,
        stillUrl: getTmdbStillUrl(ep.still_path, 'w300') || undefined,
        runtime: ep.runtime || undefined,
        overview: ep.overview || undefined,
      })),
    [episodes]
  );

  const handleResyncGuest = useCallback(() => {
    if (!room) return;
    const elapsed = room.isPlaying ? Math.max(0, (Date.now() - room.updatedAtMs) / 1000) : 0;
    applyRemoteStateToIframe(room.isPlaying, room.playbackSeconds + elapsed, true);
  }, [applyRemoteStateToIframe, room]);

  const handleVolumeChange = useCallback(
    (nextVol: number) => {
      if (!hasOverlayControls) return;
      preRollVolumeRampTimersRef.current.forEach((id) => window.clearTimeout(id));
      preRollVolumeRampTimersRef.current = [];
      ignoreVolumeEventsUntilRef.current = 0;
      restoreVolumeTargetRef.current = nextVol;
      setVolume(nextVol);
      setMuted(nextVol === 0);
      sendCineSrcCommand(iframeRef.current, 'setVolume', [nextVol]);
    },
    [hasOverlayControls]
  );

  const handleToggleMute = useCallback(() => {
    const nextVol = muted || volume === 0 ? 1 : 0;
    handleVolumeChange(nextVol);
  }, [handleVolumeChange, muted, volume]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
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

      const lower = e.key.toLowerCase();

      // Up Next instant keyboard actions: Enter plays next, Escape cancels countdown
      if (shouldShowUpNext && (nextEpisodeTarget || isMovieMarathonUpNext)) {
        if (e.key === 'Enter') {
          e.preventDefault();
          upNextFiredKeyRef.current = currentEpisodeKey;
          setUpNextEndedKey('');
          if (mediaType === 'movie') {
            onPlayMarathonNext?.();
          } else if (nextEpisodeTarget) {
            handleManualEpisodeChange(nextEpisodeTarget.season, nextEpisodeTarget.episode);
          }
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setUpNextDismissedKey(currentEpisodeKey);
          setUpNextEndedKey('');
          setUpNextCountdown(null);
          return;
        }
      }

      if (lower === 'f') {
        handleFullscreen();
        return;
      }

      if (!hasOverlayControls) return;

      if (e.key === ' ' || lower === 'k') {
        e.preventDefault();
        handleTogglePlayPause();
      } else if (e.key === 'ArrowLeft' && duration > 0) {
        e.preventDefault();
        handleSeekTo(Math.max(0, currentTimeRef.current - 10));
      } else if (e.key === 'ArrowRight' && duration > 0) {
        e.preventDefault();
        handleSeekTo(Math.min(duration, currentTimeRef.current + 10));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleVolumeChange(Math.min(1, Number((volumeRef.current + 0.1).toFixed(2))));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleVolumeChange(Math.max(0, Number((volumeRef.current - 0.1).toFixed(2))));
      } else if (lower === 'm') {
        handleToggleMute();
      } else if (lower === 's' && activeSkipSegment && !(room && !isHost)) {
        e.preventDefault();
        handleSkipSegment();
      } else if (lower === 'n' && mediaType === 'tv' && nextEpisodeTarget && !(room && !isHost)) {
        e.preventDefault();
        handleManualEpisodeChange(nextEpisodeTarget.season, nextEpisodeTarget.episode);
      } else if (lower === 'p' && mediaType === 'tv' && prevEpisodeTarget && !(room && !isHost)) {
        e.preventDefault();
        handleManualEpisodeChange(prevEpisodeTarget.season, prevEpisodeTarget.episode);
      } else if (lower === 'e' && mediaType === 'tv') {
        e.preventDefault();
        setMenuToggleRequest((prev) => ({ menu: 'episodes', nonce: (prev?.nonce ?? 0) + 1 }));
      } else if (lower === 'c') {
        e.preventDefault();
        setMenuToggleRequest((prev) => ({ menu: 'subtitles', nonce: (prev?.nonce ?? 0) + 1 }));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeSkipSegment,
    currentEpisodeKey,
    duration,
    handleFullscreen,
    handleManualEpisodeChange,
    handleSeekTo,
    handleSkipSegment,
    handleToggleMute,
    handleTogglePlayPause,
    handleVolumeChange,
    hasOverlayControls,
    isHost,
    isMovieMarathonUpNext,
    mediaType,
    nextEpisodeTarget,
    onPlayMarathonNext,
    prevEpisodeTarget,
    room,
    shouldShowUpNext,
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
      if (!hasOverlayControls || isLiveRoom) return;
      setPlaybackRate(rate);
      sendCineSrcCommand(iframeRef.current, 'setPlaybackRate', [rate]);
    },
    [hasOverlayControls, isLiveRoom]
  );

  const handleCopyWatchLink = useCallback(async () => {
    const ok = await copyTextToClipboard(window.location.href);
    if (!ok) return;
    setIosLinkCopied(true);
    window.setTimeout(() => setIosLinkCopied(false), 2200);
  }, []);

  const handleRetryPlayer = () => {
    cineSrcReadyRef.current = false;
    preRollWarmedRef.current = false;
    preRollRewoundRef.current = false;
    setPlayerError(null);
    setPlayerReady(false);
    setActiveCineSrcSourceId(null);
    setTrackSeekOverride(currentTimeRef.current > 5 ? Math.floor(currentTimeRef.current) : null);
    setIframeTarget((prev) => ({ ...prev, reloadNonce: prev.reloadNonce + 1 }));
  };

  const handleSelectCineSrcServer = useCallback((nextServerId: string) => {
    cineSrcReadyRef.current = false;
    preRollWarmedRef.current = false;
    preRollRewoundRef.current = false;
    writePreferredCineSrcServer(nextServerId);
    setSelectedCineSrcServer(nextServerId);
    setActiveCineSrcSourceId(null);
    setPlayerError(null);
    setPlayerReady(false);
    setStreamMenuUnlocked(preferNativePlayer);
    setIsPlaying(false);
    setIsSeeking(false);
    setTrackSeekOverride(currentTimeRef.current > 5 ? Math.floor(currentTimeRef.current) : null);
    setIframeTarget((prev) => ({ ...prev, reloadNonce: prev.reloadNonce + 1 }));
  }, []);

  const handlePreRollHandoff = useCallback(() => {
    if (preRollReleasingRef.current) return;
    preRollReleasingRef.current = true;
    autoPlayAfterPreRollRef.current = true;

    if (isUsingBackupPlayer || !iframeRef.current) return;

    const targetVol = mutedRef.current ? 0 : Math.max(0.05, volumeRef.current || 1);
    restoreVolumeTargetRef.current = targetVol;
    ignoreVolumeEventsUntilRef.current = Date.now() + 1400;
    setVolume(targetVol);
    setMuted(targetVol === 0);

    preRollVolumeRampTimersRef.current.forEach((id) => window.clearTimeout(id));
    preRollVolumeRampTimersRef.current = [];

    const startSmoothAudioRamp = () => {
      if (targetVol <= 0 || !iframeRef.current) {
        sendCineSrcCommand(iframeRef.current, 'setVolume', [0]);
        return;
      }
      // Smooth 6-step audio fade-in synchronized with the pre-roll's cinema cross-dissolve
      const steps: Array<{ delayMs: number; factor: number }> = [
        { delayMs: 90, factor: 0.14 },
        { delayMs: 210, factor: 0.32 },
        { delayMs: 340, factor: 0.54 },
        { delayMs: 470, factor: 0.76 },
        { delayMs: 600, factor: 0.92 },
        { delayMs: 720, factor: 1 },
      ];
      sendCineSrcCommand(iframeRef.current, 'setVolume', [0]);
      preRollVolumeRampTimersRef.current = steps.map(({ delayMs, factor }, idx) =>
        window.setTimeout(() => {
          if (idx === steps.length - 1) {
            preRollVolumeRampTimersRef.current = [];
          }
          if (!iframeRef.current) return;
          const nextVol = Math.min(1, Math.max(0, Number((targetVol * factor).toFixed(3))));
          sendCineSrcCommand(iframeRef.current, 'setVolume', [nextVol]);
        }, delayMs)
      );
    };

    const activeRoom = roomRef.current;

    if (activeRoom && !isHostRef.current) {
      startSmoothAudioRamp();
      const elapsed = activeRoom.isPlaying
        ? Math.max(0, (Date.now() - activeRoom.updatedAtMs) / 1000)
        : 0;
      applyRemoteStateToIframe(activeRoom.isPlaying, activeRoom.playbackSeconds + elapsed, true);
      return;
    }

    const startTarget = initialSeekRef.current > 5 ? initialSeekRef.current : 0;
    if (currentTimeRef.current > startTarget + 1.25) {
      sendCineSrcCommand(iframeRef.current, 'seek', [startTarget]);
      currentTimeRef.current = startTarget;
      setCurrentTime(startTarget);
    }

    startSmoothAudioRamp();
    sendCineSrcCommand(iframeRef.current, 'play');

    if (preRollHandoffTimerRef.current !== null) {
      window.clearTimeout(preRollHandoffTimerRef.current);
    }
    preRollHandoffTimerRef.current = window.setTimeout(() => {
      preRollHandoffTimerRef.current = null;
      if (!iframeRef.current) return;
      if (!isPlayingRef.current && autoPlayAfterPreRollRef.current) {
        sendCineSrcCommand(iframeRef.current, 'play');
      }
    }, 260);
  }, [applyRemoteStateToIframe, isUsingBackupPlayer]);

  const handlePreRollComplete = useCallback(() => {
    setCompletedPreRollKey(preRollKey);
  }, [preRollKey]);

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
          className="px-4 py-2 rounded-xl glass-control text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-[#F8F7F3]" />
          <span>Return to {mediaType === 'tv' ? 'Show' : 'Movie'} Details</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {siteConfig.watchTogetherEnabled !== false && !isLiveRoom && (
          <button
            type="button"
            onClick={() => setShowPartySetup((prev) => !prev)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              room
                ? 'glass-cobalt !border-[#F8F7F3]/80 text-[#07080F]'
                : showPartySetup
                  ? 'glass-gold font-bold'
                  : 'glass-control hover:!border-[#F8F7F3]/80 text-[#F8F7F3]'
            }`}
          >
            <Users className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {room
                ? `Party ${room.code} · ${room.members.length} watching`
                : 'Watch Together'}
            </span>
          </button>
          )}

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
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                saved
                  ? 'glass-gold font-bold'
                  : 'glass-control text-[#F8F7F3]'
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
            className={`group relative aspect-video w-full rounded-2xl overflow-hidden bg-black/95 border border-[#F8F7F3]/20 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] ${
              isPseudoFullscreen ? 'player-pseudo-fullscreen-box' : ''
            }`}
          >
            {showPreRoll && (
              <PreRollIntroPlayer
                key={preRollKey}
                src={safePreRollUrl}
                skipAfterSeconds={siteConfig.introSkipAfterSeconds ?? 5}
                isFullscreen={isFullscreen}
                targetReady={
                  isUsingBackupPlayer
                    ? playerReady
                    : playerReady && (isPlaying || preRollWarmedRef.current)
                }
                leadOutSeconds={0.95}
                onToggleFullscreen={handleFullscreen}
                onBeforeComplete={handlePreRollHandoff}
                onComplete={handlePreRollComplete}
              />
            )}

            {!showPreRoll && !playerReady && !playerError && (
              <div className="absolute inset-0 z-20 bg-black/90 flex flex-col items-center justify-center gap-3 pointer-events-none transition-opacity duration-500">
                <div className="w-9 h-9 rounded-full border-2 border-[#F8F7F3]/80 border-t-transparent animate-spin" />
                <p className="text-xs font-mono text-[#CDD2E1]">
                  Loading video player...
                </p>
              </div>
            )}

            {!showPreRoll && playerError && (
              <div className="absolute inset-0 z-30 bg-[#04050B]/88 backdrop-blur-xl flex flex-col items-center justify-center p-6 text-center gap-4">
                <AlertTriangle className="w-10 h-10 text-[#FF3B4E]" />
                <div className="space-y-1 max-w-md">
                  <h2 className="font-display text-lg font-bold text-[#F8F7F3]">Playback Error</h2>
                  <p className="text-sm text-[#CDD2E1]">{playerError}</p>
                </div>
                {iosInAppBrowser && (
                  <div className="max-w-md rounded-xl glass-surface !border-[#F8F7F3]/30 px-4 py-3 space-y-2.5 text-left">
                    <p className="text-xs text-[#CDD2E1] leading-relaxed">
                      You&apos;re in {iosInAppBrowser} on iPhone. In-app browsers block embedded
                      video players. Tap the <strong className="text-[#F8F7F3]">•••</strong> or{' '}
                      <strong className="text-[#F8F7F3]">Share</strong> button at the top and choose{' '}
                      <strong className="text-[#F8F7F3]">Open in Safari</strong> to keep watching.
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleCopyWatchLink()}
                      className="w-full px-3 py-2 rounded-xl glass-control hover:!border-[#F8F7F3]/80 text-[#F8F7F3] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {iosLinkCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Link copied — paste it into Safari</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy link for Safari</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleRetryPlayer}
                    className="px-4 py-2 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-95"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Retry Stream</span>
                  </button>
                  {!isUsingBackupPlayer && (
                    <button
                      type="button"
                      onClick={() =>
                        handleSelectCineSrcServer(
                          getNextCineSrcServerId(
                            selectedCineSrcServer === 'auto' && activeCineSrcSourceId
                              ? activeCineSrcSourceId
                              : selectedCineSrcServer,
                            cineSrcServers,
                            serverHealth
                          )
                        )
                      }
                      className="px-4 py-2 rounded-xl glass-cobalt text-[#07080F] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      Try Next Server
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowReportModal(true)}
                    className="px-4 py-2 rounded-xl glass-control hover:!border-[#FF3B4E]/70 text-[#FF9AA6] hover:text-[#F8F7F3] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Report Stream</span>
                  </button>
                </div>
              </div>
            )}

            {/* Preload CineSRC behind the pre-intro MP4 so server lookup & buffering finish before the intro ends */}
            {iframeSrc && (!showPreRoll || !isUsingBackupPlayer) ? (
              <iframe
                key={`${isUsingBackupPlayer ? 'backup' : selectedCineSrcServer}_${iframeTarget.mediaType}_${iframeTarget.tmdbId}_${iframeTarget.season}_${iframeTarget.episode}_${iframeTarget.reloadNonce}`}
                ref={iframeRef}
                src={iframeSrc}
                title={`LIDLFLIX Player — ${activeTitle}`}
                className={`w-full h-full border-0 transition-opacity duration-500 ease-out ${
                  playerReady || !showPreRoll ? 'opacity-100' : 'opacity-0'
                } ${
                  showPreRoll
                    ? 'pointer-events-none select-none'
                    : !hasOverlayControls || streamMenuUnlocked
                      ? 'pointer-events-auto'
                      : 'pointer-events-none select-none'
                }`}
                allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
                allowFullScreen
                referrerPolicy="origin"
                onLoad={() => {
                  setPlayerReady(true);
                  if (showPreRollRef.current && !preRollReleasingRef.current && !isUsingBackupPlayer) {
                    sendCineSrcCommand(iframeRef.current, 'setVolume', [0]);
                  }
                }}
              />
            ) : null}

            {/* Non-blocking matching title bar on hover when native player controls are directly interactive */}
            {!showPreRoll && isUsingBackupPlayer && !playerError && (
              <div className="absolute inset-x-0 top-0 z-10 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-4 pt-3 pb-8">
                <div className="flex flex-col gap-0.5 max-w-[80%]">
                  <span className="font-display text-sm sm:text-base font-bold text-[#F8F7F3] truncate drop-shadow">
                    {activeTitle}
                  </span>
                  <span className="text-[11px] font-mono text-[#CDD2E1]/85 truncate drop-shadow">
                    {mediaType === 'tv'
                      ? `S${String(displayEpisodeMeta.season).padStart(2, '0')}E${String(displayEpisodeMeta.episode).padStart(2, '0')}${
                          activeEpisodeObj?.name ? ` · ${activeEpisodeObj.name}` : ''
                        }`
                      : activeYear || 'Streaming on LIDLFLIX'}
                  </span>
                </div>
              </div>
            )}

            {/* Always-accessible Exit Fullscreen button on iPhone/mobile when backup player is directly interactive */}
            {isPseudoFullscreen && !showPreRoll && !hasOverlayControls && (
              <button
                type="button"
                onClick={exitFullscreen}
                className="absolute top-3 right-3 player-floating-exit-fs z-30 px-3 py-1.5 rounded-xl glass-player-hud text-[#F8F7F3] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                aria-label="Exit Fullscreen"
              >
                <Minimize className="w-3.5 h-3.5 text-[#F8F7F3]" aria-hidden="true" />
                <span>Exit Fullscreen</span>
              </button>
            )}

            {!showPreRoll && hasOverlayControls && (
              <LidlflixPlayerControls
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
                controlsLocked={Boolean((room && !isHost) || isLiveRoom)}
                hideCenterPlay={!playerReady || Boolean(playerError) || (isUsingBackupPlayer && backupStreamState.loading)}
                startQuiet={Boolean(safePreRollUrl && completedPreRollKey === preRollKey)}
                onTogglePlayPause={handleTogglePlayPause}
                onSeekTo={handleSeekTo}
                onVolumeChange={handleVolumeChange}
                onToggleMute={handleToggleMute}
                onToggleFullscreen={handleFullscreen}
                subtitleOptions={!isUsingBackupPlayer ? SUBTITLE_OPTIONS : undefined}
                selectedSubtitleId={!isUsingBackupPlayer ? subtitleLang : undefined}
                onSelectSubtitle={!isUsingBackupPlayer ? handleSelectSubtitle : undefined}
                audioOptions={!isUsingBackupPlayer ? AUDIO_OPTIONS : undefined}
                selectedAudioId={!isUsingBackupPlayer ? audioLang : undefined}
                onSelectAudio={!isUsingBackupPlayer ? handleSelectAudio : undefined}
                playbackRate={playbackRate}
                onChangePlaybackRate={handleChangePlaybackRate}
                streamMenuUnlocked={streamMenuUnlocked}
                onToggleStreamMenu={() => setStreamMenuUnlocked((prev) => !prev)}
                activeSkipSegment={activeSkipSegment}
                introMarker={introMarker}
                onSkipSegment={handleSkipSegment}
                onDismissSkipSegment={handleDismissSkipSegment}
                autoSkipIntro={autoSkipIntro}
                onToggleAutoSkipIntro={handleToggleAutoSkipIntro}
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
                seasons={mediaType === 'tv' ? drawerSeasons : undefined}
                selectedDrawerSeason={selectedSeasonTab}
                onSelectDrawerSeason={setSelectedSeasonTab}
                drawerEpisodes={mediaType === 'tv' ? drawerEpisodes : undefined}
                drawerEpisodesLoading={seasonLoading}
                currentSeason={displayEpisodeMeta.season}
                currentEpisode={displayEpisodeMeta.episode}
                onSelectEpisode={handleManualEpisodeChange}
                upNextEpisode={upNextEpisodeInfo}
                onPlayUpNext={() => {
                  if (mediaType === 'movie') {
                    if (!isMovieMarathonUpNext) return;
                    upNextFiredKeyRef.current = currentEpisodeKey;
                    setUpNextEndedKey('');
                    onPlayMarathonNext?.();
                    return;
                  }
                  if (!nextEpisodeTarget) return;
                  upNextFiredKeyRef.current = currentEpisodeKey;
                  setUpNextEndedKey('');
                  handleManualEpisodeChange(nextEpisodeTarget.season, nextEpisodeTarget.episode);
                }}
                onDismissUpNext={() => {
                  setUpNextDismissedKey(currentEpisodeKey);
                  setUpNextEndedKey('');
                  setUpNextCountdown(null);
                }}
                menuToggleRequest={menuToggleRequest}
              />
            )}

            {/* Non-Blocking Stream Stall Quick-Switch Bar */}
            {streamStalled && !stallBannerDismissed && !showPreRoll && !playerError && !isUsingBackupPlayer && (
              <div className="absolute top-14 sm:top-16 left-1/2 -translate-x-1/2 z-30 max-w-[92%]">
                <div className="glass-elevated !border-[#F8F7F3]/65 rounded-2xl px-3.5 py-2 flex flex-wrap items-center justify-center gap-2.5 shadow-2xl">
                  <span className="text-xs font-medium text-[#CDD2E1]">
                    {iosInAppBrowser
                      ? `Tap the video's play button — ${iosInAppBrowser} blocks autoplay`
                      : 'Stream taking a while?'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const currentSrv =
                        selectedCineSrcServer === 'auto' && activeCineSrcSourceId
                          ? activeCineSrcSourceId
                          : selectedCineSrcServer;
                      const nextId = getNextCineSrcServerId(
                        currentSrv,
                        cineSrcServers,
                        serverHealth
                      );
                      handleSelectCineSrcServer(nextId);
                    }}
                    className="px-3 py-1.5 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      Switch to{' '}
                      {
                        getCineSrcServerById(
                          getNextCineSrcServerId(
                            selectedCineSrcServer === 'auto' && activeCineSrcSourceId
                              ? activeCineSrcSourceId
                              : selectedCineSrcServer,
                            cineSrcServers,
                            serverHealth
                          ),
                          cineSrcServers
                        ).name
                      }
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStallBannerDismissed(true)}
                    className="p-1 rounded-lg text-[#A9B0C4] hover:text-[#F8F7F3] cursor-pointer"
                    aria-label="Dismiss slow stream notice"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* Sync Status Banner */}
            {syncBanner && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none transition-all duration-300">
                <div className="glass-elevated border border-[#F8F7F3]/25 rounded-2xl px-4 py-2 flex items-center gap-2.5 shadow-2xl backdrop-blur-xl">
                  <span className="w-2 h-2 rounded-full bg-[#F8F7F3] animate-ping" />
                  <span className="text-xs font-semibold text-[#F8F7F3] tracking-wide">
                    {syncBanner.message}
                  </span>
                </div>
              </div>
            )}

            {/* Floating Reactions Lane */}
            {reactions.length > 0 && (
              <div className="absolute right-4 bottom-20 z-30 pointer-events-none flex flex-col items-end gap-2 overflow-hidden max-h-[300px]">
                {reactions.slice(-6).map((rx) => (
                  <div
                    key={rx.id}
                    className="animate-float-fade flex items-center gap-1.5 px-3 py-1.5 rounded-2xl glass-elevated border border-[#F8F7F3]/20 text-xs font-semibold text-[#F8F7F3] shadow-xl backdrop-blur-xl"
                  >
                    <span className="text-xl leading-none">{rx.emoji}</span>
                    <span className="text-[11px] text-[#CDD2E1] max-w-[90px] truncate">
                      {rx.displayName}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Tap to Play & Sync Overlay (Unlocks Autoplay Without Refresh) */}
            {hasOverlayControls && guestNeedsGesture && ((room && !isHost) || isLiveRoom) && (
              <div
                className="absolute inset-0 z-40 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center gap-3.5 cursor-pointer select-none"
                onClick={handleGuestTapToPlay}
              >
                <div className="w-16 h-16 rounded-full glass-gold flex items-center justify-center text-[#07080F] shadow-[0_0_30px_rgba(242,184,102,0.5)] transition-transform hover:scale-105 active:scale-95">
                  <Play className="w-8 h-8 fill-current translate-x-0.5" />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-lg font-bold text-[#F8F7F3]">
                    {isLiveRoom ? 'Tap to Join Live Screening' : 'Tap to Play & Sync'}
                  </p>
                  <p className="text-xs text-[#CDD2E1] max-w-xs leading-relaxed">
                    {isLiveRoom
                      ? 'The public screening is live. Tap once to jump in at the live moment in sync.'
                      : 'Your host is streaming live. Tap once to unmute and start playback in sync.'}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Server Switcher & Quick Controls Bar Under Player */}
          {!isUsingBackupPlayer ? (
            <ServerSelector
              servers={cineSrcServers}
              selectedServerId={selectedCineSrcServer}
              activeSourceId={activeCineSrcSourceId}
              serverHealth={serverHealth}
              streamMenuUnlocked={streamMenuUnlocked}
              onToggleStreamMenu={() => setStreamMenuUnlocked((prev) => !prev)}
              onSelectServer={handleSelectCineSrcServer}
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
              onReportStream={() => setShowReportModal(true)}
            />
          ) : (
            <div className="rounded-2xl glass-surface px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {mediaType === 'tv' && (
                  <>
                    <button
                      type="button"
                      disabled={!prevEpisodeTarget}
                      onClick={() =>
                        prevEpisodeTarget &&
                        handleManualEpisodeChange(prevEpisodeTarget.season, prevEpisodeTarget.episode)
                      }
                      className="px-3 py-1.5 rounded-xl glass-control text-xs font-semibold text-[#F8F7F3] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Previous Ep
                    </button>
                    <button
                      type="button"
                      disabled={!nextEpisodeTarget}
                      onClick={() =>
                        nextEpisodeTarget &&
                        handleManualEpisodeChange(nextEpisodeTarget.season, nextEpisodeTarget.episode)
                      }
                      className="px-3 py-1.5 rounded-xl glass-control text-xs font-semibold text-[#F8F7F3] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Next Ep
                    </button>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRetryPlayer}
                  className="px-3 py-1.5 rounded-xl glass-control text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reload</span>
                </button>
                <button
                  type="button"
                  onClick={handleFullscreen}
                  className="px-3 py-1.5 rounded-xl glass-control text-xs font-semibold text-[#F8F7F3] cursor-pointer"
                >
                  {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  className="px-3 py-1.5 rounded-xl glass-control hover:!border-[#FF3B4E]/70 text-xs font-semibold text-[#FF9AA6] hover:text-[#F8F7F3] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Report Stream</span>
                </button>
              </div>
            </div>
          )}

          {/* Mobile Watch Together Action Bar */}
          <AnimatePresence>
            {room && (
              <motion.div
                key="watch-together-mobile-bar"
                initial={{ opacity: 0, y: 18, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.985 }}
                transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                className={`lg:hidden rounded-2xl theater-dock-bar ${
                  connectionStatus === 'connected' ? 'theater-dock-live' : ''
                } p-3 flex flex-wrap items-center justify-between gap-3 will-change-transform`}
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F8F7F3] shrink-0 animate-pulse" />
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[#F8F7F3] tracking-wider truncate">
                      ROOM {room.code}
                    </p>
                    <p className="text-[11px] text-[#A9B0C4] truncate">
                      {room.members.length} {room.members.length === 1 ? 'viewer' : 'viewers'} ·{' '}
                      {isHost ? 'Host' : 'Guest'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-center gap-1.5">
                    {(['❤️', '🔥', '😂', '🍿'] as const).map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => sendReaction(emoji)}
                        className="w-10 h-10 rounded-xl glass-control flex items-center justify-center text-base cursor-pointer hover:scale-105 active:scale-95 transition-transform"
                        aria-label={`Send ${emoji} reaction`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowMobileSheet(true)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl glass-cobalt text-xs font-semibold text-[#07080F] whitespace-nowrap cursor-pointer tabular-nums inline-flex items-center gap-1.5"
                  >
                    <span>
                      {room.queue.length > 0 ? `Chat & Queue (${room.queue.length})` : 'Chat & Queue'}
                    </span>
                    {unreadMobileChatCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#F8F7F3] text-[#07080F] text-[10px] font-mono font-bold">
                        {unreadMobileChatCount > 9 ? '9+' : unreadMobileChatCount}
                      </span>
                    )}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Desktop Side-by-Side Theater Dock */}
        {(room || showPartySetup) && (
          <motion.div
            key={room ? `theater-dock-room-${room.code}` : 'theater-dock-setup'}
            initial={{ opacity: 0, y: 28, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="hidden lg:block lg:col-span-4 sticky top-20 will-change-transform"
          >
            <WatchTogetherPanel
              mediaType={mediaType}
              tmdbId={tmdbId}
              season={displayEpisodeMeta.season}
              episode={displayEpisodeMeta.episode}
              title={activeTitle}
              posterPath={posterPath}
              currentTimeSeconds={currentTime}
              isPlaying={isPlaying}
              onResyncGuest={handleResyncGuest}
              onSwitchMedia={handleWatchPartySwitchMedia}
              onJoinedRoom={(joined) => {
                setShowPartySetup(false);
                if (joined.mediaType === 'bodycam' && joined.videoId && onOpenBodyCam) {
                  onOpenBodyCam(joined.videoId, true);
                  return;
                }
                if (joined.mediaType === 'bodycam') return;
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
          </motion.div>
        )}
      </div>

      {/* Mobile Slide-Up Bottom Sheet Drawer */}
      <AnimatePresence>
        {(showMobileSheet || (showPartySetup && !room)) && (
          <motion.div
            key="watch-together-mobile-backdrop"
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
                onCloseMobileSheet={() => {
                  setShowMobileSheet(false);
                  setShowPartySetup(false);
                }}
                mediaType={mediaType}
                tmdbId={tmdbId}
                season={displayEpisodeMeta.season}
                episode={displayEpisodeMeta.episode}
                title={activeTitle}
                posterPath={posterPath}
                currentTimeSeconds={currentTime}
                isPlaying={isPlaying}
                onResyncGuest={handleResyncGuest}
                onSwitchMedia={handleWatchPartySwitchMedia}
                onJoinedRoom={(joined) => {
                  setShowMobileSheet(false);
                  setShowPartySetup(false);
                  if (joined.mediaType === 'bodycam' && joined.videoId && onOpenBodyCam) {
                    onOpenBodyCam(joined.videoId, true);
                    return;
                  }
                  if (joined.mediaType === 'bodycam') return;
                  onChangeWatchTarget(
                    joined.mediaType,
                    joined.tmdbId,
                    joined.mediaType === 'tv' ? joined.season : undefined,
                    joined.mediaType === 'tv' ? joined.episode : undefined,
                    true
                  );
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

      {/* Movie or Episode Information Underneath */}
      <section className="glass-surface rounded-2xl p-6 space-y-3">
        {metaLoading ? (
          <div className="h-20 bg-[#F8F7F3]/5 rounded-xl animate-pulse" />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#A9B0C4] tabular-nums">
              <span className="text-[#F8F7F3] font-semibold">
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
              {activeQuality && (
                <>
                  <span aria-hidden="true">·</span>
                  <QualityBadge quality={activeQuality} variant="inline" />
                </>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F8F7F3]">
              {mediaType === 'tv' && activeEpisodeObj
                ? `${activeTitle} — ${activeEpisodeObj.name}`
                : activeTitle}
            </h1>

            <p className="text-sm sm:text-[15px] text-[#CDD2E1] leading-relaxed max-w-4xl">
              {(mediaType === 'tv' && activeEpisodeObj?.overview) ||
                activeDetails?.overview ||
                'Streaming on LIDLFLIX.'}
            </p>

            <div className="pt-2 border-t border-[#F8F7F3]/10 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#A9B0C4] font-medium">Also Available On:</span>
              <StreamingAvailabilityBadges
                mediaType={mediaType}
                tmdbId={tmdbId}
                variant="badge-row"
              />
            </div>
          </>
        )}
      </section>

      {/* Season & Episode Selection for TV Shows */}
      {mediaType === 'tv' && tv && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F8F7F3]/10 pb-3">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-xl font-bold text-[#F8F7F3]">
                Seasons &amp; Episodes
              </h2>
              <span className="text-xs font-mono text-[#A9B0C4] tabular-nums">
                {episodes.length} {episodes.length === 1 ? 'episode' : 'episodes'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {episodes.length > 8 && (
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[#A9B0C4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={episodeSearchQuery}
                    onChange={(e) => setEpisodeSearchQuery(e.target.value)}
                    placeholder="Filter episodes..."
                    aria-label="Filter episodes in season"
                    className="min-h-[40px] sm:min-h-0 pl-8 pr-3 py-1.5 w-44 rounded-xl glass-control focus:!border-[#F8F7F3]/70 focus:outline-none text-xs text-[#F8F7F3] placeholder:text-[#7E8599]"
                  />
                </div>
              )}

              <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
                {regularSeasons.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedSeasonTab(s.season_number);
                      setEpisodeSearchQuery('');
                    }}
                    className={`min-h-[40px] sm:min-h-0 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      selectedSeasonTab === s.season_number
                        ? 'glass-cobalt text-[#07080F]'
                        : 'glass-control text-[#CDD2E1] hover:text-[#F8F7F3]'
                    }`}
                  >
                    S{s.season_number}
                    <span className="hidden sm:inline"> · {s.episode_count} ep</span>
                  </button>
                ))}
                {selectedSeasonTab >= 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setReportDefaultScope('season');
                      setReportSeasonOverride(selectedSeasonTab);
                      setShowReportModal(true);
                    }}
                    className="min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-xl glass-control hover:!border-[#FF3B4E]/70 text-xs font-semibold text-[#FF9AA6] hover:text-[#F8F7F3] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Report S{selectedSeasonTab}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {episodes
              .filter((ep) => {
                const q = episodeSearchQuery.trim().toLowerCase();
                if (!q) return true;
                return (
                  ep.name.toLowerCase().includes(q) ||
                  String(ep.episode_number).includes(q) ||
                  `e${String(ep.episode_number).padStart(2, '0')}`.includes(q)
                );
              })
              .map((ep) => {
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
                    className={`text-left rounded-2xl overflow-hidden transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      isCurrent
                        ? 'glass-cobalt !border-[#F8F7F3]/80'
                        : 'glass-surface-interactive'
                    }`}
                  >
                    {still && (
                      <div className="relative aspect-video bg-black/40">
                        <img
                          src={still}
                          alt={ep.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {isCurrent && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#07080F]/85 text-[#F8F7F3] text-[10px] font-mono font-bold uppercase tracking-wider">
                            Playing
                          </span>
                        )}
                      </div>
                    )}
                    <div className="p-3 space-y-1">
                      <div
                        className={`flex items-center justify-between text-xs font-mono tabular-nums ${
                          isCurrent ? 'text-[#07080F]/80' : 'text-[#A9B0C4]'
                        }`}
                      >
                        <span className={isCurrent ? 'text-[#07080F] font-semibold' : ''}>
                          S{String(ep.season_number).padStart(2, '0')}E
                          {String(ep.episode_number).padStart(2, '0')}
                        </span>
                        {ep.runtime && <span>{ep.runtime}m</span>}
                      </div>
                      <p
                        className={`font-display text-sm font-semibold truncate ${
                          isCurrent ? 'text-[#07080F]' : 'text-[#F8F7F3]'
                        }`}
                      >
                        {ep.name}
                      </p>
                      {ep.overview && (
                        <p
                          className={`text-[11px] line-clamp-2 leading-relaxed ${
                            isCurrent ? 'text-[#07080F]/80' : 'text-[#A9B0C4]'
                          }`}
                        >
                          {ep.overview}
                        </p>
                      )}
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

      <ReportStreamModal
        isOpen={showReportModal}
        onClose={() => {
          setShowReportModal(false);
          setReportDefaultScope('episode');
          setReportSeasonOverride(null);
        }}
        mediaType={mediaType}
        tmdbId={tmdbId}
        title={activeTitle}
        seasonNumber={mediaType === 'tv' ? displayEpisodeMeta.season : 0}
        initialSeasonNumber={mediaType === 'tv' && reportSeasonOverride ? reportSeasonOverride : undefined}
        episodeNumber={mediaType === 'tv' ? displayEpisodeMeta.episode : 0}
        availableSeasons={
          mediaType === 'tv' ? regularSeasons.map((s) => s.season_number) : undefined
        }
        defaultScope={reportDefaultScope}
        serverId={
          isUsingBackupPlayer
            ? 'backup-player'
            : activeCineSrcSourceId || selectedCineSrcServer
        }
      />
    </div>
  );
}
