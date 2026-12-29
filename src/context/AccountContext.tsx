import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '../firebase';
import {
  approveEmailLinkHandoffOnPhone,
  buildFallbackAccountUser,
  changeFirebaseUserPassword,
  clearStoredEmailLinkAddress,
  completeEmailSignInLink,
  completeEmailSignInWithOobCode,
  ensureAccountUserProfiles,
  fetchAccountProfileFromServer,
  isCurrentUrlEmailSignInLink,
  isValidEmailLinkHandoffId,
  loginWithEmail,
  loginWithGooglePopup,
  logoutFirebaseUser,
  mapFirebaseAuthError,
  markFirebaseDay1BlessingSeen,
  parseIncomingEmailLinkInfo,
  readPendingEmailLinkRequest,
  registerWithAccessKeyAccount,
  registerWithEmail,
  reloadCurrentUserAndEnsureProfiles,
  requestEmailSignInLink,
  requestPasswordReset,
  resendVerificationForCurrentUser,
  sanitizeAvatarUrl,
  sanitizeDisplayName,
  setFirebaseUserPassword,
  subscribeToEmailLinkHandoff,
  updateFirebaseDisplayName,
  updateFirebasePhotoUrl,
  updateFirebaseThemePreference,
  type PendingEmailLinkRequest,
} from '../services/firebaseAccount';
import {
  isUserAccessPassActive,
  mapUserAccessPassDoc,
  redeemAccessKeyForCurrentUser,
} from '../services/firebaseAdmin';
import type { AccountThemeId, AccountUser } from '../types/account';
import type { UserAccessPass } from '../types/admin';

export type AuthModalMode = 'login' | 'register' | 'key';
export type AuthOriginKind = 'interactive' | 'restored' | null;
export type AccountModalTab = 'profile' | 'messages' | 'personalize' | 'refer' | 'security';

