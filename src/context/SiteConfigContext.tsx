import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import {
  DEFAULT_LIVE_ROOM_CONFIG,
  DEFAULT_SITE_CONFIG,
  fetchFeaturedFilmsFromFirestore,
  mapBackupPlayerOverrideDoc,
  mapLiveChannelDoc,
  mapLiveRoomDoc,
  mapMarathonDoc,
  mapSiteConfigDoc,
} from '../services/firebaseAdmin';
import { mergeLiveChannels } from '../utils/liveChannels';
import { mergeMarathons } from '../utils/marathons';
import { buildBackupOverrideId } from '../types/admin';
import type {
  BackupPlayerOverride,
  FeaturedFilmItem,
  LiveChannel,
  LiveRoomConfig,
  MovieMarathon,
  SiteConfig,
} from '../types/admin';
import type { MediaKind, TmdbMediaSummary } from '../types/tmdb';

function hashCustomId(customId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < customId.length; i++) {
    hash ^= customId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive = (hash >>> 0) % 900_000_000 + 10_000;
  return -positive;
}

export function featuredFilmToSummary(item: FeaturedFilmItem): TmdbMediaSummary {
  const numericId = item.customId ? hashCustomId(item.customId) : item.tmdbId;
  return {
    id: numericId,
    media_type: item.mediaType,
    title: item.mediaType === 'movie' ? item.title : undefined,
    name: item.mediaType === 'tv' ? item.title : undefined,
    overview: item.overview || '',
    poster_path: item.posterUrl || null,
    backdrop_path: item.backdropUrl || item.posterUrl || null,
    release_date: item.mediaType === 'movie' && item.year ? `${item.year}-01-01` : undefined,
    first_air_date: item.mediaType === 'tv' && item.year ? `${item.year}-01-01` : undefined,
    vote_average: item.voteAverage || 0,
    vote_count: 0,
    popularity: 9999,
    customId: item.customId || undefined,
  };
}

interface SiteConfigContextValue {
  siteConfig: SiteConfig;
  siteConfigLoaded: boolean;
  liveRoom: LiveRoomConfig;
  liveRoomLoaded: boolean;
  /** All live channels (built-in 24/7 police channels + admin channels + legacy movie room). */
  liveChannels: LiveChannel[];
  /** Admin-managed channels stored in Firestore (editable in the admin dashboard). */
  customLiveChannels: LiveChannel[];
  liveChannelsLoaded: boolean;
  /** All movie marathons (built-in film universes + admin-created marathons). */
  marathons: MovieMarathon[];
  /** Admin-created marathons stored in Firestore (editable in the admin dashboard). */
  customMarathons: MovieMarathon[];
  marathonsLoaded: boolean;
  featuredFilms: FeaturedFilmItem[];
  featuredFilmsLoaded: boolean;
  refreshFeaturedFilms: () => Promise<void>;
  backupOverrides: BackupPlayerOverride[];
  backupOverridesMap: Record<string, BackupPlayerOverride>;
  isBackupPlayerEnabled: (
    mediaType: MediaKind,
    tmdbId: number,
    season?: number,
    episode?: number
  ) => boolean;
}

const SiteConfigContext = createContext<SiteConfigContextValue | null>(null);

