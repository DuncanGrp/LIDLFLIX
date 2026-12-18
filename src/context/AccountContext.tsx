import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../firebase';
import {
  buildFallbackAccountUser,
  changeFirebaseUserPassword,
  ensureAccountUserProfiles,
  loginWithEmail,
  loginWithGooglePopup,
  logoutFirebaseUser,
  mapFirebaseAuthError,
  registerWithEmail,
  reloadCurrentUserAndEnsureProfiles,
  requestPasswordReset,
  resendVerificationForCurrentUser,
  updateFirebaseDisplayName,
  updateFirebasePhotoUrl,
} from '../services/firebaseAccount';
import type { AccountUser } from '../types/account';

export type AuthModalMode = 'login' | 'register';
export type AuthOriginKind = 'interactive' | 'restored' | null;
export type AccountModalTab = 'profile' | 'messages' | 'personalize' | 'security';

interface AccountContextValue {
  user: AccountUser | null;
  token: string | null;
  authOrigin: AuthOriginKind;
  authChecking: boolean;
  authModalMode: AuthModalMode | null;
  isAccountModalOpen: boolean;
  accountModalTab: AccountModalTab;
  setAccountModalTab: (tab: AccountModalTab) => void;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  openAccountModal: (tab?: AccountModalTab) => void;
  closeAccountModal: () => void;
  register: (input: {
    email: string;
    username: string;
    displayName?: string;
    password: string;
  }) => Promise<{ user: AccountUser; needsEmailVerification: boolean }>;
  login: (input: { email: string; password: string }) => Promise<AccountUser>;
  loginWithGoogle: () => Promise<AccountUser>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  checkEmailVerification: () => Promise<boolean>;
  updateDisplayName: (displayName: string) => Promise<AccountUser>;
  updatePhotoUrl: (photoUrl: string) => Promise<AccountUser>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  clearExpiredSession: () => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [authOrigin, setAuthOrigin] = useState<AuthOriginKind>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode | null>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState<AccountModalTab>('profile');

  const interactiveAuthRef = useRef(false);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;

      if (!firebaseUser) {
        setUser(null);
        setAuthOrigin(null);
        setAuthChecking(false);
        return;
      }

      const origin: AuthOriginKind = interactiveAuthRef.current ? 'interactive' : 'restored';
      interactiveAuthRef.current = false;

      try {
        const profile = await ensureAccountUserProfiles(firebaseUser);
        if (!active) return;
        setUser(profile);
        setAuthOrigin((prev) => prev || origin);
      } catch {
        if (!active) return;
        setUser(buildFallbackAccountUser(firebaseUser));
        setAuthOrigin((prev) => prev || origin);
      } finally {
        if (active) {
          setAuthChecking(false);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const openAuthModal = useCallback((mode: AuthModalMode = 'login') => {
    setIsAccountModalOpen(false);
    setAuthModalMode(mode);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalMode(null);
  }, []);

  const openAccountModal = useCallback((tab?: AccountModalTab) => {
    setAuthModalMode(null);
    setAccountModalTab(tab ?? 'profile');
    setIsAccountModalOpen(true);
  }, []);

  const closeAccountModal = useCallback(() => {
    setIsAccountModalOpen(false);
  }, []);

  const register = useCallback(
    async (input: {
      email: string;
      username: string;
      displayName?: string;
      password: string;
    }) => {
      interactiveAuthRef.current = true;
      try {
        const result = await registerWithEmail(input);
        setUser(result.user);
        setAuthOrigin('interactive');
        if (!result.needsEmailVerification) {
          setAuthModalMode(null);
        }
        return result;
      } catch (err) {
        interactiveAuthRef.current = false;
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    []
  );

  const login = useCallback(async (input: { email: string; password: string }) => {
    interactiveAuthRef.current = true;
    try {
      const accountUser = await loginWithEmail(input);
      setUser(accountUser);
      setAuthOrigin('interactive');
      if (accountUser.emailVerified) {
        setAuthModalMode(null);
      }
      return accountUser;
    } catch (err) {
      interactiveAuthRef.current = false;
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    interactiveAuthRef.current = true;
    try {
      const accountUser = await loginWithGooglePopup();
      setUser(accountUser);
      setAuthOrigin('interactive');
      setAuthModalMode(null);
      return accountUser;
    } catch (err) {
      interactiveAuthRef.current = false;
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await requestPasswordReset(email);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    try {
      await resendVerificationForCurrentUser();
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const checkEmailVerification = useCallback(async () => {
    try {
      const updated = await reloadCurrentUserAndEnsureProfiles();
      if (updated) {
        setUser(updated);
        if (updated.emailVerified) {
          setAuthModalMode(null);
        }
        return updated.emailVerified;
      }
      return false;
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const updateDisplayName = useCallback(
    async (displayName: string) => {
      if (!user) {
        throw new Error('Please sign in first.');
      }
      const nextName = await updateFirebaseDisplayName(user.uid, displayName);
      const updatedUser: AccountUser = {
        ...user,
        displayName: nextName,
        updatedAtMs: Date.now(),
      };
      setUser(updatedUser);
      return updatedUser;
    },
    [user]
  );

  const updatePhotoUrl = useCallback(
    async (photoUrl: string) => {
      if (!user) {
        throw new Error('Please sign in first.');
      }
      const nextPhoto = await updateFirebasePhotoUrl(user.uid, photoUrl);
      const updatedUser: AccountUser = {
        ...user,
        photoUrl: nextPhoto || undefined,
        updatedAtMs: Date.now(),
      };
      setUser(updatedUser);
      return updatedUser;
    },
    [user]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!user) {
        throw new Error('Please sign in first.');
      }
      try {
        await changeFirebaseUserPassword(currentPassword, newPassword);
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err));
      }
    },
    [user]
  );

  const logout = useCallback(async () => {
    try {
      await logoutFirebaseUser();
    } catch {
      // Clear local state cleanly
    }
    setUser(null);
    setAuthOrigin(null);
    setIsAccountModalOpen(false);
    setAuthModalMode(null);
  }, []);

  const refreshSession = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    try {
      const updated = await reloadCurrentUserAndEnsureProfiles();
      if (updated) {
        setUser(updated);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const clearExpiredSession = useCallback(() => {
    setUser(null);
    setAuthOrigin(null);
    setIsAccountModalOpen(false);
  }, []);

  return (
    <AccountContext.Provider
      value={{
        user,
        token: null,
        authOrigin,
        authChecking,
        authModalMode,
        isAccountModalOpen,
        accountModalTab,
        setAccountModalTab,
        openAuthModal,
        closeAuthModal,
        openAccountModal,
        closeAccountModal,
        register,
        login,
        loginWithGoogle,
        sendPasswordReset,
        resendVerificationEmail,
        checkEmailVerification,
        updateDisplayName,
        updatePhotoUrl,
        changePassword,
        logout,
        refreshSession,
        clearExpiredSession,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount(): AccountContextValue {
  const ctx = useContext(AccountContext);
  if (!ctx) {
    throw new Error('useAccount must be used within an AccountProvider');
  }
  return ctx;
}