interface AccountContextValue {
  user: AccountUser | null;
  token: string | null;
  authOrigin: AuthOriginKind;
  authChecking: boolean;
  accessPass: UserAccessPass | null;
  accessChecking: boolean;
  hasActiveAccessKey: boolean;
  redeemAccessKey: (keyCode: string) => Promise<UserAccessPass>;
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
  registerWithAccessKey: (input: {
    accessKey: string;
    username: string;
    displayName?: string;
    password: string;
  }) => Promise<{ user: AccountUser; pass: UserAccessPass }>;
  login: (input: { email: string; password: string }) => Promise<AccountUser>;
  loginWithGoogle: () => Promise<AccountUser>;
  sendEmailSignInLink: (email: string) => Promise<void>;
  pendingEmailLink: PendingEmailLinkRequest | null;
  cancelPendingEmailLink: () => void;
  emailLinkState:
    | 'idle'
    | 'completing'
    | 'needs_email'
    | 'cross_device_approve'
    | 'cross_device_approved'
    | 'error';
  emailLinkError: string;
  incomingCrossDeviceEmailLink: {
    handoffId: string;
    deviceLabel: string;
    oobCode: string;
  } | null;
  approveCrossDeviceEmailLink: () => Promise<void>;
  switchEmailLinkToThisDevice: () => void;
  completeEmailLinkSignIn: (email: string) => Promise<AccountUser>;
  dismissEmailLinkPrompt: () => void;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  checkEmailVerification: () => Promise<boolean>;
  updateDisplayName: (displayName: string) => Promise<AccountUser>;
  updatePhotoUrl: (photoUrl: string) => Promise<AccountUser>;
  updateThemePreference: (theme: AccountThemeId, options?: { markSeen?: boolean }) => Promise<void>;
  markDay1BlessingSeen: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  setPassword: (newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  clearExpiredSession: () => void;
}

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(null);
  const [authOrigin, setAuthOrigin] = useState<AuthOriginKind>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [accessPass, setAccessPass] = useState<UserAccessPass | null>(null);
  const [accessChecking, setAccessChecking] = useState(false);
  const [clockTick, setClockTick] = useState(() => Date.now());
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode | null>(null);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountModalTab, setAccountModalTab] = useState<AccountModalTab>('profile');
  const [pendingEmailLink, setPendingEmailLink] = useState<PendingEmailLinkRequest | null>(() =>
    isCurrentUrlEmailSignInLink() ? null : readPendingEmailLinkRequest()
  );
  const [incomingCrossDeviceEmailLink, setIncomingCrossDeviceEmailLink] = useState<{
    handoffId: string;
    deviceLabel: string;
    oobCode: string;
  } | null>(null);
  const [emailLinkState, setEmailLinkState] = useState<
    | 'idle'
    | 'completing'
    | 'needs_email'
    | 'cross_device_approve'
    | 'cross_device_approved'
    | 'error'
  >(() => (isCurrentUrlEmailSignInLink() ? 'completing' : 'idle'));
  const [emailLinkError, setEmailLinkError] = useState('');

  const interactiveAuthRef = useRef(false);
  const keyRegistrationInProgressRef = useRef(false);
  const emailLinkHandledRef = useRef(false);
  const consumedHandoffIdRef = useRef<string | null>(null);

  // Detect and handle incoming Firebase passwordless email sign-in links on startup
  useEffect(() => {
    if (emailLinkHandledRef.current) return;
    if (!isCurrentUrlEmailSignInLink()) return;
    emailLinkHandledRef.current = true;

    const info = parseIncomingEmailLinkInfo();
    const pending = readPendingEmailLinkRequest();

    // Case 1: Opened on the SAME device that requested the link -> auto sign in immediately
    if (pending?.email && (!info?.handoffId || pending.handoffId === info.handoffId)) {
      setEmailLinkState('completing');
      setEmailLinkError('');
      interactiveAuthRef.current = true;

      void completeEmailSignInLink(pending.email)
        .then((accountUser) => {
          setUser(accountUser);
          setAuthOrigin('interactive');
          setAuthModalMode(null);
          setPendingEmailLink(null);
          setEmailLinkState('idle');
        })
        .catch((err) => {
          interactiveAuthRef.current = false;
          setEmailLinkError(mapFirebaseAuthError(err));
          setEmailLinkState('error');
        });
      return;
    }

    // Case 2: Opened on ANOTHER device (e.g., user tapped email link on their phone) -> offer 1-tap approval to log in the requesting device!
    if (info?.handoffId && info.oobCode) {
      setIncomingCrossDeviceEmailLink({
        handoffId: info.handoffId,
        deviceLabel: info.deviceLabel,
        oobCode: info.oobCode,
      });
      setEmailLinkState('cross_device_approve');
      setEmailLinkError('');
      return;
    }

    // Case 3: Plain email link opened on another browser -> ask user to confirm email once
    setEmailLinkState('needs_email');
  }, []);

  // Waiting device listener: when a signed-in phone approves the email link, auto-login THIS device immediately!
  useEffect(() => {
    if (user || !pendingEmailLink || !isValidEmailLinkHandoffId(pendingEmailLink.handoffId)) {
      return;
    }
    const { handoffId, email } = pendingEmailLink;
    const unsubscribe = subscribeToEmailLinkHandoff(
      handoffId,
      (oobCode) => {
        if (consumedHandoffIdRef.current === handoffId) return;
        consumedHandoffIdRef.current = handoffId;
        setEmailLinkState('completing');
        setEmailLinkError('');
        interactiveAuthRef.current = true;

        void completeEmailSignInWithOobCode(email, oobCode, handoffId)
          .then((accountUser) => {
            setUser(accountUser);
            setAuthOrigin('interactive');
            setAuthModalMode(null);
            setPendingEmailLink(null);
            setEmailLinkState('idle');
          })
          .catch((err) => {
            interactiveAuthRef.current = false;
            setPendingEmailLink(null);
            clearStoredEmailLinkAddress();
            setEmailLinkError(mapFirebaseAuthError(err));
            setEmailLinkState('error');
          });
      },
      () => {
        // Ignore transient offline listener errors
      }
    );

    return () => unsubscribe();
  }, [pendingEmailLink, user]);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!active) return;
      if (keyRegistrationInProgressRef.current) return;

      if (!firebaseUser) {
        setUser(null);
        setAuthOrigin(null);
        setAccessPass(null);
        setAccessChecking(false);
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

  useEffect(() => {
    const uid = user?.uid;
    const isVerified = Boolean(user?.emailVerified);
    if (!uid || !isVerified) {
      setAccessPass(null);
      setAccessChecking(false);
      return;
    }

    setAccessChecking(true);
    const unsubscribe = onSnapshot(
      doc(db, 'userAccess', uid),
      (snap) => {
        if (snap.exists()) {
          setAccessPass(mapUserAccessPassDoc(snap.id, snap.data() as Record<string, unknown>));
        } else {
          setAccessPass(null);
        }
        setAccessChecking(false);
      },
      () => {
        setAccessChecking(false);
      }
    );

    return () => unsubscribe();
  }, [user?.emailVerified, user?.uid]);

  useEffect(() => {
    const uid = user?.uid;
    const isVerified = Boolean(user?.emailVerified);
    if (!uid || !isVerified) return;

    let active = true;
    let lastServerSyncMs = 0;

    const applyServerProfile = (
      data: Partial<Record<string, unknown>>
    ) => {
      setUser((prev) => {
        if (!prev || prev.uid !== uid) return prev;
        const nextDisplayName =
          typeof data.displayName === 'string' && data.displayName.trim()
            ? sanitizeDisplayName(data.displayName, prev.displayName)
            : prev.displayName;
        const nextPhotoUrl =
          typeof data.photoUrl === 'string'
            ? sanitizeAvatarUrl(data.photoUrl) || undefined
            : prev.photoUrl;
        const nextVerified =
          typeof data.verified === 'boolean' ? data.verified : prev.verified;
        const nextSuspended =
          typeof data.suspended === 'boolean' ? data.suspended : prev.suspended;
        const nextDay1Blessed = Boolean(data.day1Blessed);
        const nextWinterBlessed = Boolean(data.winterBlessed);
        const nextLgbtqBlessed = Boolean(data.lgbtqBlessed);
        const nextActiveTheme: AccountThemeId =
          nextLgbtqBlessed && data.activeTheme === 'lgbtq'
            ? 'lgbtq'
            : nextWinterBlessed && data.activeTheme === 'winter'
              ? 'winter'
              : nextDay1Blessed && data.activeTheme === 'day1'
                ? 'day1'
                : 'default';
        const nextBlessingSeen = Boolean(data.day1BlessingSeen);

        if (
          nextDisplayName === prev.displayName &&
          nextPhotoUrl === prev.photoUrl &&
          nextVerified === prev.verified &&
          nextSuspended === prev.suspended &&
          nextDay1Blessed === Boolean(prev.day1Blessed) &&
          nextWinterBlessed === Boolean(prev.winterBlessed) &&
          nextLgbtqBlessed === Boolean(prev.lgbtqBlessed) &&
          nextActiveTheme === (prev.activeTheme || 'default') &&
          nextBlessingSeen === Boolean(prev.day1BlessingSeen)
        ) {
          return prev;
        }

        return {
          ...prev,
          displayName: nextDisplayName,
          photoUrl: nextPhotoUrl,
          verified: nextVerified,
          suspended: nextSuspended,
          day1Blessed: nextDay1Blessed,
          winterBlessed: nextWinterBlessed,
          lgbtqBlessed: nextLgbtqBlessed,
          activeTheme: nextActiveTheme,
          day1BlessingSeen: nextBlessingSeen,
          updatedAtMs: Date.now(),
        };
      });
    };

    const syncFromServer = async (force = false) => {
      const now = Date.now();
      if (!force && now - lastServerSyncMs < 5000) return;
      lastServerSyncMs = now;
      try {
        const remote = await fetchAccountProfileFromServer(uid);
        if (!active || !remote) return;
        applyServerProfile(remote);
      } catch {
        // Non-fatal: keep current state while offline or reconnecting
      }
    };

    const unsubscribe = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        applyServerProfile(snap.data() as Record<string, unknown>);
      },
      () => {
        // Non-fatal: keep cached session profile if listener encounters a transient error
      }
    );

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncFromServer(false);
      }
    };
    const onOnline = () => {
      void syncFromServer(true);
    };
    const onFocus = () => {
      void syncFromServer(false);
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onFocus);

    return () => {
      active = false;
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onFocus);
    };
  }, [user?.emailVerified, user?.uid]);

  useEffect(() => {
    if (!accessPass || accessPass.isLifetime || accessPass.revoked || accessPass.expiresAtMs <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setClockTick(Date.now());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [accessPass]);

  const hasActiveAccessKey = useMemo(() => {
    if (!user?.emailVerified) return false;
    return isUserAccessPassActive(accessPass, Math.max(Date.now(), clockTick));
  }, [accessPass, clockTick, user?.emailVerified]);

  const redeemAccessKey = useCallback(
    async (keyCode: string): Promise<UserAccessPass> => {
      const pass = await redeemAccessKeyForCurrentUser(
        keyCode,
        user?.username || user?.displayName || ''
      );
      setAccessPass(pass);
      setClockTick(Date.now());
      return pass;
    },
    [user?.displayName, user?.username]
  );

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

  const registerWithAccessKey = useCallback(
    async (input: {
      accessKey: string;
      username: string;
      displayName?: string;
      password: string;
    }) => {
      interactiveAuthRef.current = true;
      keyRegistrationInProgressRef.current = true;
      try {
        const result = await registerWithAccessKeyAccount(input);
        setUser(result.user);
        setAccessPass(result.pass);
        setAccessChecking(false);
        setClockTick(Date.now());
        setAuthOrigin('interactive');
        setAuthModalMode(null);
        return result;
      } catch (err) {
        interactiveAuthRef.current = false;
        throw new Error(mapFirebaseAuthError(err));
      } finally {
        keyRegistrationInProgressRef.current = false;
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

  const sendEmailSignInLink = useCallback(async (email: string) => {
    try {
      const pending = await requestEmailSignInLink(email);
      consumedHandoffIdRef.current = null;
      setPendingEmailLink(pending);
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err));
    }
  }, []);

  const cancelPendingEmailLink = useCallback(() => {
    clearStoredEmailLinkAddress();
    setPendingEmailLink(null);
  }, []);

  const approveCrossDeviceEmailLink = useCallback(async () => {
    if (!incomingCrossDeviceEmailLink) {
      throw new Error('No pending cross-device sign-in link was found.');
    }
    setEmailLinkError('');
    try {
      await approveEmailLinkHandoffOnPhone({
        handoffId: incomingCrossDeviceEmailLink.handoffId,
        oobCode: incomingCrossDeviceEmailLink.oobCode,
      });
      setEmailLinkState('cross_device_approved');
    } catch (err) {
      const msg = mapFirebaseAuthError(err);
      setEmailLinkError(msg);
      throw new Error(msg);
    }
  }, [incomingCrossDeviceEmailLink]);

  const switchEmailLinkToThisDevice = useCallback(() => {
    setEmailLinkError('');
    setEmailLinkState('needs_email');
  }, []);

  const completeEmailLinkSignIn = useCallback(async (email: string) => {
    interactiveAuthRef.current = true;
    setEmailLinkState('completing');
    setEmailLinkError('');
    try {
      const accountUser = await completeEmailSignInLink(email);
      setUser(accountUser);
      setAuthOrigin('interactive');
      setAuthModalMode(null);
      setPendingEmailLink(null);
      setIncomingCrossDeviceEmailLink(null);
      setEmailLinkState('idle');
      return accountUser;
    } catch (err) {
      interactiveAuthRef.current = false;
      const msg = mapFirebaseAuthError(err);
      setEmailLinkError(msg);
      setEmailLinkState('needs_email');
      throw new Error(msg);
    }
  }, []);

  const dismissEmailLinkPrompt = useCallback(() => {
    clearStoredEmailLinkAddress();
    setPendingEmailLink(null);
    setIncomingCrossDeviceEmailLink(null);
    setEmailLinkState('idle');
    setEmailLinkError('');
    try {
      const cleanUrl = `${window.location.origin}${window.location.pathname || '/'}#/browse`;
      window.history.replaceState(null, '', cleanUrl);
    } catch {
      // Non-fatal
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

  const updateThemePreference = useCallback(
    async (theme: AccountThemeId, options?: { markSeen?: boolean }) => {
      if (!user) {
        throw new Error('Please sign in first.');
      }
      if (!user.day1Blessed && theme === 'day1') {
        throw new Error('Day 1 theme is reserved for blessed accounts.');
      }
      if (!user.winterBlessed && theme === 'winter') {
        throw new Error('Winter theme is reserved for accounts blessed by Admin.');
      }
      if (!user.lgbtqBlessed && theme === 'lgbtq') {
        throw new Error('Grant theme is reserved for accounts blessed by Admin.');
      }
      const res = await updateFirebaseThemePreference(user.uid, theme, options);
      setUser((prev) =>
        prev && prev.uid === user.uid
          ? {
              ...prev,
              activeTheme: res.activeTheme,
              day1BlessingSeen: res.day1BlessingSeen ?? prev.day1BlessingSeen,
              updatedAtMs: Date.now(),
            }
          : prev
      );
    },
    [user]
  );

  const markDay1BlessingSeen = useCallback(async () => {
    if (!user) return;
    setUser((prev) =>
      prev && prev.uid === user.uid
        ? { ...prev, day1BlessingSeen: true, updatedAtMs: Date.now() }
        : prev
    );
    try {
      await markFirebaseDay1BlessingSeen(user.uid);
    } catch {
      // Non-fatal
    }
  }, [user]);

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
      setUser((prev) =>
        prev && prev.uid === user.uid ? { ...prev, hasPassword: true, updatedAtMs: Date.now() } : prev
      );
    },
    [user]
  );

  const setPassword = useCallback(
    async (newPassword: string) => {
      if (!user) {
        throw new Error('Please sign in first.');
      }
      try {
        await setFirebaseUserPassword(newPassword);
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err));
      }
      setUser((prev) =>
        prev && prev.uid === user.uid ? { ...prev, hasPassword: true, updatedAtMs: Date.now() } : prev
      );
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
    setAccessPass(null);
    setAccessChecking(false);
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
    setAccessPass(null);
    setAccessChecking(false);
    setIsAccountModalOpen(false);
  }, []);

  return (
    <AccountContext.Provider
      value={{
        user,
        token: null,
        authOrigin,
        authChecking,
        accessPass,
        accessChecking,
        hasActiveAccessKey,
        redeemAccessKey,
        authModalMode,
        isAccountModalOpen,
        accountModalTab,
        setAccountModalTab,
        openAuthModal,
        closeAuthModal,
        openAccountModal,
        closeAccountModal,
        register,
        registerWithAccessKey,
        login,
        loginWithGoogle,
        sendEmailSignInLink,
        pendingEmailLink,
        cancelPendingEmailLink,
        emailLinkState,
        emailLinkError,
        incomingCrossDeviceEmailLink,
        approveCrossDeviceEmailLink,
        switchEmailLinkToThisDevice,
        completeEmailLinkSignIn,
        dismissEmailLinkPrompt,
        sendPasswordReset,
        resendVerificationEmail,
        checkEmailVerification,
        updateDisplayName,
        updatePhotoUrl,
        updateThemePreference,
        markDay1BlessingSeen,
        changePassword,
        setPassword,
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
