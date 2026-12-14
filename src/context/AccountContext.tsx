import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  changeAccountPassword,
  loginAccount,
  registerAccount,
  updateAccountProfile,
} from '../services/account';
import type { AccountUser } from '../types/account';

export type AuthModalMode = 'login' | 'register';

interface AccountContextValue {
  user: AccountUser | null;
  token: string | null;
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
  logout: () => void;
  clearExpiredSession: () => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  // Keep Bearer token strictly in React memory (never persisted in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AccountUser | null>(null);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode | null>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);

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
      setAuthModalMode(null);
      return session.user;
    },
    []
  );

  const login = useCallback(async (input: { username: string; password: string }) => {
    const session = await loginAccount(input);
    setToken(session.token);
    setUser(session.user);
    setAuthModalMode(null);
    return session.user;
  }, []);

  const updateDisplayName = useCallback(
    async (displayName: string) => {
      if (!token) {
        throw new Error('Please sign in first.');
      }
      const res = await updateAccountProfile(token, { displayName });
      setUser(res.user);
      return res.user;
    },
    [token]
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!token) {
        throw new Error('Please sign in first.');
      }
      await changeAccountPassword(token, { currentPassword, newPassword });
    },
    [token]
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setIsAccountModalOpen(false);
  }, []);

  const clearExpiredSession = useCallback(() => {
    setToken(null);
    setUser(null);
    setIsAccountModalOpen(false);
  }, []);

  return (
    <AccountContext.Provider
      value={{
        user,
        token,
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
