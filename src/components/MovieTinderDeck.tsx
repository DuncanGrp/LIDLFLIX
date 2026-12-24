import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from 'motion/react';
import {
  Bookmark,
  Check,
  Film,
  Flame,
  Heart,
  Info,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import {
  discoverCatalog,
  getBestTrailer,
  getMediaTitle,
  getMediaYear,
  getMovieAgeRating,
  getMovieDetails,
  getTmdbBackdropUrl,
  getTmdbPosterUrl,
  getTvAgeRating,
  getTvDetails,
} from '../services/tmdb';
import type {
  MediaKind,
  TmdbGenre,
  TmdbMediaSummary,
  TmdbMovieDetails,
  TmdbTvDetails,
} from '../types/tmdb';
import {
  loadYouTubeIframeApi,
  type YouTubePlayerInstance,
} from '../utils/youtubeIframeApi';

export type TinderMediaChoice = 'both' | 'movie' | 'tv';
export type TinderRuntimePreset = 'any' | 'short' | 'medium' | 'long';

interface SwipeDeckCard {
  key: string;
  mediaType: MediaKind;
  summary: TmdbMediaSummary;
  details: TmdbMovieDetails | TmdbTvDetails;
  trailerKey: string;
  trailerName: string;
}

interface MovieTinderDeckProps {
  mediaChoice: TinderMediaChoice;
  onMediaChoiceChange: (choice: TinderMediaChoice) => void;
  selectedGenreNames: string[];
  minRating: number;
  yearFrom?: number;
  yearTo?: number;
  runtimePreset: TinderRuntimePreset;
  movieGenres: TmdbGenre[];
  tvGenres: TmdbGenre[];
  activeFilterCount: number;
  onResetFilters: () => void;
  onOpenFilters: () => void;
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatch: (mediaType: MediaKind, tmdbId: number, season?: number, episode?: number) => void;
}

const TARGET_BUFFER_SIZE = 5;
const REFILL_THRESHOLD = 3;

const GENRE_EQUIVALENTS: Record<string, string[]> = {
  action: ['action', 'action & adventure'],
  adventure: ['adventure', 'action & adventure'],
  'science fiction': ['science fiction', 'sci-fi & fantasy'],
  fantasy: ['fantasy', 'sci-fi & fantasy'],
  war: ['war', 'war & politics'],
};

const RUNTIME_BOUNDS: Record<TinderRuntimePreset, { min?: number; max?: number }> = {
  any: {},
  short: { max: 89 },
  medium: { min: 90, max: 120 },
  long: { min: 121 },
};

function resolveGenreIdsForKind(
  selectedNames: string[],
  movieGenres: TmdbGenre[],
  tvGenres: TmdbGenre[],
  kind: MediaKind
): number[] | null {
  if (selectedNames.length === 0) return [];
  const pool = kind === 'movie' ? movieGenres : tvGenres;
  const ids = new Set<number>();

  for (const name of selectedNames) {
    const lower = name.toLowerCase();
    const candidates = GENRE_EQUIVALENTS[lower] || [lower];
    for (const g of pool) {
      const gLower = g.name.toLowerCase();
      if (gLower === lower || candidates.includes(gLower)) {
        ids.add(g.id);
      }
    }
  }

  if (ids.size === 0) return null;
  return Array.from(ids);
}

function shuffleArray<T>(list: T[]): T[] {
  const next = [...list];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function formatDuration(card: SwipeDeckCard): string {
  if (card.mediaType === 'movie') {
    const m = card.details as TmdbMovieDetails;
    if (!m.runtime) return '';
    const hrs = Math.floor(m.runtime / 60);
    const mins = m.runtime % 60;
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  }
  const t = card.details as TmdbTvDetails;
  if (!t.number_of_seasons) return '';
  return `${t.number_of_seasons} ${t.number_of_seasons === 1 ? 'Season' : 'Seasons'}`;
}

function getCardAgeRating(card: SwipeDeckCard): string {
  return card.mediaType === 'movie'
    ? getMovieAgeRating(card.details as TmdbMovieDetails)
    : getTvAgeRating(card.details as TmdbTvDetails);
}

interface TrailerViewportProps {
  videoKey: string;
  title: string;
  backdropUrl: string;
  isMuted: boolean;
  isPaused: boolean;
  onPlaybackReady: () => void;
  onPlaybackError: () => void;
  onStateSync: (paused: boolean) => void;
}

function TrailerViewport({
  videoKey,
  title,
  backdropUrl,
  isMuted,
  isPaused,
  onPlaybackReady,
  onPlaybackError,
  onStateSync,
}: TrailerViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubePlayerInstance | null>(null);
  const mutedRef = useRef(isMuted);
  const pausedRef = useRef(isPaused);
  const onReadyRef = useRef(onPlaybackReady);
  const onErrorRef = useRef(onPlaybackError);
  const onStateSyncRef = useRef(onStateSync);
  const [playerReady, setPlayerReady] = useState(false);

  mutedRef.current = isMuted;
  pausedRef.current = isPaused;
  onReadyRef.current = onPlaybackReady;
  onErrorRef.current = onPlaybackError;
  onStateSyncRef.current = onStateSync;

  useEffect(() => {
    let cancelled = false;
    setPlayerReady(false);

    const mountNode = mountRef.current;
    if (!mountNode || !videoKey) return;

    mountNode.innerHTML = '';
    const targetEl = document.createElement('div');
    targetEl.className = 'w-full h-full';
    mountNode.appendChild(targetEl);

    const watchdogId = window.setTimeout(() => {
      if (!cancelled && !playerRef.current) {
        onErrorRef.current();
      }
    }, 9000);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !mountNode.isConnected) return;
        const playerVars: Record<string, string | number> = {
          autoplay: 1,
          mute: mutedRef.current ? 1 : 0,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          iv_load_policy: 3,
          disablekb: 1,
          fs: 0,
          loop: 1,
          playlist: videoKey,
        };
        if (typeof window !== 'undefined' && window.location.origin) {
          playerVars.origin = window.location.origin;
        }

        const player = new YT.Player(targetEl, {
          videoId: videoKey,
          host: 'https://www.youtube.com',
          width: '100%',
          height: '100%',
          playerVars,
          events: {
            onReady: () => {
              if (cancelled) return;
              window.clearTimeout(watchdogId);
              setPlayerReady(true);
              onReadyRef.current();
              try {
                if (mutedRef.current) {
                  player.mute?.();
                } else {
                  player.unMute?.();
                }
                if (pausedRef.current) {
                  player.pauseVideo();
                } else {
                  player.playVideo();
                }
              } catch {
                // Ignore autoplay policy rejections; muted playback stays active
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              if (event.data === YT.PlayerState.PLAYING) {
                setPlayerReady(true);
                onStateSyncRef.current(false);
              } else if (event.data === YT.PlayerState.PAUSED) {
                onStateSyncRef.current(true);
              } else if (event.data === YT.PlayerState.ENDED) {
                try {
                  player.seekTo(0, true);
                  player.playVideo();
                } catch {
                  // Ignore loop restart error
                }
              }
            },
            onError: () => {
              if (cancelled) return;
              window.clearTimeout(watchdogId);
              onErrorRef.current();
            },
          },
        });

        playerRef.current = player;
      })
      .catch(() => {
        if (cancelled) return;
        window.clearTimeout(watchdogId);
        onErrorRef.current();
      });

    return () => {
      cancelled = true;
      window.clearTimeout(watchdogId);
      const active = playerRef.current;
      playerRef.current = null;
      if (active) {
        try {
          active.pauseVideo();
          active.destroy();
        } catch {
          // Ignore YouTube teardown errors
        }
      }
      if (mountNode) {
        mountNode.innerHTML = '';
      }
    };
  }, [videoKey]);

  // Apply mute/unmute live without reloading the trailer
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerReady) return;
    try {
      if (isMuted) {
        player.mute?.();
      } else {
        player.unMute?.();
      }
    } catch {
      // Ignore transient YouTube API errors
    }
  }, [isMuted, playerReady]);

  // Apply play/pause live without reloading the trailer
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerReady) return;
    try {
      if (isPaused) {
        player.pauseVideo();
      } else {
        player.playVideo();
      }
    } catch {
      // Ignore transient YouTube API errors
    }
  }, [isPaused, playerReady]);

  return (
    <div className="relative w-full aspect-video bg-[#07090F] overflow-hidden select-none">
      {/* Backdrop poster stays visible until video frames paint so there is no black flash */}
      {backdropUrl ? (
        <img
          src={backdropUrl}
          alt={`${title} preview`}
          referrerPolicy="no-referrer"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
            playerReady ? 'opacity-20' : 'opacity-85'
          }`}
        />
      ) : (
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#0050AA]/35 via-[#090F1E] to-[#05070E]"
          aria-hidden="true"
        />
      )}

      {/* YouTube IFrame container scaled slightly to crop black letterbox edges cleanly */}
      <div
        ref={mountRef}
        className={`absolute inset-0 w-full h-full transition-opacity duration-300 [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:border-0 ${
          playerReady ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {!playerReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#05070E]/35 pointer-events-none">
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl glass-elevated text-xs font-medium text-white">
            <span className="w-3.5 h-3.5 rounded-full border-2 border-[#FFF000] border-t-transparent animate-spin" />
            <span>Loading trailer...</span>
          </div>
        </div>
      )}
    </div>
  );
}

interface ActiveSwipeCardProps {
  card: SwipeDeckCard;
  isMuted: boolean;
  isPaused: boolean;
  isSaved: boolean;
  exitDirection: 'left' | 'right' | 'up' | null;
  reducedMotion: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onSwipeLeft: () => void;
  onSwipeRight: () => void;
  onSuperLike: () => void;
  onOpenDetails: () => void;
  onTrailerError: () => void;
  onPlayerStateSync: (paused: boolean) => void;
}

function ActiveSwipeCard({
  card,
  isMuted,
  isPaused,
  isSaved,
  exitDirection,
  reducedMotion,
  onToggleMute,
  onTogglePause,
  onSwipeLeft,
  onSwipeRight,
  onSuperLike,
  onOpenDetails,
  onTrailerError,
  onPlayerStateSync,
}: ActiveSwipeCardProps) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const didDragRef = useRef(false);

  const rotate = useTransform(x, [-240, 0, 240], reducedMotion ? [0, 0, 0] : [-13, 0, 13]);
  const nopeOpacity = useTransform(x, [-130, -32], [1, 0]);
  const likeOpacity = useTransform(x, [32, 130], [0, 1]);
  const superOpacity = useTransform(y, [-125, -32], [1, 0]);

  const title = getMediaTitle(card.details || card.summary);
  const year = getMediaYear(card.details || card.summary);
  const rating =
    (card.details.vote_average || card.summary.vote_average || 0) > 0
      ? (card.details.vote_average || card.summary.vote_average).toFixed(1)
      : 'NR';
  const duration = formatDuration(card);
  const ageRating = getCardAgeRating(card);
  const posterUrl = getTmdbPosterUrl(card.details.poster_path || card.summary.poster_path, 'w342');
  const backdropUrl = getTmdbBackdropUrl(
    card.details.backdrop_path || card.summary.backdrop_path,
    'w1280'
  );
  const genreLine = (card.details.genres || [])
    .map((g) => g.name)
    .slice(0, 3)
    .join(' · ');

  const handleDragStart = () => {
    didDragRef.current = true;
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 60);

    const { offset, velocity } = info;
    const isUpSwipe =
      (offset.y < -100 || (offset.y < -65 && velocity.y < -450)) &&
      Math.abs(offset.y) > Math.abs(offset.x) * 1.15;

    if (isUpSwipe) {
      onSuperLike();
      return;
    }

    if (offset.x > 110 || (offset.x > 65 && velocity.x > 450)) {
      onSwipeRight();
      return;
    }

    if (offset.x < -110 || (offset.x < -65 && velocity.x < -450)) {
      onSwipeLeft();
      return;
    }
  };

  const animateTarget = useMemo(() => {
    if (!exitDirection) {
      return { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 };
    }
    if (reducedMotion) {
      return { x: 0, y: 0, rotate: 0, scale: 0.96, opacity: 0 };
    }
    if (exitDirection === 'left') {
      return { x: -560, y: 24, rotate: -18, scale: 0.96, opacity: 0 };
    }
    if (exitDirection === 'right') {
      return { x: 560, y: 24, rotate: 18, scale: 0.96, opacity: 0 };
    }
    return { x: 0, y: -440, rotate: 0, scale: 1.04, opacity: 0 };
  }, [exitDirection, reducedMotion]);

  return (
    <motion.article
      style={{ x, y, rotate }}
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
      animate={animateTarget}
      transition={{ duration: 0.21, ease: [0.16, 1, 0.3, 1] }}
      drag={!exitDirection}
      dragElastic={0.85}
      dragSnapToOrigin
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      className="relative z-10 w-full rounded-3xl overflow-hidden glass-elevated shadow-2xl cursor-grab active:cursor-grabbing touch-none select-none"
      aria-label={`${title} trailer swipe card`}
    >
      {/* Top 16:9 Live Trailer Stage */}
      <div className="relative">
        <TrailerViewport
          videoKey={card.trailerKey}
          title={title}
          backdropUrl={backdropUrl}
          isMuted={isMuted}
          isPaused={isPaused}
          onPlaybackReady={() => {}}
          onPlaybackError={onTrailerError}
          onStateSync={onPlayerStateSync}
        />

        {/* Measured scrim for crisp top & bottom overlays */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#070B16] via-transparent to-[#05070E]/65 pointer-events-none"
          aria-hidden="true"
        />

        {/* Gesture-capture layer over YouTube iframe so dragging works anywhere on the card */}
        <div
          className="absolute inset-0 z-10"
          onClick={() => {
            if (didDragRef.current) return;
            onTogglePause();
          }}
        />

        {/* Top Bar: Quiet Trailer Metadata + Audio / Playback HUD */}
        <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 z-20 flex items-center justify-between gap-3 pointer-events-none">
          <div className="min-w-0 px-3 py-1.5 rounded-xl bg-[#05070E]/70 backdrop-blur-md border border-white/15">
            <p className="text-[11px] font-mono text-[#CBD5E1] truncate">
              <span className="text-[#FFF000] font-semibold">Trailer</span>
              <span aria-hidden="true"> · </span>
              <span>{card.mediaType === 'tv' ? 'TV Series' : 'Movie'}</span>
              {isPaused && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-white">Paused</span>
                </>
              )}
            </p>
          </div>

          <div
            className="flex items-center gap-2 pointer-events-auto"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute trailer (M)' : 'Mute trailer (M)'}
              title={isMuted ? 'Unmute trailer (M)' : 'Mute trailer (M)'}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                isMuted
                  ? 'glass-gold font-bold'
                  : 'bg-[#05070E]/75 backdrop-blur-md border border-white/20 text-white hover:border-[#FFF000]/70'
              }`}
            >
              {isMuted ? (
                <>
                  <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Unmute</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 shrink-0 text-[#FFF000]" aria-hidden="true" />
                  <span>Sound On</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              aria-label={isPaused ? 'Resume trailer (Space)' : 'Pause trailer (Space)'}
              title={isPaused ? 'Resume trailer (Space)' : 'Pause trailer (Space)'}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#05070E]/75 backdrop-blur-md border border-white/20 text-white hover:border-white/40 flex items-center justify-center cursor-pointer"
            >
              {isPaused ? (
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              ) : (
                <Pause className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenDetails}
              aria-label={`View full details for ${title}`}
              title="View full details"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[#05070E]/75 backdrop-blur-md border border-white/20 text-white hover:border-white/40 flex items-center justify-center cursor-pointer"
            >
              <Info className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Live Swipe Direction Stamps (both drag-driven and button-triggered) */}
        <motion.div
          style={{ opacity: exitDirection === 'left' ? 1 : nopeOpacity }}
          className="absolute top-16 left-5 z-20 pointer-events-none -rotate-12 border-2 border-[#E60A14] bg-[#E60A14]/20 backdrop-blur-sm px-4 py-1.5 rounded-xl"
          aria-hidden="true"
        >
          <span className="font-display text-xl sm:text-2xl font-extrabold tracking-widest text-[#FCA5A5]">
            NOPE
          </span>
        </motion.div>

        <motion.div
          style={{ opacity: exitDirection === 'right' ? 1 : likeOpacity }}
          className="absolute top-16 right-5 z-20 pointer-events-none rotate-12 border-2 border-emerald-400 bg-emerald-500/20 backdrop-blur-sm px-4 py-1.5 rounded-xl"
          aria-hidden="true"
        >
          <span className="font-display text-xl sm:text-2xl font-extrabold tracking-widest text-emerald-300">
            MY LIST
          </span>
        </motion.div>

        <motion.div
          style={{ opacity: exitDirection === 'up' ? 1 : superOpacity }}
          className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 pointer-events-none border-2 border-[#FFF000] bg-[#05070E]/80 backdrop-blur-md px-5 py-2 rounded-xl"
          aria-hidden="true"
        >
          <span className="font-display text-lg sm:text-xl font-extrabold tracking-widest text-[#FFF000] whitespace-nowrap">
            WATCH NOW
          </span>
        </motion.div>
      </div>

      {/* Movie / TV Show Lockup Below Trailer */}
      <div className="p-5 sm:p-6 bg-gradient-to-b from-[#070B16] to-[#090E1C] space-y-3.5">
        <div className="flex items-start gap-4">
          <div className="w-14 sm:w-16 aspect-[2/3] rounded-xl overflow-hidden bg-white/5 border border-white/15 shrink-0">
            {posterUrl ? (
              <img
                src={posterUrl}
                alt={`${title} poster`}
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-1.5 text-center text-[10px] font-semibold text-[#94A3B8]">
                {title}
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono text-[#CBD5E1] tabular-nums">
              <span className="text-[#FFF000] font-semibold">★ {rating}</span>
              {year && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{year}</span>
                </>
              )}
              {duration && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{duration}</span>
                </>
              )}
              {ageRating && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{ageRating}</span>
                </>
              )}
              {isSaved && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-300 font-semibold">In My List</span>
                </>
              )}
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight [text-wrap:balance] line-clamp-2">
              {title}
            </h2>

            {genreLine && (
              <p className="text-xs font-mono text-[#94A3B8] truncate">{genreLine}</p>
            )}
          </div>
        </div>

        <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed line-clamp-2">
          {card.details.overview || card.summary.overview || 'Swipe right to save to My List, or Super Like to stream immediately.'}
        </p>
      </div>
    </motion.article>
  );
}

export function MovieTinderDeck({
  mediaChoice,
  onMediaChoiceChange,
  selectedGenreNames,
  minRating,
  yearFrom,
  yearTo,
  runtimePreset,
  movieGenres,
  tvGenres,
  activeFilterCount,
  onResetFilters,
  onOpenFilters,
  onSelectDetails,
  onWatch,
}: MovieTinderDeckProps) {
  const { isInWatchlist, toggleWatchlist, showToast } = useLibrary();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [deckQueue, setDeckQueue] = useState<SwipeDeckCard[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [refilling, setRefilling] = useState(false);
  const [deckError, setDeckError] = useState('');
  const [isMuted, setIsMuted] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | 'up' | null>(null);
  const [swipedCount, setSwipedCount] = useState(0);
  const [savedCount, setSavedCount] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);

  const seenKeysRef = useRef<Set<string>>(new Set());
  const queuedKeysRef = useRef<Set<string>>(new Set());
  const generationRef = useRef(0);
  const fetchingRef = useRef(false);
  const swipeLockRef = useRef(false);
  const consecutiveTrailerErrorsRef = useRef(0);

  const filterSignature = useMemo(
    () =>
      JSON.stringify({
        mediaChoice,
        selectedGenreNames: [...selectedGenreNames].sort(),
        minRating,
        yearFrom: yearFrom ?? null,
        yearTo: yearTo ?? null,
        runtimePreset,
        reloadNonce,
      }),
    [mediaChoice, minRating, reloadNonce, runtimePreset, selectedGenreNames, yearFrom, yearTo]
  );

  const fetchTrailerVerifiedBatch = useCallback(
    async (needed: number, gen: number): Promise<SwipeDeckCard[]> => {
      const kindsToQuery: MediaKind[] =
        mediaChoice === 'movie'
          ? ['movie']
          : mediaChoice === 'tv'
            ? ['tv']
            : Math.random() < 0.5
              ? ['movie', 'tv']
              : ['tv', 'movie'];

      const runtimeRule = RUNTIME_BOUNDS[runtimePreset];
      const candidates: Array<{ kind: MediaKind; item: TmdbMediaSummary }> = [];

      for (const kind of kindsToQuery) {
        const resolvedIds = resolveGenreIdsForKind(
          selectedGenreNames,
          movieGenres,
          tvGenres,
          kind
        );
        if (resolvedIds === null) continue;

        const sortPool =
          minRating >= 7
            ? ['popularity.desc', 'vote_average.desc', 'vote_count.desc']
            : ['popularity.desc', 'vote_count.desc'];
        const sortBy = sortPool[Math.floor(Math.random() * sortPool.length)];

        const queryOptions = {
          genreIds: resolvedIds,
          sortBy,
          minRating: minRating || undefined,
          minVotes: minRating >= 7 ? 150 : 50,
          yearFrom,
          yearTo,
          runtimeMin: kind === 'movie' ? runtimeRule.min : undefined,
          runtimeMax: kind === 'movie' ? runtimeRule.max : undefined,
        };

        const firstPage = await discoverCatalog(kind, { ...queryOptions, page: 1 });
        if (gen !== generationRef.current) return [];
        if (!firstPage.results || firstPage.results.length === 0) continue;

        const maxPage = Math.min(Math.max(1, firstPage.total_pages || 1), 18);
        const randomPage = maxPage > 1 ? Math.floor(Math.random() * maxPage) + 1 : 1;
        const pageData =
          randomPage === 1
            ? firstPage
            : await discoverCatalog(kind, { ...queryOptions, page: randomPage });
        if (gen !== generationRef.current) return [];

        const rawItems =
          pageData.results && pageData.results.length > 0 ? pageData.results : firstPage.results;

        const filtered = rawItems.filter((item) => {
          const itemKey = `${kind}_${item.id}`;
          if (seenKeysRef.current.has(itemKey) || queuedKeysRef.current.has(itemKey)) {
            return false;
          }
          if (minRating > 0 && (item.vote_average || 0) < minRating) {
            return false;
          }
          if (yearFrom || yearTo) {
            const yr = Number(getMediaYear(item));
            if (!yr) return false;
            if (yearFrom && yr < yearFrom) return false;
            if (yearTo && yr > yearTo) return false;
          }
          return true;
        });

        for (const item of shuffleArray(filtered)) {
          candidates.push({ kind, item });
        }
      }

      const shuffledCandidates = shuffleArray(candidates);
      const verified: SwipeDeckCard[] = [];
      const BATCH_SIZE = 4;

      for (let i = 0; i < shuffledCandidates.length && verified.length < needed; i += BATCH_SIZE) {
        if (gen !== generationRef.current) return [];
        const chunk = shuffledCandidates.slice(i, i + BATCH_SIZE);
        const settled = await Promise.allSettled(
          chunk.map(async ({ kind, item }) => {
            const details =
              kind === 'movie' ? await getMovieDetails(item.id) : await getTvDetails(item.id);
            const trailer = getBestTrailer(details.videos);
            if (!trailer?.key) return null;
            return {
              key: `${kind}_${item.id}`,
              mediaType: kind,
              summary: { ...item, media_type: kind },
              details,
              trailerKey: trailer.key,
              trailerName: trailer.name || 'Official Trailer',
            } satisfies SwipeDeckCard;
          })
        );

        if (gen !== generationRef.current) return [];
        for (const result of settled) {
          if (result.status === 'fulfilled' && result.value) {
            const card = result.value;
            if (!seenKeysRef.current.has(card.key) && !queuedKeysRef.current.has(card.key)) {
              queuedKeysRef.current.add(card.key);
              verified.push(card);
              if (verified.length >= needed) break;
            }
          }
        }
      }

      return verified;
    },
    [mediaChoice, minRating, movieGenres, runtimePreset, selectedGenreNames, tvGenres, yearFrom, yearTo]
  );

  const refillDeck = useCallback(
    async (isInitial: boolean, currentCount: number) => {
      if (fetchingRef.current) return;
      const needed = Math.max(1, TARGET_BUFFER_SIZE - currentCount);
      const gen = generationRef.current;
      fetchingRef.current = true;
      if (isInitial) {
        setLoadingInitial(true);
        setDeckError('');
      } else {
        setRefilling(true);
      }

      try {
        let cards = await fetchTrailerVerifiedBatch(needed, gen);
        // Retry once on a fresh random page if first pass returned too few trailer matches
        if (gen === generationRef.current && cards.length === 0) {
          cards = await fetchTrailerVerifiedBatch(needed, gen);
        }
        if (gen !== generationRef.current) return;

        if (cards.length > 0) {
          setDeckQueue((prev) => {
            const existing = new Set(prev.map((c) => c.key));
            const uniqueNew = cards.filter((c) => !existing.has(c.key));
            return [...prev, ...uniqueNew];
          });
          setDeckError('');
        } else if (currentCount === 0) {
          setDeckError(
            'No movies or TV shows with YouTube trailers matched your current filters. Try loosening the filters or shuffling a fresh deck.'
          );
        }
      } catch (err) {
        if (gen !== generationRef.current) return;
        if (currentCount === 0) {
          setDeckError(
            err instanceof Error
              ? err.message
              : 'Could not load trailer deck right now. Please try again.'
          );
        }
      } finally {
        if (gen === generationRef.current) {
          fetchingRef.current = false;
          setLoadingInitial(false);
          setRefilling(false);
        }
      }
    },
    [fetchTrailerVerifiedBatch]
  );

  // Reset and load a fresh deck whenever filters change or user shuffles
  useEffect(() => {
    generationRef.current += 1;
    fetchingRef.current = false;
    swipeLockRef.current = false;
    consecutiveTrailerErrorsRef.current = 0;
    queuedKeysRef.current.clear();
    setDeckQueue([]);
    setExitDirection(null);
    setIsPaused(false);
    void refillDeck(true, 0);
  }, [filterSignature, refillDeck]);

  // Keep rolling queue topped up in the background
  useEffect(() => {
    if (!loadingInitial && !fetchingRef.current && deckQueue.length <= REFILL_THRESHOLD && !deckError) {
      void refillDeck(false, deckQueue.length);
    }
  }, [deckError, deckQueue.length, loadingInitial, refillDeck]);

  const activeCard = deckQueue[0] || null;
  const upcomingCards = deckQueue.slice(1, 4);
  const activeSaved = activeCard ? isInWatchlist(activeCard.mediaType, activeCard.summary.id) : false;

  const commitAdvance = useCallback(
    (card: SwipeDeckCard, direction: 'left' | 'right' | 'up', onAfterExit?: () => void) => {
      if (swipeLockRef.current) return;
      swipeLockRef.current = true;
      setExitDirection(direction);
      seenKeysRef.current.add(card.key);
      queuedKeysRef.current.delete(card.key);

      const exitMs = prefersReducedMotion ? 150 : 210;
      window.setTimeout(() => {
        if (direction !== 'up') {
          setDeckQueue((prev) => prev.filter((item) => item.key !== card.key));
          setExitDirection(null);
          setIsPaused(false);
          setSwipedCount((c) => c + 1);
        }
        swipeLockRef.current = false;
        onAfterExit?.();
      }, exitMs);
    },
    [prefersReducedMotion]
  );

  const handleSwipeLeft = useCallback(() => {
    if (!activeCard || swipeLockRef.current) return;
    consecutiveTrailerErrorsRef.current = 0;
    commitAdvance(activeCard, 'left');
  }, [activeCard, commitAdvance]);

  const handleSwipeRight = useCallback(() => {
    if (!activeCard || swipeLockRef.current) return;
    consecutiveTrailerErrorsRef.current = 0;
    const title = getMediaTitle(activeCard.details || activeCard.summary);
    const alreadySaved = isInWatchlist(activeCard.mediaType, activeCard.summary.id);

    if (alreadySaved) {
      showToast(`${title} is already in My List`);
    } else {
      setSavedCount((c) => c + 1);
      void toggleWatchlist({
        tmdbId: activeCard.summary.id,
        mediaType: activeCard.mediaType,
        title,
        posterPath: activeCard.details.poster_path || activeCard.summary.poster_path,
        backdropPath: activeCard.details.backdrop_path || activeCard.summary.backdrop_path,
        releaseYear: getMediaYear(activeCard.details || activeCard.summary),
        voteAverage: activeCard.details.vote_average || activeCard.summary.vote_average || 0,
      });
    }

    commitAdvance(activeCard, 'right');
  }, [activeCard, commitAdvance, isInWatchlist, showToast, toggleWatchlist]);

  const handleSuperLike = useCallback(() => {
    if (!activeCard || swipeLockRef.current) return;
    consecutiveTrailerErrorsRef.current = 0;
    const targetCard = activeCard;
    commitAdvance(targetCard, 'up', () => {
      onWatch(
        targetCard.mediaType,
        targetCard.summary.id,
        targetCard.mediaType === 'tv' ? 1 : undefined,
        targetCard.mediaType === 'tv' ? 1 : undefined
      );
    });
  }, [activeCard, commitAdvance, onWatch]);

  const handleTrailerPlaybackError = useCallback(() => {
    if (!activeCard || swipeLockRef.current) return;
    consecutiveTrailerErrorsRef.current += 1;
    if (consecutiveTrailerErrorsRef.current <= 3) {
      seenKeysRef.current.add(activeCard.key);
      queuedKeysRef.current.delete(activeCard.key);
      setDeckQueue((prev) => prev.filter((item) => item.key !== activeCard.key));
      setIsPaused(false);
    } else {
      showToast('Some YouTube trailers were restricted — swipe or shuffle for the next pick.');
    }
  }, [activeCard, showToast]);

  const handleShuffleFresh = useCallback(() => {
    seenKeysRef.current.clear();
    setReloadNonce((n) => n + 1);
  }, []);

  // Desktop keyboard shortcuts for effortless swiping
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

      if (!activeCard) return;

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleSwipeLeft();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleSwipeRight();
      } else if (e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault();
        handleSuperLike();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setIsMuted((prev) => !prev);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsPaused((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeCard, handleSuperLike, handleSwipeLeft, handleSwipeRight]);

  const nextCardPreview = upcomingCards[0] || null;
  const nextCardBackdrop = nextCardPreview
    ? getTmdbBackdropUrl(
        nextCardPreview.details.backdrop_path || nextCardPreview.summary.backdrop_path,
        'w780'
      )
    : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
      {/* Primary Centerpiece: Interactive Trailer Swipe Stack + Action Dock */}
      <div className="lg:col-span-8 space-y-5">
        {loadingInitial ? (
          <div className="rounded-3xl overflow-hidden glass-surface">
            <div className="aspect-video bg-white/[0.04] animate-pulse flex items-center justify-center">
              <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl glass-elevated text-xs font-medium text-[#CBD5E1]">
                <span className="w-4 h-4 rounded-full border-2 border-[#FFF000] border-t-transparent animate-spin" />
                <span>Finding trailer-ready movies &amp; shows...</span>
              </div>
            </div>
            <div className="p-6 flex items-start gap-4">
              <div className="w-16 aspect-[2/3] rounded-xl glass-control animate-pulse shrink-0" />
              <div className="flex-1 space-y-2.5">
                <div className="h-3.5 w-44 rounded glass-control animate-pulse" />
                <div className="h-7 w-2/3 rounded glass-control animate-pulse" />
                <div className="h-10 w-full rounded glass-control animate-pulse" />
              </div>
            </div>
          </div>
        ) : deckError && !activeCard ? (
          <div
            role="alert"
            className="glass-surface !border-[#E60A14]/45 rounded-3xl p-8 text-center space-y-5"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#E60A14]/15 border border-[#E60A14]/40 text-[#FCA5A5] mx-auto flex items-center justify-center">
              <Flame className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="font-display text-xl font-bold text-white">No Trailer Matches Found</h2>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">{deckError}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Reset Filters</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleShuffleFresh}
                className="px-5 py-2.5 rounded-xl glass-cobalt text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Reload Deck</span>
              </button>
            </div>
          </div>
        ) : activeCard ? (
          <>
            {/* Card Stack Stage */}
            <div className="relative pt-1 pb-3 overflow-x-clip">
              {/* Subtle Next-Card Depth Peek */}
              {nextCardPreview && (
                <div
                  aria-hidden="true"
                  className="absolute inset-x-3 sm:inset-x-5 top-4 bottom-0 rounded-3xl overflow-hidden glass-surface opacity-55 scale-[0.97] pointer-events-none"
                >
                  {nextCardBackdrop && (
                    <img
                      src={nextCardBackdrop}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-30 blur-[2px]"
                    />
                  )}
                </div>
              )}

              <ActiveSwipeCard
                key={activeCard.key}
                card={activeCard}
                isMuted={isMuted}
                isPaused={isPaused}
                isSaved={activeSaved}
                exitDirection={exitDirection}
                reducedMotion={prefersReducedMotion}
                onToggleMute={() => setIsMuted((m) => !m)}
                onTogglePause={() => setIsPaused((p) => !p)}
                onSwipeLeft={handleSwipeLeft}
                onSwipeRight={handleSwipeRight}
                onSuperLike={handleSuperLike}
                onOpenDetails={() => onSelectDetails(activeCard.mediaType, activeCard.summary.id)}
                onTrailerError={handleTrailerPlaybackError}
                onPlayerStateSync={(paused) => setIsPaused(paused)}
              />
            </div>

            {/* Natural Thumb-Zone Swipe Action Dock */}
            <div className="glass-surface rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-center gap-3 sm:gap-5">
              <button
                type="button"
                onClick={handleSwipeLeft}
                disabled={Boolean(exitDirection)}
                aria-label="Swipe left to pass (Left Arrow)"
                className="min-h-[52px] min-w-[110px] sm:min-w-[132px] px-5 py-3 rounded-2xl glass-control hover:!border-[#E60A14]/75 hover:bg-[#E60A14]/15 text-[#FCA5A5] hover:text-white font-semibold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50 active:scale-[0.97] transition-all"
              >
                <X className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Pass</span>
              </button>

              <button
                type="button"
                onClick={handleSuperLike}
                disabled={Boolean(exitDirection)}
                aria-label="Super Like to watch now (Up Arrow or Enter)"
                className="min-h-[56px] min-w-[158px] sm:min-w-[184px] px-6 py-3.5 rounded-2xl glass-gold font-display font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50 active:scale-[0.97]"
              >
                <Star className="w-5 h-5 fill-current shrink-0" aria-hidden="true" />
                <span>Watch Now</span>
              </button>

              <button
                type="button"
                onClick={handleSwipeRight}
                disabled={Boolean(exitDirection)}
                aria-label="Swipe right to save to My List (Right Arrow)"
                className={`min-h-[52px] min-w-[122px] sm:min-w-[144px] px-5 py-3 rounded-2xl font-semibold text-sm inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-50 active:scale-[0.97] transition-all ${
                  activeSaved
                    ? 'glass-cobalt !border-emerald-400/70 text-emerald-300'
                    : 'glass-control hover:!border-emerald-400/75 hover:bg-emerald-500/15 text-emerald-300 hover:text-white'
                }`}
              >
                {activeSaved ? (
                  <Check className="w-5 h-5 shrink-0" aria-hidden="true" />
                ) : (
                  <Heart className="w-5 h-5 shrink-0" aria-hidden="true" />
                )}
                <span>{activeSaved ? 'In My List' : 'Save'}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="glass-surface rounded-3xl p-10 text-center space-y-4">
            <div className="w-10 h-10 rounded-full border-2 border-[#FFF000] border-t-transparent animate-spin mx-auto" />
            <p className="text-sm text-[#CBD5E1]">Loading fresh trailer picks...</p>
          </div>
        )}
      </div>

      {/* Right Companion Rail: Quick Deck Filters, Up Next Queue & Desktop Shortcuts */}
      <aside className="lg:col-span-4 space-y-5">
        {/* Quick Deck Scope & Session Tally */}
        <section className="glass-surface rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-white">Deck Controls</h3>
              <p className="text-xs text-[#94A3B8] mt-0.5 tabular-nums">
                {swipedCount} swiped · {savedCount} saved this session
              </p>
            </div>
            <button
              type="button"
              onClick={handleShuffleFresh}
              disabled={loadingInitial}
              aria-label="Shuffle a fresh trailer deck"
              className="min-h-[40px] min-w-[40px] px-3 rounded-xl glass-control text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#FFF000] shrink-0 ${refilling ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Shuffle</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 glass-control rounded-xl">
            {(['both', 'movie', 'tv'] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                onClick={() => onMediaChoiceChange(choice)}
                className={`min-h-[40px] py-2 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  mediaChoice === choice
                    ? 'glass-cobalt text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {choice === 'movie' && <Film className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                {choice === 'tv' && <Tv className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                <span>
                  {choice === 'both' ? 'Both' : choice === 'movie' ? 'Movies' : 'TV Shows'}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
            <button
              type="button"
              onClick={onOpenFilters}
              className="text-xs font-semibold text-[#CBD5E1] hover:text-white inline-flex items-center gap-1.5 cursor-pointer py-1"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
              <span>
                {activeFilterCount > 0
                  ? `Refine Filters (${activeFilterCount} active)`
                  : 'Filter by Genre, Rating & Era'}
              </span>
            </button>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={onResetFilters}
                className="text-xs font-semibold text-[#FFF000] hover:underline cursor-pointer whitespace-nowrap"
              >
                Reset
              </button>
            )}
          </div>
        </section>

        {/* Up Next Trailer-Verified Queue */}
        <section className="glass-surface rounded-3xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-white">Up Next in Deck</h3>
            <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
              {refilling ? 'Prefetching...' : `${upcomingCards.length} ready`}
            </span>
          </div>

          {upcomingCards.length === 0 ? (
            <div className="space-y-2.5">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <div className="w-10 h-14 rounded-lg glass-control animate-pulse shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-3/4 rounded glass-control animate-pulse" />
                    <div className="h-3 w-1/2 rounded glass-control animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ul className="divide-y divide-white/10">
              {upcomingCards.map((item) => {
                const itemTitle = getMediaTitle(item.details || item.summary);
                const itemYear = getMediaYear(item.details || item.summary);
                const itemPoster = getTmdbPosterUrl(
                  item.details.poster_path || item.summary.poster_path,
                  'w185'
                );
                const itemRating =
                  (item.details.vote_average || item.summary.vote_average || 0) > 0
                    ? (item.details.vote_average || item.summary.vote_average).toFixed(1)
                    : 'NR';

                return (
                  <li key={item.key} className="py-2.5 first:pt-0 last:pb-0 flex items-center gap-3">
                    <div className="w-10 h-14 rounded-lg overflow-hidden bg-white/5 border border-white/10 shrink-0">
                      {itemPoster ? (
                        <img
                          src={itemPoster}
                          alt={itemTitle}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-[#94A3B8]">
                          {item.mediaType === 'tv' ? 'TV' : 'Film'}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">{itemTitle}</p>
                      <p className="text-xs font-mono text-[#94A3B8] tabular-nums">
                        {item.mediaType === 'tv' ? 'Series' : 'Movie'}
                        {itemYear ? ` · ${itemYear}` : ''}
                        {` · ★ ${itemRating}`}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Desktop Keyboard Shortcuts Reference */}
        <section className="hidden md:block glass-surface rounded-3xl p-5 space-y-3">
          <h3 className="font-display text-base font-bold text-white">Keyboard Shortcuts</h3>
          <dl className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#CBD5E1]">Pass / Next trailer</dt>
              <dd className="font-mono text-[#FFF000] px-2 py-0.5 rounded-lg bg-white/[0.06] border border-white/15">
                ←
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#CBD5E1] inline-flex items-center gap-1.5">
                <Bookmark className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                <span>Save to My List</span>
              </dt>
              <dd className="font-mono text-emerald-300 px-2 py-0.5 rounded-lg bg-white/[0.06] border border-white/15">
                →
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#CBD5E1] inline-flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-[#FFF000]" aria-hidden="true" />
                <span>Super Like · Watch Now</span>
              </dt>
              <dd className="font-mono text-[#FFF000] px-2 py-0.5 rounded-lg bg-white/[0.06] border border-white/15">
                ↑ / Enter
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#CBD5E1]">Mute / Unmute audio</dt>
              <dd className="font-mono text-white px-2 py-0.5 rounded-lg bg-white/[0.06] border border-white/15">
                M
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[#CBD5E1]">Pause / Play trailer</dt>
              <dd className="font-mono text-white px-2 py-0.5 rounded-lg bg-white/[0.06] border border-white/15">
                Space
              </dd>
            </div>
          </dl>
        </section>
      </aside>
    </div>
  );
}
