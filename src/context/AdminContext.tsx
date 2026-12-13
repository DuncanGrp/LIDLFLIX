import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { fetchCustomCatalog } from '../services/admin';
import type { AdminCatalogItem } from '../types/admin';
import type { TmdbMediaSummary } from '../types/tmdb';

function hashToNegativeNumericId(customId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < customId.length; i++) {
    hash ^= customId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive = (hash >>> 0) % 900_000_000 + 10_000;
  return -positive;
}

export function adminItemToSummary(item: AdminCatalogItem): TmdbMediaSummary {
  const numericId =
    item.source === 'catalog' && item.tmdbId && item.tmdbId > 0
      ? item.tmdbId
      : hashToNegativeNumericId(item.id);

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
    customId: item.source === 'custom' ? item.id : undefined,
    genreLabel: item.genre,
  };
}

interface AdminContextValue {
  adminToken: string | null;
  isAdminAuthenticated: boolean;
  setAdminSession: (token: string, expiresAtMs: number) => void;
  clearAdminSession: () => void;
  customCatalog: AdminCatalogItem[];
  customCatalogLoaded: boolean;
  refreshCustomCatalog: () => Promise<void>;
  getCustomItemById: (customId: string) => AdminCatalogItem | undefined;
  getCustomItemByNumericId: (numericId: number) => AdminCatalogItem | undefined;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: React.ReactNode }) {
  // Strictly held in React memory — never persisted to localStorage or sessionStorage
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [tokenExpiresAtMs, setTokenExpiresAtMs] = useState<number>(0);
  const [customCatalog, setCustomCatalog] = useState<AdminCatalogItem[]>([]);
  const [customCatalogLoaded, setCustomCatalogLoaded] = useState(false);

  const refreshCustomCatalog = useCallback(async () => {
    try {
      const items = await fetchCustomCatalog();
      setCustomCatalog(items);
    } catch {
      // Non-fatal on offline/initial load
    } finally {
      setCustomCatalogLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshCustomCatalog();
  }, [refreshCustomCatalog]);

  const setAdminSession = useCallback((token: string, expiresAtMs: number) => {
    setAdminToken(token);
    setTokenExpiresAtMs(expiresAtMs);
  }, []);

  const clearAdminSession = useCallback(() => {
    setAdminToken(null);
    setTokenExpiresAtMs(0);
  }, []);

  const isAdminAuthenticated = Boolean(adminToken && Date.now() < tokenExpiresAtMs);

  const getCustomItemById = useCallback(
    (customId: string) => customCatalog.find((c) => c.id === customId),
    [customCatalog]
  );

  const getCustomItemByNumericId = useCallback(
    (numericId: number) =>
      customCatalog.find(
        (c) => c.source === 'custom' && hashToNegativeNumericId(c.id) === numericId
      ),
    [customCatalog]
  );

  return (
    <AdminContext.Provider
      value={{
        adminToken: isAdminAuthenticated ? adminToken : null,
        isAdminAuthenticated,
        setAdminSession,
        clearAdminSession,
        customCatalog,
        customCatalogLoaded,
        refreshCustomCatalog,
        getCustomItemById,
        getCustomItemByNumericId,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error('useAdmin must be used inside AdminProvider');
  }
  return ctx;
}
