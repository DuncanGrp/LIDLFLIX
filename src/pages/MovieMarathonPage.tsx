import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Film,
  Info,
  ListVideo,
  Play,
  Popcorn,
  Sparkles,
  X,
} from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { getTmdbBackdropUrl, getTmdbPosterUrl } from '../services/tmdb';
import type { MarathonFilm, MovieMarathon } from '../types/admin';
import type { MediaKind } from '../types/tmdb';
import { formatRuntimeMinutes } from '../utils/liveChannels';
import {
  applyMarathonFilmMeta,
  fetchMarathonFilmMeta,
  getMarathonTotalRuntimeMinutes,
  getMissingMarathonMetaIds,
  readMarathonFilmMetaCache,
  writeMarathonFilmMetaCache,
  type MarathonFilmMetaMap,
} from '../utils/marathons';
import { WatchPage } from './WatchPage';

interface MovieMarathonPageProps {
  marathonId?: string;
  onOpenMarathon: (id: string | undefined, replace?: boolean) => void;
  onSelectDetails: (mediaType: MediaKind, tmdbId: number) => void;
  onWatchTarget: (mediaType: MediaKind, tmdbId: number) => void;
}

interface PlayingState {
  marathonId: string;
  filmIndex: number;
}

function getFilmPoster(film: MarathonFilm): string {
  return getTmdbPosterUrl(film.posterUrl || film.backdropUrl, 'w342');
}

function getFilmBackdrop(film: MarathonFilm, size: 'w780' | 'w1280' = 'w1280'): string {
  return getTmdbBackdropUrl(film.backdropUrl || film.posterUrl, size);
}

function getYearRangeLabel(films: MarathonFilm[]): string {
  const years = films
    .map((film) => film.year)
    .filter((year) => /^\d{4}$/.test(year))
    .sort();
  if (years.length === 0) return '';
  const first = years[0];
  const last = years[years.length - 1];
  return first === last ? first : `${first}–${last}`;
}

