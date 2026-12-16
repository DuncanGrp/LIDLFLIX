import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAccount } from './AccountContext';
import { sendPresenceHeartbeat, sendPresenceLeave } from '../services/firebaseAdmin';

export interface WatchingActivity {
  mediaType: 'movie' | 'tv';
  tmdbId?: number;
  customId?: string;
  title: string;
  partyCode?: string;
}

interface PresenceContextValue {
  setCurrentView: (view: string) => void;
  setWatchingActivity: (activity: WatchingActivity | null) => void;
}

const PresenceContext = createContext<PresenceContextValue | null>(null);

function getOrCreateSessionId(): string {
  try {
    const key = 'lidlflix_presence_sid';
    const existing = window.sessionStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sid_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(key, created);
    return created;
  } catch {
    return `sid_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function PresenceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAccount();
  const sessionIdRef = useRef<string>(getOrCreateSessionId());
  const [currentView, setCurrentView] = useState<string>('landing');
  const [watchingActivity, setWatchingActivity] = useState<WatchingActivity | null>(null);

  const emitHeartbeat = useCallback(() => {
    const sid = sessionIdRef.current;
    sendPresenceHeartbeat({
      sessionId: sid,
      displayName: user?.displayName || (user?.username ? `@${user.username}` : 'Guest Viewer'),
      isAuthenticated: Boolean(user),
      view: currentView,
      watchingTitle: watchingActivity?.title || '',
      mediaType: watchingActivity?.mediaType || '',
      tmdbId: watchingActivity?.tmdbId || 0,
      customId: watchingActivity?.customId || '',
      partyCode: watchingActivity?.partyCode || '',
    });
  }, [currentView, user, watchingActivity]);

  useEffect(() => {
    emitHeartbeat();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        emitHeartbeat();
      }
    }, 25_000);
    return () => window.clearInterval(timer);
  }, [emitHeartbeat]);

  useEffect(() => {
    const onLeave = () => {
      sendPresenceLeave(sessionIdRef.current);
    };
    window.addEventListener('pagehide', onLeave);
    return () => {
      window.removeEventListener('pagehide', onLeave);
    };
  }, []);

  return (
    <PresenceContext.Provider value={{ setCurrentView, setWatchingActivity }}>
      {children}
    </PresenceContext.Provider>
  );
}

export function usePresence(): PresenceContextValue {
  const ctx = useContext(PresenceContext);
  if (!ctx) {
    throw new Error('usePresence must be used inside PresenceProvider');
  }
  return ctx;
}