export function SiteConfigProvider({ children }: { children: React.ReactNode }) {
  const [siteConfig, setSiteConfig] = useState<SiteConfig>({ ...DEFAULT_SITE_CONFIG });
  const [siteConfigLoaded, setSiteConfigLoaded] = useState(false);
  const [liveRoom, setLiveRoom] = useState<LiveRoomConfig>({ ...DEFAULT_LIVE_ROOM_CONFIG });
  const [liveRoomLoaded, setLiveRoomLoaded] = useState(false);
  const [customLiveChannels, setCustomLiveChannels] = useState<LiveChannel[]>([]);
  const [liveChannelsLoaded, setLiveChannelsLoaded] = useState(false);
  const [customMarathons, setCustomMarathons] = useState<MovieMarathon[]>([]);
  const [marathonsLoaded, setMarathonsLoaded] = useState(false);
  const [featuredFilms, setFeaturedFilms] = useState<FeaturedFilmItem[]>([]);
  const [featuredFilmsLoaded, setFeaturedFilmsLoaded] = useState(false);
  const [backupOverrides, setBackupOverrides] = useState<BackupPlayerOverride[]>([]);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'siteConfig', 'global'),
      (snap) => {
        setSiteConfig(
          snap.exists()
            ? mapSiteConfigDoc(snap.data() as Record<string, unknown>)
            : { ...DEFAULT_SITE_CONFIG }
        );
        setSiteConfigLoaded(true);
      },
      () => {
        setSiteConfigLoaded(true);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'siteConfig', 'liveRoom'),
      (snap) => {
        setLiveRoom(
          snap.exists()
            ? mapLiveRoomDoc(snap.data() as Record<string, unknown>)
            : { ...DEFAULT_LIVE_ROOM_CONFIG }
        );
        setLiveRoomLoaded(true);
      },
      () => {
        setLiveRoomLoaded(true);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'liveChannels'), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: LiveChannel[] = [];
        snap.forEach((docSnap) => {
          const mapped = mapLiveChannelDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>
          );
          if (mapped) list.push(mapped);
        });
        setCustomLiveChannels(list);
        setLiveChannelsLoaded(true);
      },
      () => {
        // Non-fatal: built-in channels still work if rules are not published yet
        setLiveChannelsLoaded(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const liveChannels = useMemo(
    () => mergeLiveChannels(customLiveChannels, liveRoom),
    [customLiveChannels, liveRoom]
  );

  useEffect(() => {
    const q = query(collection(db, 'marathons'), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: MovieMarathon[] = [];
        snap.forEach((docSnap) => {
          const mapped = mapMarathonDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>
          );
          if (mapped) list.push(mapped);
        });
        setCustomMarathons(list);
        setMarathonsLoaded(true);
      },
      () => {
        // Non-fatal: built-in film universes still work if rules are not published yet
        setMarathonsLoaded(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const marathons = useMemo(() => mergeMarathons(customMarathons), [customMarathons]);

  useEffect(() => {
    const q = query(
      collection(db, 'backupPlayerOverrides'),
      where('mediaType', 'in', ['movie', 'tv']),
      limit(500)
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => mapBackupPlayerOverrideDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setBackupOverrides(list);
      },
      () => {
        // Non-fatal: keep CineSRC default if overrides listener fails
      }
    );
    return () => unsubscribe();
  }, []);

  const backupOverridesMap = useMemo(() => {
    const map: Record<string, BackupPlayerOverride> = {};
    for (const item of backupOverrides) {
      map[item.id] = item;
    }
    return map;
  }, [backupOverrides]);

  const isBackupPlayerEnabled = useCallback(
    (mediaType: MediaKind, tmdbId: number, season = 0, episode = 0): boolean => {
      if (!Number.isFinite(tmdbId) || tmdbId < 1) return false;
      if (mediaType === 'tv') {
        const safeSeason = Math.max(0, Math.round(Number(season) || 0));
        const safeEpisode = Math.max(0, Math.round(Number(episode) || 0));
        if (safeSeason < 1) return false;
        if (safeEpisode >= 1) {
          const epKey = buildBackupOverrideId('tv', tmdbId, safeSeason, safeEpisode);
          const epOverride = backupOverridesMap[epKey];
          if (epOverride) return Boolean(epOverride.enabled);
        }
        const seasonKey = buildBackupOverrideId('tv', tmdbId, safeSeason, 0);
        return Boolean(backupOverridesMap[seasonKey]?.enabled);
      }
      const key = buildBackupOverrideId('movie', tmdbId);
      return Boolean(backupOverridesMap[key]?.enabled);
    },
    [backupOverridesMap]
  );

  const refreshFeaturedFilms = useCallback(async () => {
    try {
      const items = await fetchFeaturedFilmsFromFirestore();
      setFeaturedFilms(items);
    } catch {
      // Non-fatal
    } finally {
      setFeaturedFilmsLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshFeaturedFilms();
  }, [refreshFeaturedFilms]);

  return (
    <SiteConfigContext.Provider
      value={{
        siteConfig,
        siteConfigLoaded,
        liveRoom,
        liveRoomLoaded,
        liveChannels,
        customLiveChannels,
        liveChannelsLoaded,
        marathons,
        customMarathons,
        marathonsLoaded,
        featuredFilms,
        featuredFilmsLoaded,
        refreshFeaturedFilms,
        backupOverrides,
        backupOverridesMap,
        isBackupPlayerEnabled,
      }}
    >
      {children}
    </SiteConfigContext.Provider>
  );
}

export function useSiteConfig(): SiteConfigContextValue {
  const ctx = useContext(SiteConfigContext);
  if (!ctx) {
    throw new Error('useSiteConfig must be used inside SiteConfigProvider');
  }
  return ctx;
}
