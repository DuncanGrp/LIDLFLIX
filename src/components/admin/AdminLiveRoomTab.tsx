import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Film,
  Loader2,
  Play,
  Power,
  Radio,
  RotateCcw,
  Save,
  Search,
  Tv,
} from 'lucide-react';
import {
  AdminEmptyState,
  AdminPill,
  AdminSearchField,
  AdminSectionHeader,
  AdminSegmented,
  AdminSkeleton,
} from './AdminUI';
import { useAdmin } from '../../context/AdminContext';
import { useSiteConfig } from '../../context/SiteConfigContext';
import { saveLiveRoomInFirestore } from '../../services/firebaseAdmin';
import {
  getMediaTitle,
  getMediaYear,
  getTmdbPosterUrl,
  searchMovies,
} from '../../services/tmdb';
import {
  formatCountdownClock,
  formatElapsedSeconds,
  getLiveElapsedSeconds,
  getLiveRoomStatus,
} from '../../utils/liveRoom';
import { formatGmtDateTime, formatGmtTime } from '../../utils/ukFormat';
import type {
  AdminCatalogItem,
  AdminMediaType,
  LiveRoomConfig,
  LiveRoomSource,
} from '../../types/admin';
import type { TmdbMediaSummary } from '../../types/tmdb';

interface AdminLiveRoomTabProps {
  onBanner: (msg: string) => void;
  onError: (msg: string) => void;
  onOpenLiveRoom: () => void;
}

interface PickedLiveMedia {
  source: LiveRoomSource;
  mediaType: AdminMediaType;
  tmdbId: number;
  customId: string;
  title: string;
  year: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
}

type PickerMode = 'catalog' | 'library';
type SaveAction = 'schedule' | 'liveNow' | 'end';