function MarathonCard({
  marathon,
  films,
  onOpen,
  onPlay,
}: {
  marathon: MovieMarathon;
  films: MarathonFilm[];
  onOpen: () => void;
  onPlay: () => void;
}) {
  const backdrop = films[0] ? getFilmBackdrop(films[0], 'w780') : '';
  const posters = films
    .slice(0, 4)
    .map((film) => getFilmPoster(film))
    .filter(Boolean);
  const totalRuntime = getMarathonTotalRuntimeMinutes(films);
  const yearRange = getYearRangeLabel(films);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-[#F8F7F3]/12 glass-surface shadow-[0_24px_80px_-30px_rgba(0,0,0,0.9)] transition-colors hover:border-[#E2B857]/45">
      <button
        type="button"
        onClick={onOpen}
        className="relative block w-full h-40 sm:h-44 overflow-hidden text-left cursor-pointer"
        aria-label={`Open ${marathon.name}`}
      >
        {backdrop ? (
          <img
            src={backdrop}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover opacity-60 transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <span
            className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(255, 59, 78,0.35),transparent_55%),radial-gradient(circle_at_85%_75%,rgba(246,211,101,0.28),transparent_55%)]"
            aria-hidden="true"
          />
        )}
        <span
          className="absolute inset-0 bg-gradient-to-t from-[#03040A] via-[#03040A]/55 to-[#03040A]/10"
          aria-hidden="true"
        />

        <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-[#F8F7F3]/15 text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#E2B857]">
          {marathon.isDefault ? (
            <Sparkles className="w-3 h-3" aria-hidden="true" />
          ) : (
            <Popcorn className="w-3 h-3" aria-hidden="true" />
          )}
          {marathon.isDefault ? 'Official Universe' : 'Custom Marathon'}
        </span>
        <span className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-[#F8F7F3]/15 text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#F8F7F3] tabular-nums">
          {films.length} film{films.length === 1 ? '' : 's'}
        </span>

        {posters.length > 0 && (
          <span className="absolute right-3 bottom-3 flex items-end -space-x-3">
            {posters.map((poster, index) => (
              <img
                key={`${poster}_${index}`}
                src={poster}
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="w-11 h-16 object-cover rounded-lg border border-[#F8F7F3]/25 shadow-xl bg-black/50"
                style={{ zIndex: posters.length - index }}
              />
            ))}
          </span>
        )}
      </button>

      <div className="relative flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <button
          type="button"
          onClick={onOpen}
          className="text-left cursor-pointer"
        >
          <h3 className="font-display text-lg sm:text-xl font-extrabold leading-tight tracking-[-0.01em] text-[#F8F7F3] group-hover:text-[#E2B857] transition-colors">
            {marathon.name}
          </h3>
        </button>
        {marathon.description && (
          <p className="text-xs sm:text-[13px] text-[#A9B0C4] leading-relaxed line-clamp-3">
            {marathon.description}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-mono text-[#A9B0C4] tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <ListVideo className="w-3.5 h-3.5" aria-hidden="true" />
            {films.length} film{films.length === 1 ? '' : 's'}
          </span>
          {totalRuntime > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {formatRuntimeMinutes(totalRuntime)}
            </span>
          )}
          {yearRange && <span>{yearRange}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onPlay}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-gold text-xs font-bold cursor-pointer transition-transform hover:scale-[1.02]"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>Play Marathon</span>
          </button>
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl glass-control hover:!border-[#F8F7F3]/70 text-xs font-semibold text-[#F8F7F3] cursor-pointer transition-colors"
          >
            <span>View Lineup</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function MovieMarathonPage({
  marathonId,
  onOpenMarathon,
  onSelectDetails,
  onWatchTarget,
}: MovieMarathonPageProps) {
  const { marathons, marathonsLoaded } = useSiteConfig();
  const [metaMap, setMetaMap] = useState<MarathonFilmMetaMap>(() =>
    readMarathonFilmMetaCache()
  );
  const [playing, setPlaying] = useState<PlayingState | null>(null);

  const mountedRef = useRef(true);
  const metaInFlightRef = useRef(false);
  const metaUnavailableRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Stop playback if the marathon disappears or is disabled/emptied while playing
  useEffect(() => {
    if (!playing) return;
    const found = marathons.find((item) => item.id === playing.marathonId);
    if (!found || found.films.length === 0) {
      setPlaying(null);
      return;
    }
    if (playing.filmIndex >= found.films.length) {
      setPlaying({ marathonId: playing.marathonId, filmIndex: found.films.length - 1 });
    }
  }, [marathons, playing]);

  const enabledMarathons = useMemo(
    () => marathons.filter((item) => item.enabled && item.films.length > 0),
    [marathons]
  );

  const routeMarathon = marathonId
    ? marathons.find((item) => item.id === marathonId) ?? null
    : null;
  const selectedMarathon =
    routeMarathon && routeMarathon.enabled && routeMarathon.films.length > 0
      ? routeMarathon
      : null;
  const isMissingRoute = Boolean(marathonId) && marathonsLoaded && !selectedMarathon;

  const playingMarathon = playing
    ? marathons.find((item) => item.id === playing.marathonId) ?? null
    : null;

  // Lazily resolve posters / backdrops / runtimes / overviews from TMDB
  const wantedIds = useMemo(() => {
    if (playingMarathon) {
      return getMissingMarathonMetaIds(playingMarathon.films, metaMap);
    }
    if (selectedMarathon) {
      return getMissingMarathonMetaIds(selectedMarathon.films, metaMap);
    }
    const ids: number[] = [];
    const seen = new Set<number>();
    for (const marathon of enabledMarathons) {
      for (const film of marathon.films.slice(0, 4)) {
        if (seen.has(film.tmdbId)) continue;
        seen.add(film.tmdbId);
        if (film.posterUrl && film.runtimeMinutes > 0) continue;
        const meta = metaMap[film.tmdbId];
        if (!meta || !meta.posterUrl) ids.push(film.tmdbId);
      }
    }
    return ids;
  }, [enabledMarathons, metaMap, playingMarathon, selectedMarathon]);

  const wantedKey = wantedIds.slice(0, 200).join(',');

  useEffect(() => {
    if (!wantedKey || metaUnavailableRef.current || metaInFlightRef.current) return;
    const ids = wantedKey
      .split(',')
      .map((value) => Number(value))
      .filter((value) => Number.isFinite(value) && value > 0);
    if (ids.length === 0) return;
    metaInFlightRef.current = true;
    void fetchMarathonFilmMeta(ids).then((fetched) => {
      metaInFlightRef.current = false;
      if (!mountedRef.current) return;
      const keys = Object.keys(fetched);
      if (keys.length === 0) {
        // Catalog proxy is not reachable/configured — don't hammer it on every render
        metaUnavailableRef.current = true;
        return;
      }
      setMetaMap((prev) => {
        const next = { ...prev, ...fetched };
        writeMarathonFilmMetaCache(next);
        return next;
      });
    });
  }, [wantedKey]);

  const enrichedById = useMemo(() => {
    const map = new Map<string, MarathonFilm[]>();
    for (const marathon of marathons) {
      map.set(marathon.id, applyMarathonFilmMeta(marathon.films, metaMap));
    }
    return map;
  }, [marathons, metaMap]);

  const enrichedSelectedFilms = selectedMarathon
    ? enrichedById.get(selectedMarathon.id) ?? selectedMarathon.films
    : [];
  const enrichedPlayingFilms = playingMarathon
    ? enrichedById.get(playingMarathon.id) ?? playingMarathon.films
    : [];

  const handleStartMarathon = useCallback((id: string, filmIndex = 0) => {
    setPlaying({ marathonId: id, filmIndex: Math.max(0, filmIndex) });
  }, []);

  const handlePlayNextFilm = useCallback(() => {
    setPlaying((prev) => {
      if (!prev) return prev;
      const found = marathons.find((item) => item.id === prev.marathonId);
      if (!found || prev.filmIndex + 1 >= found.films.length) return prev;
      return { marathonId: prev.marathonId, filmIndex: prev.filmIndex + 1 };
    });
  }, [marathons]);

  const handleExitMarathon = useCallback(
    (marathonIdToShow?: string) => {
      setPlaying(null);
      onOpenMarathon(marathonIdToShow);
    },
    [onOpenMarathon]
  );

  /* ---------- Playing view: WatchPage with marathon autoplay + queue ---------- */
  if (playing && playingMarathon && enrichedPlayingFilms.length > 0) {
    const safeIndex = Math.min(playing.filmIndex, enrichedPlayingFilms.length - 1);
    const activeFilm = enrichedPlayingFilms[safeIndex];
    const nextFilm = enrichedPlayingFilms[safeIndex + 1] ?? null;
    const totalFilms = enrichedPlayingFilms.length;
    const marathonNext = nextFilm
      ? {
          title: nextFilm.title,
          imageUrl: getFilmBackdrop(nextFilm) || getFilmPoster(nextFilm) || undefined,
          runtimeMinutes: nextFilm.runtimeMinutes || undefined,
          caption: `${playingMarathon.name} · Film ${safeIndex + 2} of ${totalFilms}`,
        }
      : null;

    return (
      <div className="space-y-5 pb-20">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 pt-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#E2B857]/15 border border-[#E2B857]/55 text-[#E2B857] text-[11px] font-mono font-bold uppercase tracking-[0.16em]">
                <Popcorn className="w-3.5 h-3.5" aria-hidden="true" />
                Movie Marathon
              </span>
              <span className="font-display text-base sm:text-lg font-bold text-[#F8F7F3] truncate max-w-[50vw]">
                {playingMarathon.name}
              </span>
              <span className="text-[11px] font-mono text-[#A9B0C4] tabular-nums">
                Film {safeIndex + 1} of {totalFilms} · {activeFilm.title}
                {activeFilm.year ? ` (${activeFilm.year})` : ''}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleExitMarathon(playingMarathon.id)}
              className="px-4 py-2 rounded-xl glass-control hover:!border-[#F8F7F3]/70 text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <X className="w-4 h-4 text-[#F8F7F3]" aria-hidden="true" />
              <span>Exit Marathon</span>
            </button>
          </div>
        </div>

        <WatchPage
          key={`${playingMarathon.id}_${activeFilm.tmdbId}_${safeIndex}`}
          mediaType="movie"
          tmdbId={activeFilm.tmdbId}
          marathonNext={marathonNext}
          onPlayMarathonNext={nextFilm ? handlePlayNextFilm : undefined}
          onReturnToDetails={(kind, id) => {
            setPlaying(null);
            onSelectDetails(kind, id);
          }}
          onSelectDetails={onSelectDetails}
          onChangeWatchTarget={(kind, id) => {
            setPlaying(null);
            onWatchTarget(kind, id);
          }}
        />

        <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#A9B0C4]">
              <ListVideo className="w-3.5 h-3.5" aria-hidden="true" />
              Marathon Queue · {totalFilms} film{totalFilms === 1 ? '' : 's'}
            </p>
            <p className="text-[11px] font-mono text-[#7E8599]">
              {nextFilm
                ? `Up next: ${nextFilm.title} — plays automatically when this film ends`
                : 'Final film in this marathon'}
            </p>
          </div>
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
            {enrichedPlayingFilms.map((film, index) => {
              const active = index === safeIndex;
              const poster = getFilmPoster(film);
              return (
                <button
                  key={`${film.tmdbId}_${index}`}
                  type="button"
                  onClick={() => handleStartMarathon(playingMarathon.id, index)}
                  className={`relative shrink-0 w-[220px] rounded-xl border p-2.5 flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-[#E2B857]/60 bg-[#E2B857]/[0.08]'
                      : 'border-[#F8F7F3]/10 glass-control hover:!border-[#F8F7F3]/40'
                  }`}
                  aria-current={active ? 'true' : undefined}
                >
                  {poster ? (
                    <img
                      src={poster}
                      alt=""
                      loading="lazy"
                      className="w-11 h-16 object-cover rounded-lg border border-[#F8F7F3]/10 shrink-0 bg-black/40"
                    />
                  ) : (
                    <span className="w-11 h-16 rounded-lg border border-[#F8F7F3]/10 shrink-0 bg-[#F8F7F3]/[0.05] flex items-center justify-center">
                      <Film className="w-4 h-4 text-[#7E8599]" aria-hidden="true" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 space-y-0.5 block">
                    <span className="block text-[10px] font-mono uppercase tracking-[0.14em] text-[#7E8599]">
                      {active ? (
                        <span className="inline-flex items-center gap-1.5 text-[#E2B857] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#E2B857] animate-pulse" />
                          Now Playing
                        </span>
                      ) : (
                        <span>Film #{index + 1}</span>
                      )}
                    </span>
                    <span className="block text-xs font-semibold text-[#F8F7F3] truncate">
                      {film.title}
                    </span>
                    <span className="block text-[10px] font-mono text-[#A9B0C4] tabular-nums truncate">
                      {film.year || 'Movie'}
                      {film.runtimeMinutes > 0 ? ` · ${formatRuntimeMinutes(film.runtimeMinutes)}` : ''}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Detail view: one universe lineup ---------- */
  if (selectedMarathon) {
    const films = enrichedSelectedFilms;
    const totalRuntime = getMarathonTotalRuntimeMinutes(films);
    const yearRange = getYearRangeLabel(films);
    const heroBackdrop = films[0] ? getFilmBackdrop(films[0]) : '';
    const firstFilm = films[0];

    return (
      <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-6 pb-20 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onOpenMarathon(undefined)}
            className="px-4 py-2 rounded-xl glass-control hover:!border-[#F8F7F3]/70 text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#F8F7F3]" aria-hidden="true" />
            <span>All Film Universes</span>
          </button>
          {firstFilm && (
            <button
              type="button"
              onClick={() => onSelectDetails('movie', firstFilm.tmdbId)}
              className="px-4 py-2 rounded-xl glass-control hover:!border-[#F8F7F3]/70 text-xs font-semibold text-[#F8F7F3] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Info className="w-4 h-4 text-[#F8F7F3]" aria-hidden="true" />
              <span>First Film Details</span>
            </button>
          )}
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-[#F8F7F3]/12 glass-surface shadow-[0_24px_80px_-24px_rgba(0,0,0,0.9)]">
          {heroBackdrop && (
            <img
              src={heroBackdrop}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#03040A] via-[#03040A]/85 to-[#03040A]/35"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#03040A] via-transparent to-transparent"
            aria-hidden="true"
          />

          <div className="relative p-6 sm:p-8 lg:p-10 space-y-5">
            <div className="space-y-2.5 max-w-3xl">
              <p className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#E2B857]">
                {selectedMarathon.isDefault ? (
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Popcorn className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                Movie Marathon · {selectedMarathon.isDefault ? 'Official Universe' : 'Custom Marathon'}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#F8F7F3] leading-tight tracking-[-0.02em]">
                {selectedMarathon.name}
              </h1>
              {selectedMarathon.description && (
                <p className="text-sm sm:text-[15px] text-[#CDD2E1] leading-relaxed">
                  {selectedMarathon.description}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono text-[#CDD2E1] tabular-nums">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F7F3]/[0.06] border border-[#F8F7F3]/12 text-[#F8F7F3] font-semibold">
                  <ListVideo className="w-3 h-3" aria-hidden="true" />
                  {films.length} film{films.length === 1 ? '' : 's'}
                </span>
                {totalRuntime > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F7F3]/[0.06] border border-[#F8F7F3]/12">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {formatRuntimeMinutes(totalRuntime)} total
                  </span>
                )}
                {yearRange && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F8F7F3]/[0.06] border border-[#F8F7F3]/12">
                    {yearRange}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => handleStartMarathon(selectedMarathon.id, 0)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl glass-gold text-sm font-bold cursor-pointer transition-transform hover:scale-[1.02]"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Play Marathon from Film 1</span>
              </button>
              <span className="text-xs text-[#A9B0C4] leading-relaxed max-w-md">
                Films play back-to-back automatically — when one ends, the next starts after a
                short Up Next countdown. Press Enter to skip the wait or Esc to cancel.
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <p className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#A9B0C4]">
            <ListVideo className="w-3.5 h-3.5" aria-hidden="true" />
            The Lineup — in marathon order
          </p>
          <ol className="space-y-2.5">
            {films.map((film, index) => {
              const poster = getFilmPoster(film);
              return (
                <li
                  key={`${film.tmdbId}_${index}`}
                  className="rounded-2xl border border-[#F8F7F3]/10 glass-control p-3 sm:p-4 flex items-center gap-3 sm:gap-4"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#F8F7F3]/[0.07] text-[#CDD2E1] text-xs font-mono font-bold inline-flex items-center justify-center shrink-0 tabular-nums">
                    {index + 1}
                  </span>
                  {poster ? (
                    <img
                      src={poster}
                      alt=""
                      loading="lazy"
                      className="w-14 h-20 sm:w-16 sm:h-24 object-cover rounded-lg border border-[#F8F7F3]/10 shrink-0 bg-black/40"
                    />
                  ) : (
                    <span className="w-14 h-20 sm:w-16 sm:h-24 rounded-lg border border-[#F8F7F3]/10 shrink-0 bg-[#F8F7F3]/[0.05] flex items-center justify-center">
                      <Film className="w-5 h-5 text-[#7E8599]" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm sm:text-base font-bold text-[#F8F7F3] leading-snug">
                      {film.title}
                      {film.year ? (
                        <span className="ml-2 text-[11px] font-mono font-normal text-[#A9B0C4] tabular-nums">
                          {film.year}
                        </span>
                      ) : null}
                    </p>
                    <p className="text-[11px] font-mono text-[#A9B0C4] tabular-nums">
                      {film.runtimeMinutes > 0 ? formatRuntimeMinutes(film.runtimeMinutes) : 'Movie'}
                      {film.runtimeMinutes > 0 ? ' · Film ' : 'Film '}
                      {index + 1} in marathon
                    </p>
                    {film.overview && (
                      <p className="hidden sm:block text-xs text-[#A9B0C4] leading-relaxed line-clamp-2">
                        {film.overview}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartMarathon(selectedMarathon.id, index)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl glass-gold text-xs font-bold cursor-pointer whitespace-nowrap transition-transform hover:scale-[1.02]"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>Play from here</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectDetails('movie', film.tmdbId)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl glass-control hover:!border-[#F8F7F3]/70 text-xs font-semibold text-[#F8F7F3] cursor-pointer whitespace-nowrap transition-colors"
                    >
                      <Info className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Details</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    );
  }

  /* ---------- List view: every film universe ---------- */
  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-6 lg:px-10 py-6 pb-20 space-y-8">
      <div className="relative overflow-hidden rounded-3xl border border-[#F8F7F3]/12 glass-surface px-6 py-8 sm:px-10 sm:py-10">
        <div
          className="absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(255, 59, 78,0.32),transparent_50%),radial-gradient(circle_at_88%_82%,rgba(246,211,101,0.24),transparent_52%)]"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#03040A]/90 via-transparent to-transparent"
          aria-hidden="true"
        />
        <div className="relative space-y-3 max-w-3xl">
          <p className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] text-[#E2B857]">
            <Popcorn className="w-3.5 h-3.5" aria-hidden="true" />
            Movie Marathon
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#F8F7F3] leading-tight tracking-[-0.02em]">
            Film Universes
          </h1>
          <p className="text-sm sm:text-[15px] text-[#CDD2E1] leading-relaxed">
            Pick a universe and press play. Every franchise runs in order and autoplays film after
            film — Iron Man 1 through Iron Man 3, the entire Marvel Cinematic Universe in
            chronological story order, Star Wars, Harry Potter, and more.
          </p>
        </div>
      </div>

      {isMissingRoute ? (
        <div className="max-w-xl mx-auto glass-elevated rounded-3xl p-8 sm:p-10 text-center space-y-4 border border-[#F8F7F3]/12">
          <div className="w-14 h-14 rounded-2xl glass-control mx-auto flex items-center justify-center">
            <Film className="w-7 h-7 text-[#E2B857]" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-[#F8F7F3]">
              This marathon isn&apos;t available
            </h2>
            <p className="text-sm text-[#CDD2E1] leading-relaxed">
              It may have been removed or switched off. Browse the film universes below to find
              another marathon.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenMarathon(undefined)}
            className="px-5 py-2.5 rounded-xl glass-gold text-sm font-bold cursor-pointer"
          >
            All Film Universes
          </button>
        </div>
      ) : enabledMarathons.length === 0 ? (
        <div className="max-w-xl mx-auto glass-elevated rounded-3xl p-8 sm:p-10 text-center space-y-4 border border-[#F8F7F3]/12">
          <div className="w-14 h-14 rounded-2xl glass-control mx-auto flex items-center justify-center">
            <Popcorn className="w-7 h-7 text-[#E2B857]" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-bold text-[#F8F7F3]">
              No marathons on right now
            </h2>
            <p className="text-sm text-[#CDD2E1] leading-relaxed">
              Check back soon — new film universes are on the way.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.18em] text-[#A9B0C4]">
              <Film className="w-3.5 h-3.5" aria-hidden="true" />
              {enabledMarathons.length} film universe{enabledMarathons.length === 1 ? '' : 'es'}
            </p>
            <p className="text-[11px] font-mono text-[#7E8599]">
              Autoplay · Up Next countdown between every film
            </p>
          </div>
          <div className="grid gap-4 sm:gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {enabledMarathons.map((marathon) => (
              <MarathonCard
                key={marathon.id}
                marathon={marathon}
                films={enrichedById.get(marathon.id) ?? marathon.films}
                onOpen={() => onOpenMarathon(marathon.id)}
                onPlay={() => handleStartMarathon(marathon.id, 0)}
              />
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[#F8F7F3]/10 glass-control px-4 py-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#A9B0C4] leading-relaxed">
        <span className="inline-flex items-center gap-2 text-[#F8F7F3] font-semibold">
          <Sparkles className="w-4 h-4 text-[#E2B857]" aria-hidden="true" />
          How marathons work
        </span>
        <span>
          Start any universe and each film rolls into the next automatically after an 8-second Up
          Next countdown — press Enter to jump straight to the next film or Esc to cancel.
        </span>
      </div>
    </div>
  );
}
