import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  changeAccountPassword,
  fetchAuthSession,
  loginAccount,
  logoutAccount,
  registerAccount,
  updateAccountProfile,
} from '../services/account';
import type { AccountUser } from '../types/account';

export type AuthModalMode = 'login' | 'register';
export type AuthOriginKind = 'interactive' | 'restored' | null;

interface AccountContextValue {
  user: AccountUser | null;
  token: string | null;
  authOrigin: AuthOriginKind;
  authChecking: boolean;
  authModalMode: AuthModalMode | null;
  isAccountModalOpen: boolean;
  openAuthModal: (mode?: AuthModalMode) => void;
  closeAuthModal: () => void;
  openAccountModal: () => void;
  closeAccountModal: () => void;
  register: (input: {
    username: string;
    displayName?: string;
    password: string;
  }) => Promise<AccountUser>;
  login: (input: { username: string; password: string }) => Promise<AccountUser>;
  updateDisplayName: (displayName: string) => Promise<AccountUser>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  clearExpiredSession: () => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  // In-memory Bearer token acts as fallback alongside HttpOnly persistent cookie session
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [authOrigin, setAuthOrigin] = useState<AuthOriginKind>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode | null>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);

  // Restore persistent HttpOnly session cookie on initial page load
  useEffect(() => {
    let cancelled = false;
    fetchAuthSession()
      .then((res) => {
        if (cancelled) return;
        if (res.authenticated && res.user) {
          setUser((prev) => prev || res.user);
          setAuthOrigin((prev) => prev || 'restored');
        }
      })
      .catch(() => {
        // Non-fatal: continue in guest mode if server is temporarily unreachable
      })
      .finally(() => {
        if (!cancelled) {
          setAuthChecking(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const openAuthModal = useCallback((mode: AuthModalMode = 'login') => {
    setIsAccountModalOpen(false);
    setAuthModalMode(mode);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalMode(null);
  }, []);

  const openAccountModal = useCallback(() => {
    setAuthModalMode(null);
    setIsAccountModalOpen(true);
  }, []);

  const closeAccountModal = useCallback(() => {
    setIsAccountModalOpen(false);
  }, []);

  const register = useCallback(
    async (input: { username: string; displayName?: string; password: string }) => {
      const session = await registerAccount(input);
      setToken(session.token);
      setUser(session.user);
      setAuthOrigin('interactive');
      setAuthModalMode(null);
      return session.user;
    },
    []
  );

  const login = useCallback(async (input: { username: string; password: string }) => {
    const session = await loginAccount(input);
    setToken(session.token);
    setUser(session.user);
    setAuthOrigin('interactive');
    setAuthModalMode(null);
    return session.user;
  }, []);

  const updateDisplayName = useCallback(
    async (displayName: string) => {
      if (!user) {
        throw new Error('Please sign in first.');
      }
      const res = await updateAccountProfile(token, { displayName });
      setUser(res.user);
      return res.user;
    },
    [token, user]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!user) {
        throw new Error('Please sign in first.');
      }
      await changeAccountPassword(token, { currentPassword, newPassword });
    },
    [token, user]
  );

  const logout = useCallback(async () => {
    try {
      await logoutAccount();
    } catch {
      // Clear client state even if offline
    }
    setToken(null);
    setUser(null);
    setAuthOrigin(null);
    setIsAccountModalOpen(false);
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetchAuthSession();
      if (res.authenticated && res.user) {
        setUser(res.user);
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const clearExpiredSession = useCallback(() => {
    setToken(null);
    setUser(null);
    setAuthOrigin(null);
    setIsAccountModalOpen(false);
  }, []);

  return (
    <AccountContext.Provider
      value={{
        user,
        token,
        authOrigin,
        authChecking,
        authModalMode,
        isAccountModalOpen,
        openAuthModal,
        closeAuthModal,
        openAccountModal,
        closeAccountModal,
        register,
        login,
        updateDisplayName,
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