const CUSTOM_ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toDatetimeLocalValue(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

function fromDatetimeLocalValue(value: string): number {
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function nextHalfHourMs(nowMs: number): number {
  const d = new Date(nowMs);
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() < 30 ? 30 : 60);
  return d.getTime();
}

function defaultStartLocal(): string {
  return toDatetimeLocalValue(nextHalfHourMs(Date.now()));
}

function pickedFromConfig(config: LiveRoomConfig): PickedLiveMedia | null {
  const hasTarget =
    config.source === 'custom' ? config.customId.trim().length > 0 : config.tmdbId >= 1;
  if (!hasTarget || !config.title) return null;
  return {
    source: config.source,
    mediaType: config.mediaType,
    tmdbId: config.tmdbId,
    customId: config.customId,
    title: config.title,
    year: config.year,
    overview: config.overview,
    posterUrl: config.posterUrl,
    backdropUrl: config.backdropUrl,
  };
}

function pickedFromTmdb(item: TmdbMediaSummary): PickedLiveMedia {
  return {
    source: 'catalog',
    mediaType: 'movie',
    tmdbId: item.id,
    customId: '',
    title: getMediaTitle(item),
    year: getMediaYear(item),
    overview: item.overview || '',
    posterUrl: item.poster_path || '',
    backdropUrl: item.backdrop_path || '',
  };
}

function pickedFromLibraryItem(item: AdminCatalogItem): PickedLiveMedia | null {
  const useCustomStream = item.source === 'custom' || (Boolean(item.streamUrl) && !item.tmdbId);
  if (useCustomStream) {
    if (!CUSTOM_ID_PATTERN.test(item.id)) return null;
    return {
      source: 'custom',
      mediaType: item.mediaType,
      tmdbId: 0,
      customId: item.id,
      title: item.title,
      year: item.year,
      overview: item.overview,
      posterUrl: item.posterUrl,
      backdropUrl: item.backdropUrl,
    };
  }
  if (!item.tmdbId || item.tmdbId < 1) return null;
  return {
    source: 'catalog',
    mediaType: item.mediaType,
    tmdbId: item.tmdbId,
    customId: '',
    title: item.title,
    year: item.year,
    overview: item.overview,
    posterUrl: item.posterUrl,
    backdropUrl: item.backdropUrl,
  };
}

export function AdminLiveRoomTab({
  onBanner,
  onError,
  onOpenLiveRoom,
}: AdminLiveRoomTabProps) {
  const { liveRoom, liveRoomLoaded } = useSiteConfig();
  const { customCatalog } = useAdmin();

  const [pickerMode, setPickerMode] = useState<PickerMode>('catalog');
  const [picked, setPicked] = useState<PickedLiveMedia | null>(() => pickedFromConfig(liveRoom));
  const [startLocal, setStartLocal] = useState<string>(() =>
    liveRoom.startsAtMs > 0 ? toDatetimeLocalValue(liveRoom.startsAtMs) : defaultStartLocal()
  );
  const [endLocal, setEndLocal] = useState<string>(() =>
    liveRoom.endsAtMs ? toDatetimeLocalValue(liveRoom.endsAtMs) : ''
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TmdbMediaSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [saving, setSaving] = useState<SaveAction | null>(null);
  const [saveError, setSaveError] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const syncedUpdatedAtRef = useRef(liveRoom.updatedAtMs);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Pull saved config back into the form whenever Firestore reports a newer write
  useEffect(() => {
    if (liveRoom.updatedAtMs === syncedUpdatedAtRef.current) return;
    syncedUpdatedAtRef.current = liveRoom.updatedAtMs;
    setPicked(pickedFromConfig(liveRoom));
    setStartLocal(
      liveRoom.startsAtMs > 0 ? toDatetimeLocalValue(liveRoom.startsAtMs) : defaultStartLocal()
    );
    setEndLocal(liveRoom.endsAtMs ? toDatetimeLocalValue(liveRoom.endsAtMs) : '');
    setSaveError('');
  }, [liveRoom]);

  const status = getLiveRoomStatus(liveRoom, now);

  const statusContent = useMemo(() => {
    if (status === 'off') {
      return {
        pill: <AdminPill tone="neutral">Offline</AdminPill>,
        detail: 'No public screening is scheduled right now.',
      };
    }
    if (status === 'scheduled') {
      const remainingMs = Math.max(0, liveRoom.startsAtMs - now);
      return {
        pill: (
          <AdminPill tone="gold" dot>
            Countdown Active
          </AdminPill>
        ),
        detail: `Starts ${formatGmtDateTime(liveRoom.startsAtMs)} · ${formatCountdownClock(remainingMs)} to showtime`,
      };
    }
    if (status === 'live') {
      const elapsed = formatElapsedSeconds(getLiveElapsedSeconds(liveRoom.startsAtMs, now));
      return {
        pill: (
          <AdminPill tone="danger" dot pulse>
            Live Now
          </AdminPill>
        ),
        detail: `Started ${formatGmtTime(liveRoom.startsAtMs)} · ${elapsed} in${
          liveRoom.endsAtMs && liveRoom.endsAtMs > liveRoom.startsAtMs
            ? ` · ends ${formatGmtTime(liveRoom.endsAtMs)}`
            : ''
        }`,
      };
    }
    return {
      pill: <AdminPill tone="neutral">Ended</AdminPill>,
      detail: liveRoom.endsAtMs
        ? `Screening ended ${formatGmtDateTime(liveRoom.endsAtMs)}.`
        : 'The screening has ended.',
    };
  }, [liveRoom, now, status]);

  const executeSearch = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      const query = searchQuery.trim();
      if (!query) {
        setSearchResults([]);
        setHasSearched(false);
        setSearchError('');
        return;
      }
      setSearching(true);
      setSearchError('');
      setHasSearched(true);
      try {
        const res = await searchMovies(query);
        setSearchResults((res.results || []).filter((r) => r.media_type !== 'person'));
      } catch (error) {
        setSearchError(error instanceof Error ? error.message : 'TMDB search failed.');
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    },
    [searchQuery]
  );

  const persist = useCallback(
    async (
      action: SaveAction,
      input: { enabled: boolean; startsAtMs: number; endsAtMs?: number }
    ): Promise<LiveRoomConfig | null> => {
      setSaving(action);
      setSaveError('');
      try {
        const base: PickedLiveMedia = picked ?? {
          source: liveRoom.source,
          mediaType: liveRoom.mediaType,
          tmdbId: liveRoom.tmdbId,
          customId: liveRoom.customId,
          title: liveRoom.title,
          year: liveRoom.year,
          overview: liveRoom.overview,
          posterUrl: liveRoom.posterUrl,
          backdropUrl: liveRoom.backdropUrl,
        };
        return await saveLiveRoomInFirestore({
          enabled: input.enabled,
          source: base.source,
          mediaType: base.mediaType,
          tmdbId: base.tmdbId,
          customId: base.customId,
          title: base.title,
          year: base.year,
          overview: base.overview,
          posterUrl: base.posterUrl,
          backdropUrl: base.backdropUrl,
          startsAtMs: input.startsAtMs,
          endsAtMs: input.endsAtMs,
        });
      } catch (error) {
        const message =
          error instanceof Error && error.message
            ? error.message
            : 'Unable to update the live movie room.';
        setSaveError(message);
        onError(message);
        return null;
      } finally {
        setSaving(null);
      }
    },
    [liveRoom, onError, picked]
  );

  const handleSaveSchedule = useCallback(async () => {
    if (!picked) {
      const message = 'Choose a movie for the live room first.';
      setSaveError(message);
      onError(message);
      return;
    }
    const startsAtMs = fromDatetimeLocalValue(startLocal);
    const endsAtMs = endLocal ? fromDatetimeLocalValue(endLocal) : undefined;
    if (!(startsAtMs > 0)) {
      const message = 'Set a start date and time for the live room.';
      setSaveError(message);
      onError(message);
      return;
    }
    if (endsAtMs !== undefined && endsAtMs <= startsAtMs) {
      const message = 'End time must be after the start time.';
      setSaveError(message);
      onError(message);
      return;
    }
    const saved = await persist('schedule', { enabled: true, startsAtMs, endsAtMs });
    if (saved) {
      onBanner(`Live Movie Room scheduled: ${saved.title} at ${formatGmtDateTime(saved.startsAtMs)}.`);
    }
  }, [endLocal, onBanner, onError, persist, picked, startLocal]);

  const handleGoLiveNow = useCallback(async () => {
    if (!picked) {
      const message = 'Choose a movie for the live room first.';
      setSaveError(message);
      onError(message);
      return;
    }
    const nowMs = Date.now();
    let endsAtMs = endLocal ? fromDatetimeLocalValue(endLocal) : undefined;
    if (endsAtMs !== undefined && endsAtMs <= nowMs) endsAtMs = undefined;
    const saved = await persist('liveNow', { enabled: true, startsAtMs: nowMs, endsAtMs });
    if (saved) {
      onBanner(`Live now: ${saved.title} is playing in the public Live Movie Room.`);
    }
  }, [endLocal, onBanner, onError, persist, picked]);

  const handleEndLive = useCallback(async () => {
    const saved = await persist('end', {
      enabled: false,
      startsAtMs: liveRoom.startsAtMs,
      endsAtMs: liveRoom.endsAtMs,
    });
    if (saved) {
      onBanner('Live Movie Room turned off. Visitors will see the off-air screen.');
    }
  }, [liveRoom.endsAtMs, liveRoom.startsAtMs, onBanner, persist]);

  const handleResetTimes = useCallback(() => {
    setStartLocal(defaultStartLocal());
    setEndLocal('');
    setSaveError('');
  }, []);

  const isSaving = saving !== null;
  const startGmtPreview = formatGmtDateTime(fromDatetimeLocalValue(startLocal), { fallback: '' });
  const pickedPoster = picked
    ? getTmdbPosterUrl(picked.posterUrl || picked.backdropUrl, 'w342')
    : '';

  const sortedLibrary = useMemo(() => {
    return [...customCatalog].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [customCatalog]);

  return (
    <div className="space-y-5">
      <AdminSectionHeader
        icon={Radio}
        accent="red"
        eyebrow="Public Screening"
        title="Live Movie Room"
        description="Pick a movie and a showtime. Everyone visiting the Live page sees a countdown, then the movie starts automatically in sync."
        actions={
          <button
            type="button"
            onClick={onOpenLiveRoom}
            className="px-4 py-2.5 rounded-xl glass-control hover:!border-[#FFFFFF]/70 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open Live Page</span>
          </button>
        }
      />

      {/* Current status */}
      <div className="glass-surface rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="w-11 h-11 rounded-xl glass-control flex items-center justify-center shrink-0">
            {status === 'live' ? (
              <Radio className="w-5 h-5 text-[#FCA5A5]" aria-hidden="true" />
            ) : status === 'scheduled' ? (
              <CalendarClock className="w-5 h-5 text-[#F6D365]" aria-hidden="true" />
            ) : (
              <Film className="w-5 h-5 text-[#B3B3B3]" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {statusContent.pill}
              {liveRoom.title && (
                <span className="font-display text-base font-bold text-[#FFFFFF] truncate max-w-[60vw]">
                  {liveRoom.title}
                </span>
              )}
            </div>
            <p className="text-xs text-[#B3B3B3] tabular-nums break-words">{statusContent.detail}</p>
          </div>
        </div>
        {liveRoomLoaded ? null : (
          <span className="text-[11px] font-mono text-[#808080] inline-flex items-center gap-1.5">
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            Syncing config…
          </span>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] items-start">
        {/* Movie picker */}
        <div className="glass-surface rounded-3xl p-6 sm:p-7 space-y-5 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
                Step 1
              </p>
              <h3 className="font-display text-lg font-bold text-[#FFFFFF]">Pick the movie</h3>
            </div>
            <AdminSegmented<PickerMode>
              ariaLabel="Live room source"
              value={pickerMode}
              onChange={setPickerMode}
              options={[
                { id: 'catalog', label: 'TMDB Search' },
                { id: 'library', label: 'Custom Library' },
              ]}
            />
          </div>

          {pickerMode === 'catalog' ? (
            <div className="space-y-4">
              <form onSubmit={(e) => void executeSearch(e)} className="flex flex-col sm:flex-row gap-2.5">
                <AdminSearchField
                  value={searchQuery}
                  onChange={setSearchQuery}
                  placeholder="Search TMDB for a movie…"
                  ariaLabel="Search TMDB for a movie"
                  className="flex-1 min-w-0"
                />
                <button
                  type="submit"
                  disabled={searching}
                  className="px-4 py-2.5 rounded-xl glass-cobalt text-xs font-bold text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {searching ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Search className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Search</span>
                </button>
              </form>

              {searchError && (
                <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
                  {searchError}
                </p>
              )}

              {searching ? (
                <AdminSkeleton rows={3} />
              ) : searchResults.length > 0 ? (
                <ul className="space-y-2 max-h-[420px] overflow-y-auto overflow-x-hidden pr-1">
                  {searchResults.map((item) => {
                    const poster = getTmdbPosterUrl(item.poster_path, 'w185');
                    const selected =
                      picked?.source === 'catalog' && picked.tmdbId === item.id;
                    return (
                      <li
                        key={item.id}
                        className={`flex items-center gap-3 p-2.5 rounded-xl border transition-colors ${
                          selected
                            ? 'border-[#F6D365]/55 bg-[#F6D365]/[0.07]'
                            : 'glass-control border-transparent'
                        }`}
                      >
                        {poster ? (
                          <img
                            src={poster}
                            alt=""
                            className="w-11 h-16 object-cover rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-black/40"
                          />
                        ) : (
                          <span className="w-11 h-16 rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-[#FFFFFF]/[0.05] flex items-center justify-center">
                            <Film className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                            {getMediaTitle(item)}
                          </p>
                          <p className="text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                            {getMediaYear(item) || '—'}
                          </p>
                          <p className="text-[11px] text-[#B3B3B3] truncate">
                            {item.overview || 'No overview available.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPicked(pickedFromTmdb(item))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            selected
                              ? 'glass-gold text-[#141414]'
                              : 'glass-control hover:!border-[#FFFFFF]/60 text-[#FFFFFF]'
                          }`}
                        >
                          {selected ? (
                            <>
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Selected</span>
                            </>
                          ) : (
                            <span>Select</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : hasSearched ? (
                <AdminEmptyState
                  icon={Film}
                  title="No movies found"
                  description="Try a different title or use the Custom Library tab for titles you published yourself."
                />
              ) : (
                <p className="text-xs text-[#B3B3B3] leading-relaxed">
                  Search TMDB for the movie you want to screen. Only movies play in the live room —
                  the audience always joins on the official stream in sync.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {sortedLibrary.length === 0 ? (
                <AdminEmptyState
                  icon={Film}
                  title="No library titles yet"
                  description="Publish a custom stream from Movies & TV, then pick it here for the live room."
                />
              ) : (
                <ul className="space-y-2 max-h-[460px] overflow-y-auto overflow-x-hidden pr-1">
                  {sortedLibrary.map((item) => {
                    const candidate = pickedFromLibraryItem(item);
                    const poster = getTmdbPosterUrl(item.posterUrl || item.backdropUrl, 'w185');
                    const selected = candidate
                      ? picked?.source === candidate.source &&
                        (candidate.source === 'custom'
                          ? picked.customId === candidate.customId
                          : picked.tmdbId === candidate.tmdbId)
                      : false;
                    return (
                      <li
                        key={item.id}
                        className={`flex items-center gap-3 p-2.5 rounded-xl border transition-colors ${
                          selected
                            ? 'border-[#F6D365]/55 bg-[#F6D365]/[0.07]'
                            : 'glass-control border-transparent'
                        }`}
                      >
                        {poster ? (
                          <img
                            src={poster}
                            alt=""
                            className="w-11 h-16 object-cover rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-black/40"
                          />
                        ) : (
                          <span className="w-11 h-16 rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-[#FFFFFF]/[0.05] flex items-center justify-center">
                            {item.mediaType === 'tv' ? (
                              <Tv className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                            ) : (
                              <Film className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                            )}
                          </span>
                        )}
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                            {item.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                            <span>{item.mediaType === 'tv' ? 'TV Show' : 'Movie'}</span>
                            {item.year && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.year}</span>
                              </>
                            )}
                            {candidate?.source === 'custom' && (
                              <AdminPill tone="gold">Custom Stream</AdminPill>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!candidate}
                          onClick={() => candidate && setPicked(candidate)}
                          title={candidate ? undefined : 'This item cannot be played in the live room'}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                            selected
                              ? 'glass-gold text-[#141414]'
                              : 'glass-control hover:!border-[#FFFFFF]/60 text-[#FFFFFF]'
                          }`}
                        >
                          {selected ? (
                            <>
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Selected</span>
                            </>
                          ) : (
                            <span>Select</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Schedule & actions */}
        <div className="glass-surface rounded-3xl p-6 sm:p-7 space-y-5 min-w-0">
          <div className="space-y-1">
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
              Step 2
            </p>
            <h3 className="font-display text-lg font-bold text-[#FFFFFF]">Set the showtime</h3>
          </div>

          <div
            className={`rounded-2xl border p-4 flex items-center gap-4 ${
              picked ? 'border-[#F6D365]/35 bg-[#F6D365]/[0.05]' : 'border-[#FFFFFF]/10 bg-[#FFFFFF]/[0.03]'
            }`}
          >
            {picked ? (
              <>
                {pickedPoster ? (
                  <img
                    src={pickedPoster}
                    alt={picked.title}
                    className="w-16 h-24 object-cover rounded-xl border border-[#FFFFFF]/15 shrink-0 shadow-lg"
                  />
                ) : (
                  <span className="w-16 h-24 rounded-xl border border-[#FFFFFF]/15 shrink-0 bg-black/40 flex items-center justify-center">
                    <Film className="w-5 h-5 text-[#808080]" aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <AdminPill tone={picked.source === 'custom' ? 'gold' : 'info'}>
                      {picked.source === 'custom' ? 'Custom Stream' : 'TMDB Movie'}
                    </AdminPill>
                  </div>
                  <p className="font-display text-lg font-bold text-[#FFFFFF] leading-tight truncate">
                    {picked.title}
                  </p>
                  <p className="text-xs font-mono text-[#B3B3B3] tabular-nums">
                    {picked.mediaType === 'tv' ? 'TV Show · Episode 1' : 'Movie'}
                    {picked.year ? ` · ${picked.year}` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPicked(null)}
                    className="text-[11px] font-semibold text-[#FCA5A5] hover:text-[#FFFFFF] cursor-pointer pt-0.5"
                  >
                    Unselect movie
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="w-16 h-24 rounded-xl border border-dashed border-[#FFFFFF]/20 shrink-0 flex items-center justify-center">
                  <Play className="w-5 h-5 text-[#808080]" aria-hidden="true" />
                </span>
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-semibold text-[#FFFFFF]">No movie selected yet</p>
                  <p className="text-xs text-[#B3B3B3] leading-relaxed">
                    Pick a title from TMDB search or your custom library to schedule the public
                    screening.
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="space-y-4">
            <label className="block space-y-2">
              <span className="text-xs font-semibold text-[#D2D2D2] flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                <span>Start Date &amp; Time</span>
              </span>
              <input
                type="datetime-local"
                step={1}
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] bg-[#181818] tabular-nums"
              />
              <span className="text-[11px] text-[#B3B3B3] block">
                The public countdown runs until this moment, then the movie starts in sync for
                everyone.
                {startGmtPreview && (
                  <>
                    {' '}
                    Shown on the live page as{' '}
                    <span className="text-[#FFFFFF] font-semibold">{startGmtPreview}</span>
                  </>
                )}
              </span>
            </label>

            <label className="block space-y-2">
              <span className="text-xs font-semibold text-[#D2D2D2] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                <span>End Time (optional)</span>
              </span>
              <input
                type="datetime-local"
                step={1}
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
                className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] bg-[#181818] tabular-nums"
              />
              <span className="text-[11px] text-[#B3B3B3] block">
                Leave blank to let the screening run until it finishes. When set, the live room
                closes automatically at this time.
              </span>
            </label>

            <p className="text-[11px] text-[#808080] leading-relaxed">
              Times use your device timezone. The live page displays every showtime in GMT
              (Greenwich Mean Time), including seconds.{' '}
              <button
                type="button"
                onClick={handleResetTimes}
                className="inline-flex items-center gap-1 text-[#D2D2D2] hover:text-[#FFFFFF] font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset to next half hour
              </button>
            </p>
          </div>

          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/12 border border-[#E61E2A]/40 px-3.5 py-2.5 text-xs text-[#FCA5A5] font-medium"
            >
              <span>{saveError}</span>
            </div>
          )}

          {status === 'scheduled' && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl bg-[#F6D365]/10 border border-[#F6D365]/30 px-3.5 py-2.5 text-xs text-[#F6D365] font-medium tabular-nums"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                Countdown live on the public page · {formatCountdownClock(Math.max(0, liveRoom.startsAtMs - now))} to go
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleSaveSchedule()}
              disabled={isSaving}
              className="px-4 py-3 rounded-xl glass-gold text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap shadow-lg shadow-[#FFFFFF]/10"
            >
              {saving === 'schedule' ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Save &amp; Schedule</span>
            </button>

            <button
              type="button"
              onClick={() => void handleGoLiveNow()}
              disabled={isSaving || !picked}
              className="px-4 py-3 rounded-xl glass-cobalt text-sm font-bold text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {saving === 'liveNow' ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              )}
              <span>Go Live Now</span>
            </button>

            <button
              type="button"
              onClick={() => void handleEndLive()}
              disabled={isSaving || !liveRoom.enabled}
              className="px-4 py-3 rounded-xl glass-control hover:!border-[#E61E2A]/70 text-sm font-semibold text-[#FCA5A5] hover:text-[#FFFFFF] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap sm:col-span-2"
            >
              {saving === 'end' ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Power className="w-4 h-4" aria-hidden="true" />
              )}
              <span>End Live Room</span>
            </button>
          </div>

          <p className="text-[11px] text-[#808080] leading-relaxed">
            Going live sets the start time to right now, so every viewer jumps straight into the
            screening at the live moment. Late joiners are automatically taken to the current point
            of the film.
          </p>
        </div>
      </div>
    </div>
  );
}
