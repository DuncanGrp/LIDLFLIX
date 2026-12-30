import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Film,
  ListVideo,
  Loader2,
  Pencil,
  Play,
  Plus,
  Power,
  Radio,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  Tv,
  X,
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
import {
  deleteLiveChannelFromFirestore,
  saveLiveChannelInFirestore,
  saveLiveRoomInFirestore,
} from '../../services/firebaseAdmin';
import {
  getMediaTitle,
  getMediaYear,
  getMovieDetails,
  getTmdbPosterUrl,
  getTvDetails,
  getTvSeasonDetails,
  searchMovies,
  searchTvShows,
} from '../../services/tmdb';
import {
  DEFAULT_LIVE_CHANNELS,
  DEFAULT_MOVIE_DURATION_MINUTES,
  DEFAULT_TV_DURATION_MINUTES,
  MAX_LIVE_CHANNEL_ITEMS,
  formatRuntimeMinutes,
  getLiveChannelItemDurationMinutes,
  getLiveChannelStatus,
  getLiveChannelTotalDurationMinutes,
  sortLiveChannels,
} from '../../utils/liveChannels';
import { formatCountdownClock, formatElapsedSeconds, getLiveElapsedSeconds } from '../../utils/liveRoom';
import { formatGmtDateTime, formatGmtTime } from '../../utils/ukFormat';
import type {
  AdminCatalogItem,
  LiveChannel,
  LiveChannelItem,
  LiveChannelKind,
  LiveRoomConfig,
} from '../../types/admin';
import type { TmdbMediaSummary, TmdbSeasonSummary } from '../../types/tmdb';

interface AdminLiveRoomTabProps {
  onBanner: (msg: string) => void;
  onError: (msg: string) => void;
  onOpenLiveRoom: () => void;
}

interface ChannelDraft {
  id: string;
  isNew: boolean;
  name: string;
  tagline: string;
  kind: LiveChannelKind;
  enabled: boolean;
  startsAtLocal: string;
  endLocal: string;
  sortOrder: number;
  items: LiveChannelItem[];
}

type PickerMode = 'catalog' | 'library';
type SaveAction = 'save' | 'liveNow' | 'delete';

interface SeasonPickerState {
  showId: number;
  loading: boolean;
  error: string;
  seasons: TmdbSeasonSummary[];
  episodeRunTime: number;
  addingSeason: number | null;
}

/** Orders TMDB seasons for the picker, hiding empty seasons and specials when possible. */
function pickAddableSeasons(seasons: TmdbSeasonSummary[]): TmdbSeasonSummary[] {
  const sorted = [...(seasons || [])].sort((a, b) => a.season_number - b.season_number);
  const main = sorted.filter((s) => s.season_number >= 1 && s.episode_count > 0);
  if (main.length > 0) return main;
  const nonSpecial = sorted.filter((s) => s.season_number >= 1);
  return nonSpecial.length > 0 ? nonSpecial : sorted;
}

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

function makeChannelId(): string {
  return `channel_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function makeItemId(): string {
  return `item_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function describeLiveChannelError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : '';
  let detail = raw;
  if (raw.startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string };
      if (parsed.error) detail = parsed.error;
    } catch {
      // Keep raw message
    }
  }
  if (/permission|PERMISSION_DENIED|insufficient/i.test(`${detail} ${raw}`)) {
    return 'Firestore blocked this live channel action. Publish the updated Firestore rules (the new liveChannels block) in the Firebase console, then try again.';
  }
  return detail || fallback;
}

function itemFromTmdbSummary(
  item: TmdbMediaSummary,
  mediaType: 'movie' | 'tv'
): LiveChannelItem {
  return {
    id: makeItemId(),
    source: 'catalog',
    mediaType,
    tmdbId: item.id,
    customId: '',
    title: getMediaTitle(item),
    year: getMediaYear(item),
    overview: item.overview || '',
    posterUrl: item.poster_path || '',
    backdropUrl: item.backdrop_path || '',
    seasonNumber: 1,
    episodeNumber: 1,
    durationMinutes:
      mediaType === 'tv' ? DEFAULT_TV_DURATION_MINUTES : DEFAULT_MOVIE_DURATION_MINUTES,
  };
}

function itemFromLibraryItem(item: AdminCatalogItem): LiveChannelItem | null {
  const useCustomStream = item.source === 'custom' || (Boolean(item.streamUrl) && !item.tmdbId);
  const base = {
    id: makeItemId(),
    title: item.title,
    year: item.year,
    overview: item.overview,
    posterUrl: item.posterUrl,
    backdropUrl: item.backdropUrl,
    seasonNumber: 1,
    episodeNumber: 1,
    durationMinutes:
      item.mediaType === 'tv' ? DEFAULT_TV_DURATION_MINUTES : DEFAULT_MOVIE_DURATION_MINUTES,
  };
  if (useCustomStream) {
    if (!CUSTOM_ID_PATTERN.test(item.id)) return null;
    return {
      ...base,
      source: 'custom',
      mediaType: item.mediaType,
      tmdbId: 0,
      customId: item.id,
    };
  }
  if (!item.tmdbId || item.tmdbId < 1) return null;
  return {
    ...base,
    source: 'catalog',
    mediaType: item.mediaType,
    tmdbId: item.tmdbId,
    customId: '',
  };
}

async function disableLegacyLiveRoom(liveRoom: LiveRoomConfig): Promise<void> {
  try {
    await saveLiveRoomInFirestore({
      enabled: false,
      source: liveRoom.source,
      mediaType: liveRoom.mediaType,
      tmdbId: liveRoom.tmdbId,
      customId: liveRoom.customId,
      title: liveRoom.title,
      year: liveRoom.year,
      overview: liveRoom.overview,
      posterUrl: liveRoom.posterUrl,
      backdropUrl: liveRoom.backdropUrl,
      startsAtMs: liveRoom.startsAtMs,
      endsAtMs: liveRoom.endsAtMs,
    });
  } catch {
    // Best-effort legacy cleanup; the new channel still works
  }
}

