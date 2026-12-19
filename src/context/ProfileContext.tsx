import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAccount } from './AccountContext';
import { handleFirestoreError, OperationType } from '../lib/firestoreErrors';
import {
  deleteFamilyProfileFromFirestore,
  mapFamilyProfileDoc,
  sanitizeAvatarUrl,
  saveFamilyProfileToFirestore,
  updateFirebasePhotoUrl,
} from '../services/firebaseAccount';
import type { UserPreferences } from '../types/account';
import { isValidImageUrl } from '../utils/avatarUtils';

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

const LS_PROFILES_LEGACY = 'lidlflix_family_profiles_v1';
const LS_PROFILES_PREFIX = 'lidlflix_family_profiles_v2_';
const LS_SYNCED_IDS_PREFIX = 'lidlflix_synced_profile_ids_v1_';
const LS_ACTIVE_PROFILE_LEGACY = 'lidlflix_active_profile_id';
const LS_ACTIVE_PROFILE_PREFIX = 'lidlflix_active_profile_id_';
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
  addProfile: (
    name: string,
    avatarColor: string,
    avatarIcon: string,
    avatarUrl?: string
  ) => FamilyProfile | null;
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

function getProfilesStorageKey(uid?: string | null): string {
  return uid ? `${LS_PROFILES_PREFIX}${uid}` : LS_PROFILES_LEGACY;
}

function getActiveProfileStorageKey(uid?: string | null): string {
  return uid ? `${LS_ACTIVE_PROFILE_PREFIX}${uid}` : LS_ACTIVE_PROFILE_LEGACY;
}

function getSyncedIdsStorageKey(uid: string): string {
  return `${LS_SYNCED_IDS_PREFIX}${uid}`;
}

function normalizeLoadedProfiles(rawList: unknown): FamilyProfile[] | null {
  if (!Array.isArray(rawList) || rawList.length === 0) return null;
  const filtered = (rawList as FamilyProfile[]).filter((p) => p && p.id && p.id !== 'profile_dad');
  if (filtered.length === 0) return null;
  if (!filtered.some((p) => p.isMain || p.id === 'profile_main')) {
    filtered[0] = { ...filtered[0], isMain: true };
  }
  return filtered
    .map((p) => ({
      ...p,
      isMain: p.isMain || p.id === 'profile_main',
      name: p.id === 'profile_main' && p.name === 'Mum' ? 'Main' : p.name,
    }))
    .slice(0, MAX_FAMILY_PROFILES);
}

function saveProfilesToStorage(uid: string | null | undefined, list: FamilyProfile[]): void {
  try {
    const serialized = JSON.stringify(list);
    localStorage.setItem(getProfilesStorageKey(uid), serialized);
  } catch {
    // Ignore storage quota errors
  }
}

function loadProfilesForScope(uid?: string | null): FamilyProfile[] {
  try {
    if (uid) {
      const scopedRaw = localStorage.getItem(getProfilesStorageKey(uid));
      if (scopedRaw) {
        const parsed = normalizeLoadedProfiles(JSON.parse(scopedRaw));
        if (parsed) return parsed;
      }

      // One-time migration of pre-fix localStorage profiles into this account's scoped cache
      const legacyRaw = localStorage.getItem(LS_PROFILES_LEGACY);
      if (legacyRaw) {
        const parsed = normalizeLoadedProfiles(JSON.parse(legacyRaw));
        localStorage.removeItem(LS_PROFILES_LEGACY);
        if (parsed) {
          saveProfilesToStorage(uid, parsed);
          return parsed;
        }
      }
    } else {
      const guestRaw = localStorage.getItem(LS_PROFILES_LEGACY);
      if (guestRaw) {
        const parsed = normalizeLoadedProfiles(JSON.parse(guestRaw));
        if (parsed) return parsed;
      }
    }
  } catch {
    // Ignore parse error
  }

  const initial = createDefaultProfiles();

  try {
    const legacyHistory = localStorage.getItem(LS_LEGACY_HISTORY);
    if (legacyHistory && !localStorage.getItem(getProfileHistoryKey('profile_main'))) {
      localStorage.setItem(getProfileHistoryKey('profile_main'), legacyHistory);
    }
    const legacyWatchlist = localStorage.getItem(LS_LEGACY_WATCHLIST);
    if (legacyWatchlist && !localStorage.getItem(getProfileWatchlistKey('profile_main'))) {
      localStorage.setItem(getProfileWatchlistKey('profile_main'), legacyWatchlist);
    }
    saveProfilesToStorage(uid, initial);
    localStorage.setItem(getActiveProfileStorageKey(uid), 'profile_main');
    localStorage.removeItem(getProfileHistoryKey('profile_dad'));
    localStorage.removeItem(getProfileWatchlistKey('profile_dad'));
  } catch {
    // Ignore storage errors
  }

  return initial;
}

