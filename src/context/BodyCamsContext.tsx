import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  DEFAULT_BODYCAM_CHANNELS,
  resolveBodyCamChannelRegion,
  type BodyCamChannel,
  type BodyCamOverride,
  type BodyCamVideo,
} from '../types/bodycam';
import {
  fetchBodyCamFeedFromServer,
  subscribeBodyCamChannels,
  subscribeBodyCamOverrides,
} from '../services/firebaseBodyCams';

interface BodyCamsContextValue {
  /** Effective channel list (Firestore-managed channels if present, else defaults). */
  channels: BodyCamChannel[];
  /** Raw Firestore-saved channels (empty when using defaults). */
  savedChannels: BodyCamChannel[];
  hasSavedChannels: boolean;
  overrides: Record<string, BodyCamOverride>;
  /** All fetched videos merged with admin overrides (includes hidden for Admin tab). */
  allVideos: BodyCamVideo[];
  /** Publicly visible videos (excludes hidden). */
  videos: BodyCamVideo[];
  loading: boolean;
  refreshing: boolean;
  error: string;
  failedChannels: string[];
  fetchedAtMs: number | null;
  stale: boolean;
  agencies: string[];
  cities: string[];
  incidentTypes: string[];
  refreshFeed: (force?: boolean) => Promise<void>;
  getVideoById: (videoId: string) => BodyCamVideo | undefined;
}

const BodyCamsContext = createContext<BodyCamsContextValue | undefined>(undefined);

function applyOverride(video: BodyCamVideo, override?: BodyCamOverride): BodyCamVideo {
  if (!override) {
    return { ...video, hidden: false, hasOverride: false };
  }
  return {
    ...video,
    agency: override.agency || video.agency,
    city: override.city || video.city,
    incidentType: override.incidentType || video.incidentType,
    discretionRequired: override.discretionRequired,
    discretionReason: override.discretionRequired
      ? override.discretionReason ||
        video.discretionReason ||
        'Viewer discretion is advised before playing this footage.'
      : '',
    hidden: override.hidden,
    hasOverride: true,
  };
}

export function BodyCamsProvider({ children }: { children: ReactNode }) {
  const [savedChannels, setSavedChannels] = useState<BodyCamChannel[]>([]);
  const [channelsReady, setChannelsReady] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, BodyCamOverride>>({});
  const [rawVideos, setRawVideos] = useState<BodyCamVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [failedChannels, setFailedChannels] = useState<string[]>([]);
  const [fetchedAtMs, setFetchedAtMs] = useState<number | null>(null);
  const [stale, setStale] = useState(false);

  const channelsKeyRef = useRef('');
  const hasVideosRef = useRef(false);
  hasVideosRef.current = rawVideos.length > 0;

  useEffect(() => {
    const unsubChannels = subscribeBodyCamChannels(
      (list) => {
        setSavedChannels(list);
        setChannelsReady(true);
      },
      () => {
        setChannelsReady(true);
      }
    );
    const unsubOverrides = subscribeBodyCamOverrides(
      (map) => {
        setOverrides(map);
      },
      () => undefined
    );
    return () => {
      unsubChannels();
      unsubOverrides();
    };
  }, []);

  const channels = useMemo<BodyCamChannel[]>(() => {
    const source = savedChannels.length > 0 ? savedChannels : [...DEFAULT_BODYCAM_CHANNELS];
    return source.map((ch) => ({
      ...ch,
      region: resolveBodyCamChannelRegion(ch),
    }));
  }, [savedChannels]);

  const channelsKey = useMemo(
    () =>
      channels
        .map((c) => `${c.id}:${c.enabled ? 1 : 0}:${c.defaultDiscretion ? 1 : 0}:${c.name}`)
        .sort()
        .join('|'),
    [channels]
  );

  const loadFeed = useCallback(
    async (force = false) => {
      if (force) {
        setRefreshing(true);
      } else if (!hasVideosRef.current) {
        setLoading(true);
      }
      setError('');
      try {
        const res = await fetchBodyCamFeedFromServer(channels, { forceRefresh: force });
        setRawVideos(res.videos);
        setFailedChannels(res.failedChannels);
        setFetchedAtMs(res.fetchedAtMs);
        setStale(res.stale);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load public body cam videos right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [channels]
  );

  useEffect(() => {
    if (!channelsReady) return;
    if (channelsKeyRef.current === channelsKey && hasVideosRef.current) return;
    channelsKeyRef.current = channelsKey;
    void loadFeed(false);
  }, [channelsReady, channelsKey, loadFeed]);

  const allVideos = useMemo(
    () =>
      rawVideos.map((v) => {
        const merged = applyOverride(v, overrides[v.videoId]);
        return {
          ...merged,
          region:
            merged.region ||
            resolveBodyCamChannelRegion({
              id: merged.channelId,
              name: merged.channelName,
            }),
        };
      }),
    [rawVideos, overrides]
  );

  const videos = useMemo(() => allVideos.filter((v) => !v.hidden), [allVideos]);

  const agencies = useMemo(() => {
    const set = new Set<string>();
    for (const v of videos) {
      if (v.agency && v.agency !== 'Unspecified Agency') set.add(v.agency);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [videos]);

  const cities = useMemo(() => {
    const set = new Set<string>();
    for (const v of videos) {
      if (v.city && v.city !== 'United States' && v.city !== 'United Kingdom') {
        set.add(v.city);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [videos]);

  const incidentTypes = useMemo(() => {
    const set = new Set<string>();
    for (const v of videos) {
      if (v.incidentType) set.add(v.incidentType);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [videos]);

  const getVideoById = useCallback(
    (videoId: string) => allVideos.find((v) => v.videoId === videoId),
    [allVideos]
  );

  const value = useMemo<BodyCamsContextValue>(
    () => ({
      channels,
      savedChannels,
      hasSavedChannels: savedChannels.length > 0,
      overrides,
      allVideos,
      videos,
      loading,
      refreshing,
      error,
      failedChannels,
      fetchedAtMs,
      stale,
      agencies,
      cities,
      incidentTypes,
      refreshFeed: (force = true) => loadFeed(force),
      getVideoById,
    }),
    [
      channels,
      savedChannels,
      overrides,
      allVideos,
      videos,
      loading,
      refreshing,
      error,
      failedChannels,
      fetchedAtMs,
      stale,
      agencies,
      cities,
      incidentTypes,
      loadFeed,
      getVideoById,
    ]
  );

  return <BodyCamsContext.Provider value={value}>{children}</BodyCamsContext.Provider>;
}

export function useBodyCams(): BodyCamsContextValue {
  const ctx = useContext(BodyCamsContext);
  if (!ctx) {
    throw new Error('useBodyCams must be used inside BodyCamsProvider');
  }
  return ctx;
}
