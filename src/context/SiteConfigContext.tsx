import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import {
  DEFAULT_SITE_CONFIG,
  fetchFeaturedFilmsFromFirestore,
  mapSiteConfigDoc,
} from '../services/firebaseAdmin';
import type { FeaturedFilmItem, SiteConfig } from '../types/admin';
import type { TmdbMediaSummary } from '../types/tmdb';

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
  featuredFilms: FeaturedFilmItem[];
  featuredFilmsLoaded: boolean;
  refreshFeaturedFilms: () => Promise<void>;
}

const SiteConfigContext = createContext<SiteConfigContextValue | null>(null);

export function SiteConfigProvider({ children }: { children: React.ReactNode }) {
  const [siteConfig, setSiteConfig] = useState<SiteConfig>({ ...DEFAULT_SITE_CONFIG });
  const [siteConfigLoaded, setSiteConfigLoaded] = useState(false);
  const [featuredFilms, setFeaturedFilms] = useState<FeaturedFilmItem[]>([]);
  const [featuredFilmsLoaded, setFeaturedFilmsLoaded] = useState(false);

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
        featuredFilms,
        featuredFilmsLoaded,
        refreshFeaturedFilms,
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
