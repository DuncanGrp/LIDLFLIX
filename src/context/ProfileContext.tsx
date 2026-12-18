import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAccount } from './AccountContext';
import {
  deleteFamilyProfileFromFirestore,
  fetchFamilyProfilesFromFirestore,
  saveFamilyProfileToFirestore,
} from '../services/firebaseAccount';
import type { UserPreferences } from '../types/account';

export interface FamilyProfile {
  id: string;
  name: string;
  avatarColor: string;
  avatarIcon: string;
  avatarUrl?: string;
  preferences?: UserPreferences;
  isMain?: boolean;
  createdAt: number;
}

export const PROFILE_ICONS = [
  { id: 'smile', label: 'Smile' },
  { id: 'star', label: 'Star' },
  { id: 'crown', label: 'Crown' },
  { id: 'heart', label: 'Heart' },
  { id: 'zap', label: 'Zap' },
  { id: 'cat', label: 'Cat' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'music', label: 'Music' },
  { id: 'tv', label: 'TV' },
  { id: 'film', label: 'Film' },
] as const;

export const PROFILE_COLORS = [
  '#0050AA', // Lidl Blue
  '#E60A14', // Lidl Red
  '#10B981', // Emerald
  '#8B5CF6', // Purple
  '#F59E0B', // Amber
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#6366F1', // Indigo
] as const;

export const MAX_FAMILY_PROFILES = 5;

const LS_PROFILES = 'lidlflix_family_profiles_v1';
const LS_ACTIVE_PROFILE = 'lidlflix_active_profile_id';
const LS_LEGACY_HISTORY = 'lidlflix_tmdb_history_v2';
const LS_LEGACY_WATCHLIST = 'lidlflix_tmdb_watchlist_v2';

export function getProfileHistoryKey(profileId: string): string {
  return `lidlflix_history_${profileId}`;
}

export function getProfileWatchlistKey(profileId: string): string {
  return `lidlflix_watchlist_${profileId}`;
}

interface ProfileContextValue {
  profiles: FamilyProfile[];
  activeProfile: FamilyProfile;
  canAddProfile: boolean;
  setActiveProfile: (profileId: string) => void;
  addProfile: (name: string, avatarColor: string, avatarIcon: string) => FamilyProfile | null;
  updateProfile: (
    id: string,
    updates: Partial<Pick<FamilyProfile, 'name' | 'avatarColor' | 'avatarIcon' | 'avatarUrl' | 'preferences'>>
  ) => void;
  deleteProfile: (id: string) => void;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

function createDefaultProfiles(initialName?: string): FamilyProfile[] {
  return [
    {
      id: 'profile_main',
      name: initialName?.trim() || 'Main',
      avatarColor: '#0050AA',
      avatarIcon: 'smile',
      isMain: true,
      createdAt: Date.now(),
    },
  ];
}

function loadInitialProfiles(): FamilyProfile[] {
  try {
    const raw = localStorage.getItem(LS_PROFILES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Remove the pre-seeded demo 'profile_dad' so only the main profile exists initially
        const filtered = parsed.filter((p: FamilyProfile) => p.id !== 'profile_dad');
        if (filtered.length > 0) {
          if (!filtered.some((p: FamilyProfile) => p.isMain)) {
            filtered[0].isMain = true;
          }
          // If the main profile still has 'Mum' from initial template, change to 'Main'
          const normalized = filtered.map((p) =>
            p.id === 'profile_main' && p.name === 'Mum' ? { ...p, name: 'Main' } : p
          );
          localStorage.setItem(LS_PROFILES, JSON.stringify(normalized));
          return normalized.slice(0, MAX_FAMILY_PROFILES);
        }
      }
    }
  } catch {
    // Ignore parse error
  }

  // First time initialization - only the single main profile
  const initial = createDefaultProfiles();

  // One-time migration of existing standalone history/watchlist to main profile
  try {
    const legacyHistory = localStorage.getItem(LS_LEGACY_HISTORY);
    if (legacyHistory && !localStorage.getItem(getProfileHistoryKey('profile_main'))) {
      localStorage.setItem(getProfileHistoryKey('profile_main'), legacyHistory);
    }
    const legacyWatchlist = localStorage.getItem(LS_LEGACY_WATCHLIST);
    if (legacyWatchlist && !localStorage.getItem(getProfileWatchlistKey('profile_main'))) {
      localStorage.setItem(getProfileWatchlistKey('profile_main'), legacyWatchlist);
    }
    localStorage.setItem(LS_PROFILES, JSON.stringify(initial));
    localStorage.setItem(LS_ACTIVE_PROFILE, 'profile_main');
    localStorage.removeItem(getProfileHistoryKey('profile_dad'));
    localStorage.removeItem(getProfileWatchlistKey('profile_dad'));
  } catch {
    // Ignore storage errors
  }