export function AdminLiveRoomTab({
  onBanner,
  onError,
  onOpenLiveRoom,
}: AdminLiveRoomTabProps) {
  const { customLiveChannels, liveChannelsLoaded, liveRoom } = useSiteConfig();
  const { customCatalog } = useAdmin();

  const [draft, setDraft] = useState<ChannelDraft | null>(null);
  const [pickerMode, setPickerMode] = useState<PickerMode>('catalog');
  const [catalogMediaType, setCatalogMediaType] = useState<'movie' | 'tv'>('movie');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TmdbMediaSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [seasonPicker, setSeasonPicker] = useState<SeasonPickerState | null>(null);
  const [saving, setSaving] = useState<SaveAction | null>(null);
  const [saveError, setSaveError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const sortedChannels = useMemo(
    () => sortLiveChannels(customLiveChannels),
    [customLiveChannels]
  );

  const sortedLibrary = useMemo(() => {
    return [...customCatalog].sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [customCatalog]);

  const pickerAlreadyAddedCount = useMemo(() => {
    const map = new Map<string, number>();
    if (!draft) return map;
    for (const item of draft.items) {
      const key =
        item.source === 'custom' ? `custom:${item.customId}` : `catalog:${item.mediaType}:${item.tmdbId}`;
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [draft]);

  const openNewChannel = useCallback(() => {
    const maxSort = customLiveChannels.reduce((max, c) => Math.max(max, c.sortOrder), 0);
    setDraft({
      id: makeChannelId(),
      isNew: true,
      name: '',
      tagline: '',
      kind: 'alwaysOn',
      enabled: true,
      startsAtLocal: defaultStartLocal(),
      endLocal: '',
      sortOrder: maxSort + 10,
      items: [],
    });
    setSaveError('');
    setSearchError('');
    setSeasonPicker(null);
  }, [customLiveChannels]);

  const openEditChannel = useCallback((channel: LiveChannel) => {
    setDraft({
      id: channel.id,
      isNew: false,
      name: channel.name,
      tagline: channel.tagline,
      kind: channel.kind,
      enabled: channel.enabled,
      startsAtLocal:
        channel.startsAtMs > 0 ? toDatetimeLocalValue(channel.startsAtMs) : defaultStartLocal(),
      endLocal: channel.endsAtMs ? toDatetimeLocalValue(channel.endsAtMs) : '',
      sortOrder: channel.sortOrder,
      items: channel.items.map((item) => ({ ...item })),
    });
    setSaveError('');
    setSearchError('');
    setSeasonPicker(null);
  }, []);

  const patchDraft = useCallback((patch: Partial<ChannelDraft>) => {
    setDraft((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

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
      setSeasonPicker(null);
      try {
        const res =
          catalogMediaType === 'tv' ? await searchTvShows(query) : await searchMovies(query);
        setSearchResults((res.results || []).filter((r) => r.media_type !== 'person'));
      } catch (error) {
        setSearchError(error instanceof Error ? error.message : 'TMDB search failed.');
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    },
    [catalogMediaType, searchQuery]
  );

  const appendItem = useCallback(
    (item: LiveChannelItem) => {
      let added = false;
      setDraft((prev) => {
        if (!prev) return prev;
        if (prev.items.length >= MAX_LIVE_CHANNEL_ITEMS) return prev;
        added = true;
        return { ...prev, items: [...prev.items, item] };
      });
      if (added) {
        onBanner(`Added "${item.title}" to the channel playlist.`);
      } else {
        onError(`A channel playlist can hold up to ${MAX_LIVE_CHANNEL_ITEMS} titles.`);
      }
    },
    [onBanner, onError]
  );

  const handleAddCatalogItem = useCallback(
    (item: TmdbMediaSummary) => {
      const mediaType = catalogMediaType;
      const nextItem = itemFromTmdbSummary(item, mediaType);
      appendItem(nextItem);
      const defaultDuration =
        mediaType === 'tv' ? DEFAULT_TV_DURATION_MINUTES : DEFAULT_MOVIE_DURATION_MINUTES;
      // Enrich the nominal runtime from TMDB so back-to-back playback stays accurate
      void (async () => {
        try {
          const minutes =
            mediaType === 'movie'
              ? (await getMovieDetails(item.id)).runtime
              : (await getTvDetails(item.id)).episode_run_time?.[0] ?? null;
          if (minutes && Number.isFinite(minutes) && minutes > 0 && minutes <= 600) {
            const rounded = Math.round(minutes);
            setDraft((prev) =>
              prev
                ? {
                    ...prev,
                    items: prev.items.map((it) =>
                      it.id === nextItem.id && it.durationMinutes === defaultDuration
                        ? { ...it, durationMinutes: rounded }
                        : it
                    ),
                  }
                : prev
            );
          }
        } catch {
          // Keep the default runtime if TMDB details are unavailable
        }
      })();
    },
    [appendItem, catalogMediaType]
  );

  const toggleSeasonPicker = useCallback(
    async (item: TmdbMediaSummary) => {
      if (seasonPicker?.showId === item.id) {
        setSeasonPicker(null);
        return;
      }
      setSeasonPicker({
        showId: item.id,
        loading: true,
        error: '',
        seasons: [],
        episodeRunTime: 0,
        addingSeason: null,
      });
      try {
        const details = await getTvDetails(item.id);
        setSeasonPicker((prev) =>
          prev && prev.showId === item.id
            ? {
                ...prev,
                loading: false,
                seasons: pickAddableSeasons(details.seasons || []),
                episodeRunTime:
                  details.episode_run_time && details.episode_run_time[0] > 0
                    ? Math.round(details.episode_run_time[0])
                    : 0,
              }
            : prev
        );
      } catch (error) {
        setSeasonPicker((prev) =>
          prev && prev.showId === item.id
            ? {
                ...prev,
                loading: false,
                error:
                  error instanceof Error
                    ? error.message
                    : 'Could not load seasons from TMDB right now.',
              }
            : prev
        );
      }
    },
    [seasonPicker]
  );

  const handleAddSeason = useCallback(
    async (item: TmdbMediaSummary, season: TmdbSeasonSummary) => {
      if (!draft) return;
      if (draft.items.length >= MAX_LIVE_CHANNEL_ITEMS) {
        onError(
          `A channel playlist can hold up to ${MAX_LIVE_CHANNEL_ITEMS} titles. Remove a title to add more.`
        );
        return;
      }
      const showTitle = getMediaTitle(item);
      const showYear = getMediaYear(item);
      setSeasonPicker((prev) =>
        prev && prev.showId === item.id ? { ...prev, addingSeason: season.season_number } : prev
      );
      try {
        const details = await getTvSeasonDetails(item.id, season.season_number);
        const episodes = (details.episodes || [])
          .filter((ep) => Number.isFinite(ep.episode_number) && ep.episode_number >= 1)
          .sort((a, b) => a.episode_number - b.episode_number);
        if (episodes.length === 0) {
          onError(
            `TMDB has no episodes listed for Season ${season.season_number} of "${showTitle}".`
          );
          return;
        }
        const fallbackRuntime =
          seasonPicker && seasonPicker.showId === item.id ? seasonPicker.episodeRunTime : 0;
        const seasonItems: LiveChannelItem[] = episodes.map((ep) => {
          const epName = (ep.name || '').trim();
          const title = (
            epName
              ? `${showTitle} · ${epName}`
              : `${showTitle} · S${season.season_number}E${ep.episode_number}`
          ).slice(0, 140);
          const rawRuntime =
            typeof ep.runtime === 'number' && ep.runtime > 0 ? ep.runtime : fallbackRuntime;
          const durationMinutes =
            rawRuntime > 0
              ? Math.max(1, Math.min(1440, Math.round(rawRuntime)))
              : DEFAULT_TV_DURATION_MINUTES;
          return {
            id: `${makeItemId()}e${ep.episode_number}`,
            source: 'catalog',
            mediaType: 'tv',
            tmdbId: item.id,
            customId: '',
            title,
            year: ep.air_date && ep.air_date.length >= 4 ? ep.air_date.slice(0, 4) : showYear,
            overview: (ep.overview || item.overview || '').slice(0, 800),
            posterUrl: item.poster_path || '',
            backdropUrl: ep.still_path || item.backdrop_path || '',
            seasonNumber: season.season_number,
            episodeNumber: ep.episode_number,
            durationMinutes,
          };
        });
        // Skip episodes that are already queued for this show and season
        const existingEpisodes = new Set(
          draft.items
            .filter(
              (it) =>
                it.source === 'catalog' &&
                it.mediaType === 'tv' &&
                it.tmdbId === item.id &&
                it.seasonNumber === season.season_number
            )
            .map((it) => it.episodeNumber)
        );
        const freshItems = seasonItems.filter((it) => !existingEpisodes.has(it.episodeNumber));
        if (freshItems.length === 0) {
          onError(`Season ${season.season_number} of "${showTitle}" is already in the playlist.`);
          return;
        }
        const capacity = Math.max(0, MAX_LIVE_CHANNEL_ITEMS - draft.items.length);
        const toAdd = freshItems.slice(0, capacity);
        setDraft((prev) => (prev ? { ...prev, items: [...prev.items, ...toAdd] } : prev));
        onBanner(
          `Added ${toAdd.length} episode${toAdd.length === 1 ? '' : 's'} from Season ${season.season_number} of "${showTitle}" to the playlist.`
        );
        const skipped = freshItems.length - toAdd.length;
        if (skipped > 0) {
          onError(
            `The playlist holds up to ${MAX_LIVE_CHANNEL_ITEMS} titles — ${skipped} episode${skipped === 1 ? ' was' : 's were'} not added. Remove a title and click the season again to add the rest.`
          );
        }
      } catch (error) {
        onError(
          error instanceof Error
            ? error.message
            : `Could not load Season ${season.season_number} episodes from TMDB.`
        );
      } finally {
        setSeasonPicker((prev) =>
          prev && prev.showId === item.id ? { ...prev, addingSeason: null } : prev
        );
      }
    },
    [draft, onBanner, onError, seasonPicker]
  );

  const handleAddLibraryItem = useCallback(
    (item: AdminCatalogItem) => {
      const candidate = itemFromLibraryItem(item);
      if (!candidate) {
        onError('This library item cannot be played in a live channel.');
        return;
      }
      appendItem(candidate);
    },
    [appendItem, onError]
  );

  const updateDraftItem = useCallback((itemId: string, patch: Partial<LiveChannelItem>) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
          }
        : prev
    );
  }, []);

  const removeDraftItem = useCallback((itemId: string) => {
    setDraft((prev) =>
      prev ? { ...prev, items: prev.items.filter((item) => item.id !== itemId) } : prev
    );
  }, []);

  const moveDraftItem = useCallback((itemId: string, direction: -1 | 1) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const index = prev.items.findIndex((item) => item.id === itemId);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= prev.items.length) return prev;
      const next = [...prev.items];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, items: next };
    });
  }, []);

  const saveDraft = useCallback(
    async (action: 'save' | 'liveNow') => {
      if (!draft) return;
      const name = draft.name.trim();
      if (!name) {
        const message = 'Give the live channel a name first.';
        setSaveError(message);
        onError(message);
        return;
      }
      const willEnable = action === 'liveNow' || draft.enabled;
      if (willEnable && draft.items.length === 0) {
        const message = 'Add at least one movie or show to the channel playlist first.';
        setSaveError(message);
        onError(message);
        return;
      }
      const startsAtMs =
        draft.kind === 'scheduled'
          ? action === 'liveNow'
            ? Date.now()
            : fromDatetimeLocalValue(draft.startsAtLocal)
          : 0;
      let endsAtMs =
        draft.kind === 'scheduled' && draft.endLocal
          ? fromDatetimeLocalValue(draft.endLocal)
          : undefined;
      if (draft.kind === 'scheduled') {
        if (action === 'save' && !(startsAtMs > 0)) {
          const message = 'Set a start date and time for the scheduled channel.';
          setSaveError(message);
          onError(message);
          return;
        }
        if (endsAtMs !== undefined && endsAtMs <= startsAtMs) {
          if (action === 'liveNow' && endsAtMs <= Date.now()) {
            endsAtMs = undefined;
          } else {
            const message = 'End time must be after the start time.';
            setSaveError(message);
            onError(message);
            return;
          }
        }
      }

      setSaving(action);
      setSaveError('');
      try {
        const saved = await saveLiveChannelInFirestore({
          id: draft.id,
          name,
          tagline: draft.tagline,
          kind: draft.kind,
          enabled: action === 'liveNow' ? true : draft.enabled,
          items: draft.items,
          startsAtMs,
          endsAtMs,
          sortOrder: draft.sortOrder,
        });
        if (saved.kind === 'scheduled' && liveRoom.enabled) {
          void disableLegacyLiveRoom(liveRoom);
        }
        setDraft(null);
        setSeasonPicker(null);
        onBanner(
          action === 'liveNow'
            ? `Live now: ${saved.name} is on air.`
            : saved.enabled
              ? `Channel saved and on air: ${saved.name}.`
              : `Channel saved (off air): ${saved.name}.`
        );
      } catch (error) {
        const message = describeLiveChannelError(
          error,
          'Unable to save the live channel right now.'
        );
        setSaveError(message);
        onError(message);
      } finally {
        setSaving(null);
      }
    },
    [draft, liveRoom, onBanner, onError]
  );

  const handleDeleteChannel = useCallback(
    async (channelId: string) => {
      setSaving('delete');
      setSaveError('');
      try {
        await deleteLiveChannelFromFirestore(channelId);
        setConfirmDeleteId(null);
        setDraft((prev) => (prev && prev.id === channelId ? null : prev));
        onBanner('Live channel deleted.');
      } catch (error) {
        const message = describeLiveChannelError(error, 'Unable to delete the live channel.');
        setSaveError(message);
        onError(message);
      } finally {
        setSaving(null);
      }
    },
    [onBanner, onError]
  );

  const isSaving = saving !== null;
  const draftTotalMinutes = draft
    ? draft.items.reduce((sum, item) => sum + getLiveChannelItemDurationMinutes(item), 0)
    : 0;
  const startGmtPreview = formatGmtDateTime(fromDatetimeLocalValue(draft?.startsAtLocal || ''), {
    fallback: '',
  });

  const describeChannelStatus = useCallback(
    (channel: LiveChannel): { pill: React.ReactNode; detail: string } => {
      const status = getLiveChannelStatus(channel, now);
      if (channel.kind === 'alwaysOn') {
        if (!channel.enabled) {
          return {
            pill: <AdminPill tone="neutral">Off Air</AdminPill>,
            detail: 'Channel is switched off. Viewers cannot see it.',
          };
        }
        return {
          pill: (
            <AdminPill tone="danger" dot pulse>
              24/7 Live
            </AdminPill>
          ),
          detail: `Always on air · ${channel.items.length} title${channel.items.length === 1 ? '' : 's'} · ${formatRuntimeMinutes(getLiveChannelTotalDurationMinutes(channel))} loop`,
        };
      }
      if (status === 'scheduled') {
        return {
          pill: (
            <AdminPill tone="gold" dot>
              Countdown
            </AdminPill>
          ),
          detail: `Starts ${formatGmtDateTime(channel.startsAtMs)} · ${formatCountdownClock(Math.max(0, channel.startsAtMs - now))} to go`,
        };
      }
      if (status === 'live') {
        const elapsed = formatElapsedSeconds(getLiveElapsedSeconds(channel.startsAtMs, now));
        return {
          pill: (
            <AdminPill tone="danger" dot pulse>
              Live Now
            </AdminPill>
          ),
          detail: `Started ${formatGmtTime(channel.startsAtMs)} · ${elapsed} in${
            channel.endsAtMs && channel.endsAtMs > channel.startsAtMs
              ? ` · ends ${formatGmtTime(channel.endsAtMs)}`
              : ''
          }`,
        };
      }
      if (status === 'ended') {
        return {
          pill: <AdminPill tone="neutral">Ended</AdminPill>,
          detail: channel.endsAtMs
            ? `Screening ended ${formatGmtDateTime(channel.endsAtMs)}.`
            : 'The playlist has finished.',
        };
      }
      return {
        pill: <AdminPill tone="neutral">Offline</AdminPill>,
        detail: 'Channel is switched off or has no titles.',
      };
    },
    [now]
  );

  return (
    <div className="space-y-5">
      <AdminSectionHeader
        icon={Radio}
        accent="red"
        eyebrow="Live Channels"
        title="Live Channels &amp; 24/7 Rooms"
        description="Schedule movie nights where films and shows play back-to-back, or create your own 24/7 channels (for example police shows). Built-in 24/7 police channels are already live on the Live page."
        actions={
          <>
            <button
              type="button"
              onClick={openNewChannel}
              className="px-4 py-2.5 rounded-xl glass-gold text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>New Channel</span>
            </button>
            <button
              type="button"
              onClick={onOpenLiveRoom}
              className="px-4 py-2.5 rounded-xl glass-control hover:!border-[#FFFFFF]/70 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Live Page</span>
            </button>
          </>
        }
      />

      {liveRoom.enabled && (
        <div className="glass-surface rounded-2xl p-4 flex items-start gap-3 border border-[#F6D365]/30">
          <CalendarClock className="w-4 h-4 text-[#F6D365] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-xs text-[#D2D2D2] leading-relaxed">
            Your legacy <span className="font-semibold text-[#FFFFFF]">Movie Room</span> screening is
            still live and shows on the Live page as the &ldquo;Movie Room&rdquo; channel. Saving any
            scheduled channel here switches the legacy screening off automatically.
          </p>
        </div>
      )}

      {/* ---------- Channel editor ---------- */}
      {draft && (
        <div className="glass-surface rounded-3xl p-5 sm:p-7 space-y-6 border border-[#FFFFFF]/15">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#F6D365]">
                {draft.isNew ? 'New Channel' : 'Edit Channel'}
              </p>
              <h3 className="font-display text-xl font-bold text-[#FFFFFF]">
                {draft.name.trim() || 'Untitled Live Channel'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setSaveError('');
                setSeasonPicker(null);
              }}
              className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#FFFFFF]/60 text-xs font-semibold text-[#D2D2D2] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Close</span>
            </button>
          </div>

          {/* Basics */}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-2">
              <span className="text-xs font-semibold text-[#D2D2D2]">Channel name</span>
              <input
                type="text"
                value={draft.name}
                maxLength={80}
                onChange={(e) => patchDraft({ name: e.target.value })}
                placeholder="e.g. 24/7 Police Shows"
                className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
              />
            </label>
            <label className="block space-y-2">
              <span className="text-xs font-semibold text-[#D2D2D2]">Tagline (optional)</span>
              <input
                type="text"
                value={draft.tagline}
                maxLength={160}
                onChange={(e) => patchDraft({ tagline: e.target.value })}
                placeholder="e.g. Non-stop cops, chases and traffic stops"
                className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] placeholder:text-[#808080]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#D2D2D2]">Channel type</p>
              <AdminSegmented<LiveChannelKind>
                ariaLabel="Live channel type"
                value={draft.kind}
                onChange={(kind) => patchDraft({ kind })}
                options={[
                  { id: 'alwaysOn', label: '24/7 Always On' },
                  { id: 'scheduled', label: 'Scheduled Movie Night' },
                ]}
              />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#D2D2D2]">Visibility</p>
              <button
                type="button"
                role="switch"
                aria-checked={draft.enabled}
                onClick={() => patchDraft({ enabled: !draft.enabled })}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer border transition-colors ${
                  draft.enabled
                    ? 'glass-gold border-[#F6D365]/50 text-[#141414]'
                    : 'glass-control border-transparent text-[#B3B3B3] hover:text-[#FFFFFF]'
                }`}
              >
                <Power className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{draft.enabled ? 'On Air' : 'Off Air'}</span>
              </button>
            </div>
          </div>

          <p className="text-[11px] text-[#808080] leading-relaxed">
            {draft.kind === 'alwaysOn'
              ? '24/7 channels loop their playlist forever and are always live. Everyone watching sees the same title at the same moment.'
              : 'Scheduled channels show a countdown, then play every title in the playlist back-to-back in sync for everyone.'}
          </p>

          {/* Schedule controls */}
          {draft.kind === 'scheduled' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-2">
                <span className="text-xs font-semibold text-[#D2D2D2] flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-[#FFFFFF]" aria-hidden="true" />
                  <span>Start Date &amp; Time</span>
                </span>
                <input
                  type="datetime-local"
                  step={1}
                  value={draft.startsAtLocal}
                  onChange={(e) => patchDraft({ startsAtLocal: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] bg-[#181818] tabular-nums"
                />
                <span className="text-[11px] text-[#B3B3B3] block">
                  The countdown runs until this moment, then the playlist starts in sync.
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
                  value={draft.endLocal}
                  onChange={(e) => patchDraft({ endLocal: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl glass-control focus:border-[#E61E2A] focus:outline-none text-sm text-[#FFFFFF] bg-[#181818] tabular-nums"
                />
                <span className="text-[11px] text-[#B3B3B3] flex flex-wrap items-center gap-x-2 gap-y-1">
                  Leave blank to close after the playlist finishes.
                  <button
                    type="button"
                    onClick={() =>
                      patchDraft({ startsAtLocal: defaultStartLocal(), endLocal: '' })
                    }
                    className="inline-flex items-center gap-1 text-[#D2D2D2] hover:text-[#FFFFFF] font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset to next half hour
                  </button>
                </span>
              </label>
            </div>
          )}

          {/* Playlist */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#FFFFFF] flex items-center gap-2">
                  <ListVideo className="w-4 h-4 text-[#F6D365]" aria-hidden="true" />
                  <span>Playlist</span>
                </p>
                <p className="text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                  {draft.items.length} title{draft.items.length === 1 ? '' : 's'} ·{' '}
                  {formatRuntimeMinutes(draftTotalMinutes)} loop
                </p>
              </div>
              {draft.items.length > 0 && (
                <p className="text-[11px] text-[#808080]">
                  Titles play in this order. Adjust runtimes so each one hands over on time.
                </p>
              )}
            </div>

            {draft.items.length === 0 ? (
              <AdminEmptyState
                icon={ListVideo}
                title="Playlist is empty"
                description="Add movies, TV episodes or custom streams below. For a 24/7 police channel, add your police shows or custom streams here."
              />
            ) : (
              <ul className="space-y-2">
                {draft.items.map((item, index) => {
                  const poster = getTmdbPosterUrl(item.posterUrl || item.backdropUrl, 'w185');
                  return (
                    <li
                      key={item.id}
                      className="flex flex-col lg:flex-row lg:items-center gap-3 p-3 rounded-2xl glass-control border border-[#FFFFFF]/10"
                    >
                      <span className="hidden sm:inline-flex w-7 h-7 rounded-lg bg-[#FFFFFF]/[0.07] text-[#D2D2D2] text-[11px] font-mono font-bold items-center justify-center shrink-0 tabular-nums">
                        {index + 1}
                      </span>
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
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <AdminPill
                            tone={
                              item.source === 'custom'
                                ? 'gold'
                                : item.mediaType === 'tv'
                                  ? 'violet'
                                  : 'info'
                            }
                          >
                            {item.source === 'custom'
                              ? 'Custom Stream'
                              : item.mediaType === 'tv'
                                ? 'TV Show'
                                : 'Movie'}
                          </AdminPill>
                          <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                            {item.title}
                          </p>
                        </div>
                        <p className="text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                          {item.year || '—'}
                          {item.source === 'custom' && item.customId
                            ? ` · ${item.customId}`
                            : item.tmdbId
                              ? ` · TMDB ${item.tmdbId}`
                              : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {item.mediaType === 'tv' && (
                          <div className="flex items-center gap-1.5">
                            <label className="text-[10px] font-mono text-[#B3B3B3]">S</label>
                            <input
                              type="number"
                              min={1}
                              max={200}
                              value={item.seasonNumber}
                              onChange={(e) =>
                                updateDraftItem(item.id, {
                                  seasonNumber: Math.max(
                                    1,
                                    Math.min(200, Math.round(Number(e.target.value) || 1))
                                  ),
                                })
                              }
                              aria-label={`Season number for ${item.title}`}
                              className="w-14 px-2 py-1.5 rounded-lg glass-control text-xs text-[#FFFFFF] tabular-nums"
                            />
                            <label className="text-[10px] font-mono text-[#B3B3B3]">E</label>
                            <input
                              type="number"
                              min={1}
                              max={2000}
                              value={item.episodeNumber}
                              onChange={(e) =>
                                updateDraftItem(item.id, {
                                  episodeNumber: Math.max(
                                    1,
                                    Math.min(2000, Math.round(Number(e.target.value) || 1))
                                  ),
                                })
                              }
                              aria-label={`Episode number for ${item.title}`}
                              className="w-14 px-2 py-1.5 rounded-lg glass-control text-xs text-[#FFFFFF] tabular-nums"
                            />
                          </div>
                        )}
                        <label className="inline-flex items-center gap-1.5 text-[10px] font-mono text-[#B3B3B3]">
                          <span>Min</span>
                          <input
                            type="number"
                            min={1}
                            max={1440}
                            value={item.durationMinutes}
                            onChange={(e) =>
                              updateDraftItem(item.id, {
                                durationMinutes: Math.max(
                                  1,
                                  Math.min(1440, Math.round(Number(e.target.value) || 1))
                                ),
                              })
                            }
                            aria-label={`Runtime minutes for ${item.title}`}
                            className="w-16 px-2 py-1.5 rounded-lg glass-control text-xs text-[#FFFFFF] tabular-nums"
                          />
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveDraftItem(item.id, -1)}
                            aria-label={`Move ${item.title} up`}
                            className="w-8 h-8 rounded-lg glass-control hover:!border-[#FFFFFF]/60 text-[#FFFFFF] inline-flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={index === draft.items.length - 1}
                            onClick={() => moveDraftItem(item.id, 1)}
                            aria-label={`Move ${item.title} down`}
                            className="w-8 h-8 rounded-lg glass-control hover:!border-[#FFFFFF]/60 text-[#FFFFFF] inline-flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                          >
                            <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeDraftItem(item.id)}
                            aria-label={`Remove ${item.title}`}
                            className="w-8 h-8 rounded-lg glass-control hover:!border-[#E61E2A]/70 text-[#FCA5A5] inline-flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Add media */}
          <div className="rounded-2xl glass-control border border-[#FFFFFF]/10 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm font-bold text-[#FFFFFF]">Add titles to the playlist</p>
              <AdminSegmented<PickerMode>
                ariaLabel="Playlist source"
                value={pickerMode}
                onChange={setPickerMode}
                options={[
                  { id: 'catalog', label: 'TMDB Search' },
                  { id: 'library', label: 'Custom Library' },
                ]}
              />
            </div>

            {draft.items.length >= MAX_LIVE_CHANNEL_ITEMS && (
              <p className="text-xs text-[#F6D365] font-medium">
                Playlist is full ({MAX_LIVE_CHANNEL_ITEMS} titles max). Remove a title to add another.
              </p>
            )}

            {pickerMode === 'catalog' ? (
              <div className="space-y-3.5">
                <AdminSegmented<'movie' | 'tv'>
                  ariaLabel="TMDB media type"
                  value={catalogMediaType}
                  onChange={(next) => {
                    setCatalogMediaType(next);
                    setSearchResults([]);
                    setHasSearched(false);
                    setSearchError('');
                    setSeasonPicker(null);
                  }}
                  options={[
                    { id: 'movie', label: 'Movies' },
                    { id: 'tv', label: 'TV Shows' },
                  ]}
                />
                <form
                  onSubmit={(e) => void executeSearch(e)}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <AdminSearchField
                    value={searchQuery}
                    onChange={setSearchQuery}
                    placeholder={
                      catalogMediaType === 'tv'
                        ? 'Search TMDB for a TV show…'
                        : 'Search TMDB for a movie…'
                    }
                    ariaLabel="Search TMDB"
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
                  <ul className="space-y-2 max-h-[440px] overflow-y-auto overflow-x-hidden pr-1">
                    {searchResults.map((item) => {
                      const poster = getTmdbPosterUrl(item.poster_path, 'w185');
                      const isTv = catalogMediaType === 'tv';
                      const pickerOpen = isTv && seasonPicker?.showId === item.id;
                      return (
                        <li
                          key={item.id}
                          className={`rounded-xl glass-control border transition-colors ${
                            pickerOpen ? 'border-[#F6D365]/45' : 'border-transparent'
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-3 p-2.5 sm:flex-nowrap">
                            {poster ? (
                              <img
                                src={poster}
                                alt=""
                                className="w-11 h-16 object-cover rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-black/40"
                              />
                            ) : (
                              <span className="w-11 h-16 rounded-lg border border-[#FFFFFF]/10 shrink-0 bg-[#FFFFFF]/[0.05] flex items-center justify-center">
                                {catalogMediaType === 'tv' ? (
                                  <Tv className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                                ) : (
                                  <Film className="w-4 h-4 text-[#808080]" aria-hidden="true" />
                                )}
                              </span>
                            )}
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <p className="text-sm font-semibold text-[#FFFFFF] truncate">
                                {getMediaTitle(item)}
                              </p>
                              <p className="text-[11px] font-mono text-[#B3B3B3] tabular-nums">
                                {catalogMediaType === 'tv' ? 'TV Show' : 'Movie'} ·{' '}
                                {getMediaYear(item) || '—'}
                              </p>
                              <p className="text-[11px] text-[#B3B3B3] truncate">
                                {item.overview || 'No overview available.'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isTv && (
                                <button
                                  type="button"
                                  aria-expanded={pickerOpen}
                                  onClick={() => void toggleSeasonPicker(item)}
                                  className="px-3 py-1.5 rounded-lg glass-control hover:!border-[#F6D365]/70 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                                >
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 transition-transform ${
                                      pickerOpen ? 'rotate-180' : ''
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <span>Full season</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={draft.items.length >= MAX_LIVE_CHANNEL_ITEMS}
                                onClick={() => handleAddCatalogItem(item)}
                                title={
                                  isTv
                                    ? 'Add a single episode (Season 1, Episode 1) — use Full season for a whole season'
                                    : undefined
                                }
                                className="px-3 py-1.5 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Add</span>
                              </button>
                            </div>
                          </div>

                          {pickerOpen && seasonPicker && (
                            <div className="border-t border-[#FFFFFF]/10 px-2.5 py-3 space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#F6D365]">
                                  Pick a season to add every episode
                                </p>
                                <p className="text-[10px] font-mono text-[#808080] tabular-nums">
                                  {Math.max(0, MAX_LIVE_CHANNEL_ITEMS - draft.items.length)} of{' '}
                                  {MAX_LIVE_CHANNEL_ITEMS} playlist slots free
                                </p>
                              </div>
                              {seasonPicker.loading ? (
                                <p className="flex items-center gap-2 text-xs text-[#B3B3B3]">
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                  <span>Loading seasons…</span>
                                </p>
                              ) : seasonPicker.error ? (
                                <p role="alert" className="text-xs font-medium text-[#FCA5A5]">
                                  {seasonPicker.error}
                                </p>
                              ) : seasonPicker.seasons.length === 0 ? (
                                <p className="text-xs text-[#B3B3B3]">
                                  TMDB has no seasons listed for this show.
                                </p>
                              ) : (
                                <ul className="grid gap-2 sm:grid-cols-2">
                                  {seasonPicker.seasons.map((season) => {
                                    const addedCount = draft.items.filter(
                                      (it) =>
                                        it.source === 'catalog' &&
                                        it.mediaType === 'tv' &&
                                        it.tmdbId === item.id &&
                                        it.seasonNumber === season.season_number
                                    ).length;
                                    const adding =
                                      seasonPicker.addingSeason === season.season_number;
                                    const addingAny = seasonPicker.addingSeason !== null;
                                    const seasonName =
                                      season.season_number === 0
                                        ? 'Specials'
                                        : `Season ${season.season_number}`;
                                    return (
                                      <li key={season.season_number}>
                                        <button
                                          type="button"
                                          disabled={
                                            addingAny ||
                                            draft.items.length >= MAX_LIVE_CHANNEL_ITEMS
                                          }
                                          onClick={() => void handleAddSeason(item, season)}
                                          className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl glass-control hover:!border-[#F6D365]/60 text-left cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                          <span className="min-w-0 space-y-0.5">
                                            <span className="block text-xs font-semibold text-[#FFFFFF] truncate">
                                              {seasonName}
                                            </span>
                                            <span className="block text-[10px] font-mono text-[#B3B3B3] tabular-nums truncate">
                                              {season.episode_count} episode
                                              {season.episode_count === 1 ? '' : 's'}
                                              {season.air_date && season.air_date.length >= 4
                                                ? ` · ${season.air_date.slice(0, 4)}`
                                                : ''}
                                              {addedCount > 0
                                                ? ` · ${addedCount} in playlist`
                                                : ''}
                                            </span>
                                          </span>
                                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F6D365] shrink-0">
                                            {adding ? (
                                              <>
                                                <Loader2
                                                  className="w-3.5 h-3.5 animate-spin"
                                                  aria-hidden="true"
                                                />
                                                <span>Adding…</span>
                                              </>
                                            ) : (
                                              <>
                                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>Add {season.episode_count} eps</span>
                                              </>
                                            )}
                                          </span>
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : hasSearched ? (
                  <AdminEmptyState
                    icon={catalogMediaType === 'tv' ? Tv : Film}
                    title={catalogMediaType === 'tv' ? 'No TV shows found' : 'No movies found'}
                    description="Try a different title or switch to the Custom Library tab."
                  />
                ) : (
                  <p className="text-xs text-[#B3B3B3] leading-relaxed">
                    Search TMDB and add as many movies or TV episodes as you like. For TV shows,
                    click Full season to drop every episode of a season into the playlist at once.
                    Selected titles join the end of the playlist — reorder them above, and tweak
                    runtimes if needed.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {sortedLibrary.length === 0 ? (
                  <AdminEmptyState
                    icon={Film}
                    title="No library titles yet"
                    description="Publish a custom stream from Movies & TV, then add it here to play it in a 24/7 or scheduled channel."
                  />
                ) : (
                  <ul className="space-y-2 max-h-[360px] overflow-y-auto overflow-x-hidden pr-1">
                    {sortedLibrary.map((item) => {
                      const candidate = itemFromLibraryItem(item);
                      const poster = getTmdbPosterUrl(item.posterUrl || item.backdropUrl, 'w185');
                      const addCount = draft.items.filter((it) =>
                        candidate
                          ? candidate.source === 'custom'
                            ? it.source === 'custom' && it.customId === candidate.customId
                            : it.source === 'catalog' && it.tmdbId === candidate.tmdbId
                          : false
                      ).length;
                      return (
                        <li
                          key={item.id}
                          className="flex items-center gap-3 p-2.5 rounded-xl glass-control border border-transparent"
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
                              {addCount > 0 && (
                                <span className="text-[#B3B3B3]">· in playlist ×{addCount}</span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!candidate || draft.items.length >= MAX_LIVE_CHANNEL_ITEMS}
                            onClick={() => handleAddLibraryItem(item)}
                            title={
                              candidate ? undefined : 'This item cannot be played in a live channel'
                            }
                            className="px-3 py-1.5 rounded-lg glass-gold text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Add</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-[#E61E2A]/12 border border-[#E61E2A]/40 px-3.5 py-2.5 text-xs text-[#FCA5A5] font-medium"
            >
              <span>{saveError}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => void saveDraft('save')}
              disabled={isSaving}
              className="px-5 py-3 rounded-xl glass-gold text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap shadow-lg shadow-[#FFFFFF]/10"
            >
              {saving === 'save' ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{draft.isNew ? 'Create Channel' : 'Save Channel'}</span>
            </button>
            {draft.kind === 'scheduled' && (
              <button
                type="button"
                onClick={() => void saveDraft('liveNow')}
                disabled={isSaving || draft.items.length === 0}
                className="px-5 py-3 rounded-xl glass-cobalt text-sm font-bold text-[#141414] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                {saving === 'liveNow' ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                )}
                <span>Go Live Now</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setDraft(null);
                setSaveError('');
                setSeasonPicker(null);
              }}
              disabled={isSaving}
              className="px-5 py-3 rounded-xl glass-control hover:!border-[#FFFFFF]/60 text-sm font-semibold text-[#D2D2D2] cursor-pointer transition-colors"
            >
              Cancel
            </button>
          </div>
          <p className="text-[11px] text-[#808080] leading-relaxed">
            Going live sets the start time to right now and switches the channel on, so every viewer
            jumps straight into the first title. Late joiners join at the current point of the
            playlist.
          </p>
        </div>
      )}

      {/* ---------- Your channels ---------- */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="space-y-1">
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#B3B3B3]">
              Your Channels
            </p>
            <h3 className="font-display text-lg font-bold text-[#FFFFFF]">
              Custom &amp; 24/7 rooms
            </h3>
          </div>
          <p className="text-[11px] font-mono text-[#B3B3B3] tabular-nums">
            {sortedChannels.length} custom channel{sortedChannels.length === 1 ? '' : 's'}
          </p>
        </div>

        {!liveChannelsLoaded ? (
          <AdminSkeleton rows={2} />
        ) : sortedChannels.length === 0 ? (
          <AdminEmptyState
            icon={Radio}
            title="No custom channels yet"
            description="Create a 24/7 room for police shows, a movie marathon, or anything else you want to loop continuously."
          />
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {sortedChannels.map((channel) => {
              const statusInfo = describeChannelStatus(channel);
              const confirming = confirmDeleteId === channel.id;
              return (
                <li
                  key={channel.id}
                  className="glass-surface rounded-2xl p-4 space-y-3 border border-[#FFFFFF]/10"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {channel.kind === 'alwaysOn' ? (
                          <Radio className="w-4 h-4 text-[#FCA5A5] shrink-0" aria-hidden="true" />
                        ) : (
                          <CalendarClock
                            className="w-4 h-4 text-[#F6D365] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <p className="font-display text-base font-bold text-[#FFFFFF] truncate">
                          {channel.name}
                        </p>
                      </div>
                      {channel.tagline && (
                        <p className="text-xs text-[#B3B3B3] leading-relaxed line-clamp-2">
                          {channel.tagline}
                        </p>
                      )}
                    </div>
                    <AdminPill tone={channel.kind === 'alwaysOn' ? 'violet' : 'gold'}>
                      {channel.kind === 'alwaysOn' ? '24/7' : 'Scheduled'}
                    </AdminPill>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {statusInfo.pill}
                    <span className="text-[11px] text-[#B3B3B3] tabular-nums break-words">
                      {statusInfo.detail}
                    </span>
                  </div>

                  {channel.items.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {channel.items.slice(0, 4).map((item) => (
                        <span
                          key={item.id}
                          className="px-2 py-0.5 rounded-md bg-[#FFFFFF]/[0.05] border border-[#FFFFFF]/10 text-[10px] font-mono text-[#B3B3B3] truncate max-w-[160px]"
                        >
                          {item.title}
                        </span>
                      ))}
                      {channel.items.length > 4 && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-[#808080]">
                          +{channel.items.length - 4} more
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => openEditChannel(channel)}
                      className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#FFFFFF]/60 text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          disabled={saving === 'delete'}
                          onClick={() => void handleDeleteChannel(channel.id)}
                          className="px-3.5 py-2 rounded-xl bg-[#E61E2A] hover:bg-[#F02B37] text-xs font-bold text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                        >
                          {saving === 'delete' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>Confirm Delete</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3.5 py-2 rounded-xl glass-control text-xs font-semibold text-[#D2D2D2] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(channel.id)}
                        className="px-3.5 py-2 rounded-xl glass-control hover:!border-[#E61E2A]/70 text-xs font-semibold text-[#FCA5A5] hover:text-[#FFFFFF] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    )}
                    {channel.kind === 'alwaysOn' && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-300/90 ml-auto">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        {channel.enabled ? 'Looping 24/7' : 'Paused'}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* ---------- Built-in police channels ---------- */}
      <div className="glass-surface rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#F6D365]">
              Preloaded 24/7
            </p>
            <h3 className="font-display text-lg font-bold text-[#FFFFFF] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#FFFFFF]" aria-hidden="true" />
              <span>Built-in police channels</span>
            </h3>
            <p className="text-xs text-[#B3B3B3] leading-relaxed max-w-2xl">
              These channels are already live on the Live page and play the public police body cam
              feed around the clock — no setup needed. Use New Channel above to add your own 24/7
              police shows or custom streams.
            </p>
          </div>
          <AdminPill tone="danger" dot pulse>
            Always On
          </AdminPill>
        </div>
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {DEFAULT_LIVE_CHANNELS.map((channel) => (
            <li
              key={channel.id}
              className="flex items-start gap-3 rounded-2xl glass-control border border-[#FFFFFF]/10 p-3.5"
            >
              <span className="w-9 h-9 rounded-xl bg-[#E61E2A]/15 border border-[#E61E2A]/40 text-[#FCA5A5] inline-flex items-center justify-center shrink-0">
                <ShieldAlert className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-semibold text-[#FFFFFF] truncate">{channel.name}</p>
                <p className="text-[11px] text-[#B3B3B3] leading-relaxed">{channel.tagline}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
