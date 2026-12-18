import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '../firebase';
import {
  deleteDirectMessageInFirestore,
  mapDirectMessageDoc,
  markAllDirectMessagesReadInFirestore,
  markDirectMessageReadInFirestore,
} from '../services/firebaseAdmin';
import type { DirectMessageItem } from '../types/admin';
import { useAccount } from './AccountContext';

interface MessagesContextValue {
  messages: DirectMessageItem[];
  unreadCount: number;
  loading: boolean;
  markRead: (messageId: string, read?: boolean) => Promise<void>;
  markAllRead: () => Promise<void>;
  deleteMessage: (messageId: string) => Promise<void>;
}

const MessagesContext = createContext<MessagesContextValue | null>(null);

export function MessagesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAccount();
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      setMessages([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'users', uid, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const mapped = snap.docs
          .map((d) => mapDirectMessageDoc(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMessages(mapped);
        setLoading(false);
      },
      () => {
        // Non-fatal if offline or permission transitions during sign-out
        setLoading(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [user?.uid]);

  const unreadCount = useMemo(
    () => messages.reduce((acc, m) => acc + (m.read ? 0 : 1), 0),
    [messages]
  );

  const markRead = useCallback(
    async (messageId: string, read = true) => {
      const uid = user?.uid;
      if (!uid) return;
      await markDirectMessageReadInFirestore(uid, messageId, read);
    },
    [user?.uid]
  );

  const markAllRead = useCallback(async () => {
    const uid = user?.uid;
    if (!uid) return;
    const unreadIds = messages.filter((m) => !m.read).map((m) => m.id);
    if (unreadIds.length === 0) return;
    await markAllDirectMessagesReadInFirestore(uid, unreadIds);
  }, [messages, user?.uid]);

  const deleteMessage = useCallback(
    async (messageId: string) => {
      const uid = user?.uid;
      if (!uid) return;
      await deleteDirectMessageInFirestore(uid, messageId);
    },
    [user?.uid]
  );

  return (
    <MessagesContext.Provider
      value={{
        messages,
        unreadCount,
        loading,
        markRead,
        markAllRead,
        deleteMessage,
      }}
    >
      {children}
    </MessagesContext.Provider>
  );
}

export function useMessages(): MessagesContextValue {
  const ctx = useContext(MessagesContext);
  if (!ctx) {
    throw new Error('useMessages must be used within a MessagesProvider');
  }
  return ctx;
}