function loadActiveProfileIdForScope(uid?: string | null): string {
  try {
    if (uid) {
      const scoped = localStorage.getItem(getActiveProfileStorageKey(uid));
      if (scoped && scoped !== 'profile_dad') return scoped;
    }
    const legacy = localStorage.getItem(LS_ACTIVE_PROFILE_LEGACY);
    if (legacy && legacy !== 'profile_dad') return legacy;
  } catch {
    // Ignore
  }
  return 'profile_main';
}

function loadSyncedIds(uid: string): Set<string> | null {
  try {
    const raw = localStorage.getItem(getSyncedIdsStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return null;
  }
}

function saveSyncedIds(uid: string, ids: string[]): void {
  try {
    localStorage.setItem(getSyncedIdsStorageKey(uid), JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

function sortProfiles(list: FamilyProfile[]): FamilyProfile[] {
  return [...list].sort((a, b) => {
    const aMain = Boolean(a.isMain || a.id === 'profile_main');
    const bMain = Boolean(b.isMain || b.id === 'profile_main');
    if (aMain && !bMain) return -1;
    if (!aMain && bMain) return 1;
    return (a.createdAt || 0) - (b.createdAt || 0);
  });
}

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAccount();
  const activeUid = user?.uid || null;
  const canCloudSync = Boolean(user?.uid && user.emailVerified);

  const [profiles, setProfiles] = useState<FamilyProfile[]>(() => loadProfilesForScope(null));
  const [activeProfileId, setActiveProfileId] = useState<string>(() => loadActiveProfileIdForScope(null));
  const [cloudHydrated, setCloudHydrated] = useState(false);

  const profilesRef = useRef<FamilyProfile[]>(profiles);
  profilesRef.current = profiles;

  const activeProfileIdRef = useRef<string>(activeProfileId);
  activeProfileIdRef.current = activeProfileId;

  const userPhotoUrlRef = useRef<string | undefined>(user?.photoUrl);
  userPhotoUrlRef.current = user?.photoUrl;

  const commitProfiles = useCallback(
    (next: FamilyProfile[]) => {
      profilesRef.current = next;
      setProfiles(next);
      saveProfilesToStorage(activeUid, next);
    },
    [activeUid]
  );

  const handleSetActiveProfile = useCallback(
    (profileId: string) => {
      activeProfileIdRef.current = profileId;
      setActiveProfileId(profileId);
      try {
        localStorage.setItem(getActiveProfileStorageKey(activeUid), profileId);
        localStorage.setItem(LS_ACTIVE_PROFILE_LEGACY, profileId);
      } catch {
        // Ignore
      }
    },
    [activeUid]
  );

  // Switch local scope when account changes
  useEffect(() => {
    const scopedProfiles = loadProfilesForScope(activeUid);
    profilesRef.current = scopedProfiles;
    setProfiles(scopedProfiles);

    const savedId = loadActiveProfileIdForScope(activeUid);
    const resolvedId = scopedProfiles.some((p) => p.id === savedId)
      ? savedId
      : scopedProfiles[0]?.id || 'profile_main';
    activeProfileIdRef.current = resolvedId;
    setActiveProfileId(resolvedId);
    setCloudHydrated(false);
  }, [activeUid]);

  // Clean up any lingering activeProfileId pointing to profile_dad
  useEffect(() => {
    if (activeProfileId === 'profile_dad') {
      handleSetActiveProfile('profile_main');
    }
  }, [activeProfileId, handleSetActiveProfile]);

  // Real-time cross-device sync of family profiles & avatars for verified users
  useEffect(() => {
    if (!canCloudSync || !user?.uid) {
      setCloudHydrated(false);
      return;
    }

    const uid = user.uid;
    let reconciled = false;
    const profilesQuery = query(
      collection(db, 'users', uid, 'profiles'),
      where('ownerId', '==', uid),
      limit(10)
    );

    const unsubscribe = onSnapshot(
      profilesQuery,
      (snap) => {
        const cloudProfiles = sortProfiles(
          snap.docs.map((d) => mapFamilyProfileDoc(d.id, d.data() as Record<string, unknown>))
        );

        if (!reconciled) {
          reconciled = true;
          const localProfiles = loadProfilesForScope(uid);
          const accountPhoto = sanitizeAvatarUrl(userPhotoUrlRef.current) || undefined;

          if (cloudProfiles.length === 0) {
            const seedList = sortProfiles(localProfiles)
              .slice(0, MAX_FAMILY_PROFILES)
              .map((p) => {
                const isMain = Boolean(p.isMain || p.id === 'profile_main');
                const sanitized =
                  sanitizeAvatarUrl(p.avatarUrl) || (isMain ? accountPhoto : undefined) || undefined;
                return {
                  ...p,
                  isMain,
                  avatarUrl: sanitized,
                };
              });

            profilesRef.current = seedList;
            setProfiles(seedList);
            saveProfilesToStorage(uid, seedList);
            saveSyncedIds(
              uid,
              seedList.map((p) => p.id)
            );
            setCloudHydrated(true);

            void Promise.all(
              seedList.map((p) => saveFamilyProfileToFirestore(uid, p).catch(() => undefined))
            );
            return;
          }

          const lastSyncedIds = loadSyncedIds(uid);
          const localById = new Map(localProfiles.map((p) => [p.id, p]));
          const cloudById = new Set(cloudProfiles.map((p) => p.id));
          const toUploadToCloud: FamilyProfile[] = [];

          const merged: FamilyProfile[] = cloudProfiles.slice(0, MAX_FAMILY_PROFILES).map((cp) => {
            const lp = localById.get(cp.id);
            const isMain = Boolean(cp.isMain || cp.id === 'profile_main');
            const localSanitized =
              lp?.avatarUrl && isValidImageUrl(lp.avatarUrl)
                ? sanitizeAvatarUrl(lp.avatarUrl) || undefined
                : undefined;

            const resolvedAvatar =
              cp.avatarUrl || localSanitized || (isMain ? accountPhoto : undefined) || undefined;

            const mergedProfile: FamilyProfile = {
              ...cp,
              isMain,
              avatarUrl: resolvedAvatar,
            };

            if (!cp.avatarUrl && resolvedAvatar) {
              toUploadToCloud.push(mergedProfile);
              if (isMain && !accountPhoto) {
                void updateFirebasePhotoUrl(uid, resolvedAvatar).catch(() => undefined);
              }
            }
            return mergedProfile;
          });

          // Rescue any extra family profiles created locally offline or before sync worked
          const unsyncedExtras = localProfiles.filter(
            (lp) =>
              !cloudById.has(lp.id) &&
              lp.id !== 'profile_main' &&
              lp.id !== 'profile_dad' &&
              !lastSyncedIds?.has(lp.id)
          );

          for (const extra of unsyncedExtras) {
            if (merged.length >= MAX_FAMILY_PROFILES) break;
            const prepared: FamilyProfile = {
              ...extra,
              isMain: false,
              avatarUrl: sanitizeAvatarUrl(extra.avatarUrl) || undefined,
            };
            merged.push(prepared);
            toUploadToCloud.push(prepared);
          }

          const finalSorted = sortProfiles(merged).slice(0, MAX_FAMILY_PROFILES);
          profilesRef.current = finalSorted;
          setProfiles(finalSorted);
          saveProfilesToStorage(uid, finalSorted);
          saveSyncedIds(
            uid,
            finalSorted.map((p) => p.id)
          );

          if (!finalSorted.some((p) => p.id === activeProfileIdRef.current)) {
            const fallbackId = finalSorted[0]?.id || 'profile_main';
            activeProfileIdRef.current = fallbackId;
            setActiveProfileId(fallbackId);
            try {
              localStorage.setItem(getActiveProfileStorageKey(uid), fallbackId);
              localStorage.setItem(LS_ACTIVE_PROFILE_LEGACY, fallbackId);
            } catch {
              // Ignore
            }
          }

          setCloudHydrated(true);

          if (toUploadToCloud.length > 0) {
            void Promise.all(
              toUploadToCloud.map((p) => saveFamilyProfileToFirestore(uid, p).catch(() => undefined))
            );
          }
          return;
        }

        // Subsequent live snapshots from Firestore
        const next =
          cloudProfiles.length > 0
            ? cloudProfiles.slice(0, MAX_FAMILY_PROFILES)
            : createDefaultProfiles(user.displayName);

        profilesRef.current = next;
        setProfiles(next);
        saveProfilesToStorage(uid, next);
        saveSyncedIds(
          uid,
          next.map((p) => p.id)
        );

        if (!next.some((p) => p.id === activeProfileIdRef.current)) {
          const fallbackId = next[0]?.id || 'profile_main';
          activeProfileIdRef.current = fallbackId;
          setActiveProfileId(fallbackId);
          try {
            localStorage.setItem(getActiveProfileStorageKey(uid), fallbackId);
            localStorage.setItem(LS_ACTIVE_PROFILE_LEGACY, fallbackId);
          } catch {
            // Ignore
          }
        }
      },
      (error) => {
        setCloudHydrated(true);
        try {
          handleFirestoreError(error, OperationType.LIST, `users/${uid}/profiles`);
        } catch {
          // Non-fatal fallback: retain local profiles if offline or transient error
        }
      }
    );

    return () => {
      unsubscribe();
    };
  }, [canCloudSync, user?.displayName, user?.uid]);

  // Keep main profile synced with account displayName / photoUrl if still default or empty
  useEffect(() => {
    if (!user) return;
    if (canCloudSync && !cloudHydrated) return;

    const current = profilesRef.current;
    const main = current.find((p) => p.isMain || p.id === 'profile_main');
    if (!main) return;

    const accountPhoto = sanitizeAvatarUrl(user.photoUrl) || undefined;
    const shouldRename =
      Boolean(user.displayName) && (main.name === 'Main' || main.name === 'Mum');
    const shouldAttachPhoto = !main.avatarUrl && Boolean(accountPhoto);

    if (!shouldRename && !shouldAttachPhoto) return;

    const updatedMain: FamilyProfile = {
      ...main,
      name: shouldRename && user.displayName ? user.displayName.slice(0, 24) : main.name,
      avatarUrl: shouldAttachPhoto ? accountPhoto : main.avatarUrl,
    };

    const next = current.map((p) => (p.id === main.id ? updatedMain : p));
    commitProfiles(next);

    if (canCloudSync && user.uid) {
      void saveFamilyProfileToFirestore(user.uid, updatedMain).catch(() => undefined);
    }
  }, [canCloudSync, cloudHydrated, commitProfiles, user]);

  // Add profile (up to 5 max)
  const addProfile = useCallback(
    (
      name: string,
      avatarColor: string,
      avatarIcon: string,
      avatarUrl?: string
    ): FamilyProfile | null => {
      const current = profilesRef.current;
      if (current.length >= MAX_FAMILY_PROFILES) {
        return null;
      }
      const trimmed = name.trim().slice(0, 24) || `Profile ${current.length + 1}`;
      const cleanAvatar = sanitizeAvatarUrl(avatarUrl) || undefined;
      const newProfile: FamilyProfile = {
        id: `profile_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        name: trimmed,
        avatarColor: avatarColor || PROFILE_COLORS[current.length % PROFILE_COLORS.length],
        avatarIcon: avatarIcon || 'smile',
        avatarUrl: cleanAvatar,
        preferences: {
          favoriteGenres: [],
          autoplayNextEpisode: true,
          defaultSubtitles: 'off',
        },
        createdAt: Date.now(),
      };

      const next = [...current, newProfile];
      commitProfiles(next);

      if (canCloudSync && user?.uid) {
        saveSyncedIds(
          user.uid,
          next.map((p) => p.id)
        );
        void saveFamilyProfileToFirestore(user.uid, newProfile).catch(() => undefined);
      }
      return newProfile;
    },
    [canCloudSync, commitProfiles, user?.uid]
  );

  // Update profile
  const updateProfile = useCallback(
    (
      id: string,
      updates: Partial<Pick<FamilyProfile, 'name' | 'avatarColor' | 'avatarIcon' | 'avatarUrl' | 'preferences'>>
    ) => {
      const current = profilesRef.current;
      let updatedForCloud: FamilyProfile | null = null;
      const next = current.map((p) => {
        if (p.id !== id) return p;
        const nextAvatarUrl =
          'avatarUrl' in updates ? sanitizeAvatarUrl(updates.avatarUrl) || undefined : p.avatarUrl;
        const updated: FamilyProfile = {
          ...p,
          name: updates.name !== undefined ? updates.name.trim().slice(0, 24) || p.name : p.name,
          avatarColor: updates.avatarColor ?? p.avatarColor,
          avatarIcon: updates.avatarIcon ?? p.avatarIcon,
          avatarUrl: nextAvatarUrl,
          preferences:
            updates.preferences !== undefined
              ? {
                  ...(p.preferences || {
                    favoriteGenres: [],
                    autoplayNextEpisode: true,
                    defaultSubtitles: 'off',
                  }),
                  ...updates.preferences,
                }
              : p.preferences,
        };
        updatedForCloud = updated;
        return updated;
      });

      if (!updatedForCloud) return;
      commitProfiles(next);

      if (canCloudSync && user?.uid) {
        void saveFamilyProfileToFirestore(user.uid, updatedForCloud).catch(() => undefined);
      }
    },
    [canCloudSync, commitProfiles, user?.uid]
  );

  // Delete profile
  const deleteProfile = useCallback(
    (id: string) => {
      const current = profilesRef.current;
      if (current.length <= 1) return; // Cannot delete last profile
      const toDelete = current.find((p) => p.id === id);
      if (!toDelete || toDelete.isMain || toDelete.id === 'profile_main') return; // Cannot delete main profile

      const next = current.filter((p) => p.id !== id);
      commitProfiles(next);

      try {
        localStorage.removeItem(getProfileHistoryKey(id));
        localStorage.removeItem(getProfileWatchlistKey(id));
      } catch {
        // Ignore
      }

      if (activeProfileIdRef.current === id) {
        const fallbackId = next[0]?.id || 'profile_main';
        handleSetActiveProfile(fallbackId);
      }

      if (canCloudSync && user?.uid) {
        saveSyncedIds(
          user.uid,
          next.map((p) => p.id)
        );
        void deleteFamilyProfileFromFirestore(user.uid, id).catch(() => undefined);
      }
    },
    [canCloudSync, commitProfiles, handleSetActiveProfile, user?.uid]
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