  return initial;
}

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAccount();
  const [profiles, setProfiles] = useState<FamilyProfile[]>(() => loadInitialProfiles());
  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(LS_ACTIVE_PROFILE);
      if (saved && saved !== 'profile_dad') return saved;
    } catch {
      // Ignore
    }
    return 'profile_main';
  });

  const syncedUidRef = useRef<string | null>(null);
  const profilesRef = useRef<FamilyProfile[]>(profiles);
  profilesRef.current = profiles;

  const canCloudSync = Boolean(user?.uid && user.emailVerified);

  // Clean up any lingering activeProfileId pointing to profile_dad
  useEffect(() => {
    if (activeProfileId === 'profile_dad') {
      setActiveProfileId('profile_main');
      try {
        localStorage.setItem(LS_ACTIVE_PROFILE, 'profile_main');
      } catch {
        // Ignore
      }
    }
  }, [activeProfileId]);

  // Cross-device sync of family profiles & preferences for verified users
  useEffect(() => {
    if (!canCloudSync || !user?.uid) {
      syncedUidRef.current = null;
      return;
    }
    if (syncedUidRef.current === user.uid) return;
    syncedUidRef.current = user.uid;
    const uid = user.uid;
    let cancelled = false;

    (async () => {
      try {
        const cloudProfiles = await fetchFamilyProfilesFromFirestore(uid);
        if (cancelled) return;

        const localProfiles = profilesRef.current;

        if (cloudProfiles.length === 0) {
          // Seed cloud with current local profiles (up to MAX_FAMILY_PROFILES)
          const seedList = localProfiles.slice(0, MAX_FAMILY_PROFILES);
          await Promise.all(
            seedList.map((p) => saveFamilyProfileToFirestore(uid, p).catch(() => undefined))
          );
          return;
        }

        // Cloud wins for synced fields, but preserve any local data:image/ upload
        // when the cloud document has no https:// avatarUrl stored.
        const localById = new Map(localProfiles.map((p) => [p.id, p]));
        const merged: FamilyProfile[] = cloudProfiles.slice(0, MAX_FAMILY_PROFILES).map((cp) => {
          const lp = localById.get(cp.id);
          const preservedAvatarUrl =
            cp.avatarUrl || (lp?.avatarUrl?.startsWith('data:image/') ? lp.avatarUrl : undefined);
          return {
            ...cp,
            avatarUrl: preservedAvatarUrl,
          };
        });

        setProfiles(merged);
        try {
          localStorage.setItem(LS_PROFILES, JSON.stringify(merged));
        } catch {
          // Ignore
        }

        // Ensure activeProfileId points to an existing synced profile
        setActiveProfileId((prevId) => {
          if (merged.some((p) => p.id === prevId)) return prevId;
          const fallbackId = merged[0]?.id || 'profile_main';
          try {
            localStorage.setItem(LS_ACTIVE_PROFILE, fallbackId);
          } catch {
            // Ignore
          }
          return fallbackId;
        });
      } catch {
        // Non-fatal: keep using localStorage profiles offline or on transient errors
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [canCloudSync, user?.uid]);

  // Sync main profile name with logged-in user name if main profile is still default
  useEffect(() => {
    if (!user?.displayName) return;
    let updatedMainForCloud: FamilyProfile | null = null;
    setProfiles((prev) => {
      const main = prev.find((p) => p.isMain || p.id === 'profile_main');
      if (main && (main.name === 'Main' || main.name === 'Mum')) {
        const renamed = { ...main, name: user.displayName.slice(0, 24) };
        updatedMainForCloud = renamed;
        const updated = prev.map((p) => (p.id === main.id ? renamed : p));
        try {
          localStorage.setItem(LS_PROFILES, JSON.stringify(updated));
        } catch {
          // Ignore
        }
        return updated;
      }
      return prev;
    });
    if (updatedMainForCloud && canCloudSync && user?.uid && syncedUidRef.current === user.uid) {
      void saveFamilyProfileToFirestore(user.uid, updatedMainForCloud).catch(() => undefined);
    }
  }, [canCloudSync, user?.displayName, user?.uid]);

  // Save profiles on change
  const persistProfiles = useCallback((next: FamilyProfile[]) => {
    setProfiles(next);
    try {
      localStorage.setItem(LS_PROFILES, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  // Set active profile
  const handleSetActiveProfile = useCallback((profileId: string) => {
    setActiveProfileId(profileId);
    try {
      localStorage.setItem(LS_ACTIVE_PROFILE, profileId);
    } catch {
      // Ignore
    }
  }, []);

  // Add profile (up to 5 max)
  const addProfile = useCallback(
    (name: string, avatarColor: string, avatarIcon: string): FamilyProfile | null => {
      if (profiles.length >= MAX_FAMILY_PROFILES) {
        return null;
      }
      const trimmed = name.trim().slice(0, 24) || `Profile ${profiles.length + 1}`;
      const newProfile: FamilyProfile = {
        id: `profile_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: trimmed,
        avatarColor: avatarColor || PROFILE_COLORS[profiles.length % PROFILE_COLORS.length],
        avatarIcon: avatarIcon || 'smile',
        preferences: {
          favoriteGenres: [],
          autoplayNextEpisode: true,
          defaultSubtitles: 'off',
        },
        createdAt: Date.now(),
      };

      const next = [...profiles, newProfile];
      persistProfiles(next);
      if (canCloudSync && user?.uid) {
        void saveFamilyProfileToFirestore(user.uid, newProfile).catch(() => undefined);
      }
      return newProfile;
    },
    [canCloudSync, persistProfiles, profiles, user?.uid]
  );

  // Update profile
  const updateProfile = useCallback(
    (
      id: string,
      updates: Partial<Pick<FamilyProfile, 'name' | 'avatarColor' | 'avatarIcon' | 'avatarUrl' | 'preferences'>>
    ) => {
      let updatedForCloud: FamilyProfile | null = null;
      setProfiles((prev) => {
        const next = prev.map((p) => {
          if (p.id !== id) return p;
          const updated: FamilyProfile = {
            ...p,
            name: updates.name !== undefined ? updates.name.trim().slice(0, 24) || p.name : p.name,
            avatarColor: updates.avatarColor ?? p.avatarColor,
            avatarIcon: updates.avatarIcon ?? p.avatarIcon,
            avatarUrl: updates.avatarUrl !== undefined ? (updates.avatarUrl || undefined) : p.avatarUrl,
            preferences: updates.preferences !== undefined
              ? {
                  ...(p.preferences || { favoriteGenres: [], autoplayNextEpisode: true, defaultSubtitles: 'off' }),
                  ...updates.preferences,
                }
              : p.preferences,
          };
          updatedForCloud = updated;
          return updated;
        });
        try {
          localStorage.setItem(LS_PROFILES, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
      if (updatedForCloud && canCloudSync && user?.uid) {
        void saveFamilyProfileToFirestore(user.uid, updatedForCloud).catch(() => undefined);
      }
    },
    [canCloudSync, user?.uid]
  );

  // Delete profile
  const deleteProfile = useCallback(
    (id: string) => {
      let deleted = false;
      setProfiles((prev) => {
        if (prev.length <= 1) return prev; // Cannot delete last profile
        const toDelete = prev.find((p) => p.id === id);
        if (toDelete?.isMain) return prev; // Cannot delete main profile

        deleted = true;
        const next = prev.filter((p) => p.id !== id);
        try {
          localStorage.setItem(LS_PROFILES, JSON.stringify(next));
          // Remove scoped data
          localStorage.removeItem(getProfileHistoryKey(id));
          localStorage.removeItem(getProfileWatchlistKey(id));
        } catch {
          // Ignore
        }

        // If active profile was deleted, fallback to main or first profile
        if (activeProfileId === id) {
          const fallbackId = next[0].id;
          setActiveProfileId(fallbackId);
          try {
            localStorage.setItem(LS_ACTIVE_PROFILE, fallbackId);
          } catch {
            // Ignore
          }
        }

        return next;
      });
      if (deleted && canCloudSync && user?.uid) {
        void deleteFamilyProfileFromFirestore(user.uid, id).catch(() => undefined);
      }
    },
    [activeProfileId, canCloudSync, user?.uid]
  );

  const activeProfile = useMemo(() => {
    const mainProfile =
      profiles.find((p) => p.isMain || p.id === 'profile_main') ||
      profiles[0] ||
      createDefaultProfiles()[0];
    if (!user) {
      return mainProfile;
    }
    const found = profiles.find((p) => p.id === activeProfileId);
    return found || mainProfile;
  }, [activeProfileId, profiles, user]);

  const value = useMemo<ProfileContextValue>(
    () => ({
      profiles,
      activeProfile,
      canAddProfile: profiles.length < MAX_FAMILY_PROFILES,
      setActiveProfile: handleSetActiveProfile,
      addProfile,
      updateProfile,
      deleteProfile,
    }),
    [activeProfile, addProfile, deleteProfile, handleSetActiveProfile, profiles, updateProfile]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used within a ProfileProvider');
  return ctx;
}
