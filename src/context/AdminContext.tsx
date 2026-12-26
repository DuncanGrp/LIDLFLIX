import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../firebase';
import {
  checkIsFirebaseAdmin,
  checkIsSiteOwner,
  fetchCustomCatalogFromFirestore,
  signOutFirebaseAdmin,
} from '../services/firebaseAdmin';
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
  adminUser: User | null;
  adminAuthChecking: boolean;
  isAdminAuthenticated: boolean;
  isSiteOwner: boolean;
  adminDay1Preview: boolean;
  setAdminDay1Preview: (enabled: boolean) => void;
  toggleAdminDay1Preview: () => void;
  clearAdminSession: () => Promise<void>;
  refreshAdminStatus: () => Promise<boolean>;
  customCatalog: AdminCatalogItem[];
  customCatalogLoaded: boolean;
  refreshCustomCatalog: () => Promise<void>;
  getCustomItemById: (customId: string) => AdminCatalogItem | undefined;
  getCustomItemByNumericId: (numericId: number) => AdminCatalogItem | undefined;
}

const AdminContext = createContext<AdminContextValue | null>(null);
const ADMIN_PREVIEW_KEY = 'lidlflix_admin_day1_preview';

function readInitialAdminPreview(): boolean {
  try {
    return window.sessionStorage.getItem(ADMIN_PREVIEW_KEY) === '1';
  } catch {
    return false;
  }
}

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [adminAuthChecking, setAdminAuthChecking] = useState(true);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminDay1Preview, setAdminDay1PreviewState] = useState<boolean>(() =>
    readInitialAdminPreview()
  );

  const setAdminDay1Preview = useCallback((enabled: boolean) => {
    setAdminDay1PreviewState(enabled);
    try {
      if (enabled) {
        window.sessionStorage.setItem(ADMIN_PREVIEW_KEY, '1');
      } else {
        window.sessionStorage.removeItem(ADMIN_PREVIEW_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleAdminDay1Preview = useCallback(() => {
    setAdminDay1PreviewState((prev) => {
      const next = !prev;
      try {
        if (next) {
          window.sessionStorage.setItem(ADMIN_PREVIEW_KEY, '1');
        } else {
          window.sessionStorage.removeItem(ADMIN_PREVIEW_KEY);
        }
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const [customCatalog, setCustomCatalog] = useState<AdminCatalogItem[]>([]);
  const [customCatalogLoaded, setCustomCatalogLoaded] = useState(false);

  const refreshAdminStatus = useCallback(async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (current) {
      try {
        await current.reload();
      } catch {
        // Non-fatal
      }
    }
    const ok = await checkIsFirebaseAdmin(auth.currentUser);
    setAdminUser(auth.currentUser);
    setIsAdminAuthenticated(ok);
    setAdminAuthChecking(false);
    return ok;
  }, []);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      const ok = await checkIsFirebaseAdmin(fbUser);
      if (!active) return;
      setAdminUser(fbUser);
      setIsAdminAuthenticated(ok);
      setAdminAuthChecking(false);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const refreshCustomCatalog = useCallback(async () => {
    try {
      const items = await fetchCustomCatalogFromFirestore();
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

  const clearAdminSession = useCallback(async () => {
    try {
      await signOutFirebaseAdmin();
    } catch {
      // Clear local flags
    }
    setAdminUser(null);
    setIsAdminAuthenticated(false);
    setAdminDay1Preview(false);
  }, [setAdminDay1Preview]);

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
        adminUser,
        adminAuthChecking,
        isAdminAuthenticated,
        isSiteOwner: checkIsSiteOwner(adminUser),
        adminDay1Preview: isAdminAuthenticated && adminDay1Preview,
        setAdminDay1Preview,
        toggleAdminDay1Preview,
        clearAdminSession,
        refreshAdminStatus,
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
