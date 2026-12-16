import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  WatchPartyChatMessage,
  WatchPartyMediaType,
  WatchPartyPlaybackEvent,
  WatchPartyReactionEvent,
  WatchPartyRoomState,
  WatchPartyServerMessage,
  WatchPartySyncAction,
  WatchPartyTypingEvent,
} from '../types/watchParty';

const LS_PARTY_NAME = 'lidlflix_party_name_v1';
const STATIC_BACKEND_FALLBACK = 'https://lidlflix.onrender.com';

function resolvePartyHttpBase(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;

  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (
      host === 'lidlflix.co.uk' ||
      host === 'www.lidlflix.co.uk' ||
      host.endsWith('.github.io')
    ) {
      return STATIC_BACKEND_FALLBACK;
    }
  }
  return '';
}

function resolvePartyWsUrl(): string {
  const httpBase = resolvePartyHttpBase();
  if (httpBase) {
    const wsBase = httpBase.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:');
    return `${wsBase}/ws/watch-party`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/watch-party`;
}

export type PartyConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export interface CreatePartyInput {
  displayName: string;
  mediaType: WatchPartyMediaType;
  tmdbId: number;
  season?: number;
  episode?: number;
  title: string;
  playbackSeconds?: number;
  isPlaying?: boolean;
}

export interface HostSyncPayload {
  action: WatchPartySyncAction;
  isPlaying?: boolean;
  playbackSeconds?: number;
  mediaType?: WatchPartyMediaType;
  tmdbId?: number;
  season?: number;
  episode?: number;
  title?: string;
}

interface WatchPartyContextValue {
  room: WatchPartyRoomState | null;
  memberId: string | null;
  isHost: boolean;
  connectionStatus: PartyConnectionStatus;
  partyError: string | null;
  savedDisplayName: string;
  playbackSignal: { seq: number; event: WatchPartyPlaybackEvent } | null;
  reactions: WatchPartyReactionEvent[];
  typingDisplayNames: string[];
  isJoinModalOpen: boolean;
  prefillCode: string;
  openJoinModal: (code?: string) => void;
  closeJoinModal: () => void;
  clearPartyError: () => void;
  createRoom: (input: CreatePartyInput) => Promise<WatchPartyRoomState>;
  joinRoom: (code: string, displayName: string) => Promise<WatchPartyRoomState>;
  leaveRoom: () => void;
  sendChat: (text: string) => void;
  sendReaction: (emoji: string) => void;
  sendTyping: (isTyping: boolean) => void;
  emitHostSync: (payload: HostSyncPayload) => void;
  transferHost: (targetMemberId: string) => void;
}

const WatchPartyContext = createContext<WatchPartyContextValue | null>(null);

function readSavedName(): string {
  try {
    return (localStorage.getItem(LS_PARTY_NAME) || '').trim().slice(0, 24);
  } catch {
    return '';
  }
}

function writeSavedName(name: string): void {
  try {
    localStorage.setItem(LS_PARTY_NAME, name.trim().slice(0, 24));
  } catch {
    // Ignore storage quota errors
  }
}

export function WatchPartyProvider({ children }: { children: React.ReactNode }) {
  const [room, setRoom] = useState<WatchPartyRoomState | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [connectionStatus, setConnectionStatus] =
    useState<PartyConnectionStatus>('disconnected');
  const [partyError, setPartyError] = useState<string | null>(null);
  const [savedDisplayName, setSavedDisplayName] = useState<string>(() => readSavedName());
  const [playbackSignal, setPlaybackSignal] = useState<{
    seq: number;
    event: WatchPartyPlaybackEvent;
  } | null>(null);
  const [reactions, setReactions] = useState<WatchPartyReactionEvent[]>([]);
  const [typingMap, setTypingMap] = useState<
    Record<string, { displayName: string; expiresAtMs: number }>
  >({});
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [prefillCode, setPrefillCode] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const hostSecretRef = useRef<string>('');
  const activeSessionRef = useRef<{
    code: string;
    displayName: string;
    memberId: string | null;
  } | null>(null);
  const manualCloseRef = useRef(false);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const playbackSeqRef = useRef(0);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const closeSocketOnly = useCallback(() => {
    clearReconnectTimer();
    const existing = wsRef.current;
    wsRef.current = null;
    if (existing) {
      try {
        existing.close();
      } catch {
        // Ignore close errors
      }
    }
  }, [clearReconnectTimer]);

  const connectSocket = useCallback(
    (code: string, displayName: string, hostSecret?: string, existingMemberId?: string | null) => {
      manualCloseRef.current = false;
      closeSocketOnly();
      setConnectionStatus(reconnectAttemptRef.current > 0 ? 'reconnecting' : 'connecting');

      const ws = new WebSocket(resolvePartyWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        reconnectAttemptRef.current = 0;
        setConnectionStatus('connected');
        setPartyError(null);
        ws.send(
          JSON.stringify({
            type: 'party:join',
            code,
            displayName,
            hostSecret: hostSecret || hostSecretRef.current || undefined,
            memberId: existingMemberId || activeSessionRef.current?.memberId || undefined,
          })
        );
      };

      ws.onmessage = (event) => {
        let msg: WatchPartyServerMessage;
        try {
          msg = JSON.parse(String(event.data)) as WatchPartyServerMessage;
        } catch {
          return;
        }

        if (msg.type === 'party:joined') {
          setMemberId(msg.memberId);
          setIsHost(msg.isHost);
          setRoom(msg.room);
          if (activeSessionRef.current) {
            activeSessionRef.current.memberId = msg.memberId;
          }
          setPartyError(null);
          if (!msg.isHost) {
            playbackSeqRef.current += 1;
            setPlaybackSignal({
              seq: playbackSeqRef.current,
              event: {
                action: 'seek',
                isPlaying: msg.room.isPlaying,
                playbackSeconds: msg.room.playbackSeconds,
                updatedAtMs: msg.room.updatedAtMs,
                mediaType: msg.room.mediaType,
                tmdbId: msg.room.tmdbId,
                season: msg.room.season,
                episode: msg.room.episode,
                title: msg.room.title,
              },
            });
          }
          return;
        }

        if (msg.type === 'party:state') {
          setRoom(msg.room);
          setMemberId((currId) => {
            if (currId) {
              const self = msg.room.members.find((m) => m.id === currId);
              if (self) setIsHost(self.isHost);
            }
            return currId;
          });
          return;
        }

        if (msg.type === 'party:promoted') {
          hostSecretRef.current = msg.hostSecret;
          setIsHost(true);
          return;
        }

        if (msg.type === 'party:demoted') {
          hostSecretRef.current = '';
          setIsHost(false);
          return;
        }

        if (msg.type === 'party:playback') {
          playbackSeqRef.current += 1;
          const nextEvent: WatchPartyPlaybackEvent = {
            action: msg.action,
            isPlaying: msg.isPlaying,
            playbackSeconds: msg.playbackSeconds,
            updatedAtMs: msg.updatedAtMs,
            mediaType: msg.mediaType,
            tmdbId: msg.tmdbId,
            season: msg.season,
            episode: msg.episode,
            title: msg.title,
          };
          setPlaybackSignal({ seq: playbackSeqRef.current, event: nextEvent });
          setRoom((prev) =>
            prev
              ? {
                  ...prev,
                  isPlaying: msg.isPlaying,
                  playbackSeconds: msg.playbackSeconds,
                  updatedAtMs: msg.updatedAtMs,
                  mediaType: msg.mediaType,
                  tmdbId: msg.tmdbId,
                  season: msg.season,
                  episode: msg.episode,
                  title: msg.title,
                }
              : prev
          );
          return;
        }

        if (msg.type === 'party:chat') {
          const incoming: WatchPartyChatMessage = msg.message;
          setRoom((prev) => {
            if (!prev) return prev;
            if (prev.chatHistory.some((m) => m.id === incoming.id)) return prev;
            return {
              ...prev,
              chatHistory: [...prev.chatHistory.slice(-99), incoming],
            };
          });
          return;
        }

        if (msg.type === 'party:reaction') {
          const rx = msg.reaction;
          setReactions((prev) => [...prev.slice(-29), rx]);
          return;
        }

        if (msg.type === 'party:typing') {
          const { memberId: tId, displayName: tName, isTyping } = msg.typing;
          setTypingMap((prev) => {
            const next = { ...prev };
            if (isTyping) {
              next[tId] = { displayName: tName, expiresAtMs: Date.now() + 3500 };
            } else {
              delete next[tId];
            }
            return next;
          });
          return;
        }

        if (msg.type === 'party:error') {
          setPartyError(msg.message);
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (manualCloseRef.current || !activeSessionRef.current) {
          setConnectionStatus('disconnected');
          return;
        }

        setConnectionStatus('reconnecting');
        const delayMs = Math.min(8000, 1000 * Math.pow(2, reconnectAttemptRef.current));
        reconnectAttemptRef.current += 1;
        clearReconnectTimer();
        reconnectTimerRef.current = window.setTimeout(() => {
          const session = activeSessionRef.current;
          if (!session || manualCloseRef.current) return;
          connectSocket(session.code, session.displayName, hostSecretRef.current, session.memberId);
        }, delayMs);
      };

      ws.onerror = () => {
        // Error triggers onclose which handles reconnect cleanly
      };
    },
    [clearReconnectTimer, closeSocketOnly]
  );

  useEffect(() => {
    return () => {
      manualCloseRef.current = true;
      closeSocketOnly();
    };
  }, [closeSocketOnly]);

  const openJoinModal = useCallback((code = '') => {
    setPrefillCode(code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10));
    setPartyError(null);
    setIsJoinModalOpen(true);
  }, []);

  const closeJoinModal = useCallback(() => {
    setIsJoinModalOpen(false);
    setPrefillCode('');
  }, []);

  const clearPartyError = useCallback(() => setPartyError(null), []);

  const createRoom = useCallback(
    async (input: CreatePartyInput): Promise<WatchPartyRoomState> => {
      const cleanName = input.displayName.trim().slice(0, 24) || 'Host';
      writeSavedName(cleanName);
      setSavedDisplayName(cleanName);
      setPartyError(null);

      const base = resolvePartyHttpBase();
      const res = await fetch(`${base}/api/watch-party`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...input,
          displayName: cleanName,
        }),
      });

      const payload = (await res.json().catch(() => null)) as
        | { code?: string; hostSecret?: string; room?: WatchPartyRoomState; error?: string }
        | null;

      if (!res.ok || !payload?.code || !payload?.hostSecret || !payload?.room) {
        const msg = payload?.error || 'Could not create Watch Together room.';
        setPartyError(msg);
        throw new Error(msg);
      }

      hostSecretRef.current = payload.hostSecret;
      activeSessionRef.current = {
        code: payload.code,
        displayName: cleanName,
        memberId: null,
      };
      setRoom(payload.room);
      setIsHost(true);
      connectSocket(payload.code, cleanName, payload.hostSecret, null);
      return payload.room;
    },
    [connectSocket]
  );

  const joinRoom = useCallback(
    async (rawCode: string, rawDisplayName: string): Promise<WatchPartyRoomState> => {
      const cleanCode = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
      const cleanName = rawDisplayName.trim().slice(0, 24) || 'Guest';
      if (cleanCode.length < 4) {
        throw new Error('Please enter a valid Watch Together room code.');
      }

      writeSavedName(cleanName);
      setSavedDisplayName(cleanName);
      setPartyError(null);

      const base = resolvePartyHttpBase();
      const res = await fetch(`${base}/api/watch-party/${encodeURIComponent(cleanCode)}`, {
        headers: { Accept: 'application/json' },
      });
      const payload = (await res.json().catch(() => null)) as
        | { exists?: boolean; room?: WatchPartyRoomState; error?: string }
        | null;

      if (!res.ok || !payload?.room) {
        const msg = payload?.error || 'Room not found. Check the code and try again.';
        setPartyError(msg);
        throw new Error(msg);
      }

      hostSecretRef.current = '';
      activeSessionRef.current = {
        code: payload.room.code,
        displayName: cleanName,
        memberId: null,
      };
      setRoom(payload.room);
      setIsHost(false);
      setIsJoinModalOpen(false);
      setPrefillCode('');
      connectSocket(payload.room.code, cleanName, undefined, null);
      return payload.room;
    },
    [connectSocket]
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setTypingMap((prev) => {
        let changed = false;
        const next: Record<string, { displayName: string; expiresAtMs: number }> = {};
        for (const [id, entry] of Object.entries(prev)) {
          if (entry.expiresAtMs > now) {
            next[id] = entry;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
      setReactions((prev) => {
        const filtered = prev.filter((r) => now - r.sentAtMs < 3000);
        return filtered.length !== prev.length ? filtered : prev;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const typingDisplayNames = useMemo(
    () => Object.values(typingMap).map((t) => t.displayName),
    [typingMap]
  );

  const leaveRoom = useCallback(() => {
    manualCloseRef.current = true;
    const ws = wsRef.current;
    const session = activeSessionRef.current;
    if (ws && ws.readyState === WebSocket.OPEN && session) {
      try {
        ws.send(JSON.stringify({ type: 'party:leave', code: session.code }));
      } catch {
        // Ignore send errors on leave
      }
    }
    activeSessionRef.current = null;
    hostSecretRef.current = '';
    closeSocketOnly();
    setRoom(null);
    setMemberId(null);
    setIsHost(false);
    setPlaybackSignal(null);
    setReactions([]);
    setTypingMap({});
    setConnectionStatus('disconnected');
  }, [closeSocketOnly]);

  const sendChat = useCallback((text: string) => {
    const clean = text.trim().slice(0, 400);
    const ws = wsRef.current;
    const session = activeSessionRef.current;
    if (!clean || !ws || ws.readyState !== WebSocket.OPEN || !session) return;
    ws.send(
      JSON.stringify({
        type: 'party:chat',
        code: session.code,
        text: clean,
      })
    );
  }, []);

  const sendReaction = useCallback((emoji: string) => {
    const clean = emoji.trim();
    const ws = wsRef.current;
    const session = activeSessionRef.current;
    if (!clean || !ws || ws.readyState !== WebSocket.OPEN || !session) return;
    ws.send(
      JSON.stringify({
        type: 'party:reaction',
        code: session.code,
        emoji: clean,
      })
    );
  }, []);

  const sendTyping = useCallback((isTyping: boolean) => {
    const ws = wsRef.current;
    const session = activeSessionRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !session) return;
    ws.send(
      JSON.stringify({
        type: 'party:typing',
        code: session.code,
        isTyping,
      })
    );
  }, []);

  const emitHostSync = useCallback(
    (payload: HostSyncPayload) => {
      const ws = wsRef.current;
      const session = activeSessionRef.current;
      if (!isHost || !hostSecretRef.current || !ws || ws.readyState !== WebSocket.OPEN || !session) {
        return;
      }
      ws.send(
        JSON.stringify({
          type: 'party:sync',
          code: session.code,
          hostSecret: hostSecretRef.current,
          ...payload,
        })
      );
    },
    [isHost]
  );

  const transferHost = useCallback(
    (targetMemberId: string) => {
      const ws = wsRef.current;
      const session = activeSessionRef.current;
      if (
        !isHost ||
        !hostSecretRef.current ||
        !ws ||
        ws.readyState !== WebSocket.OPEN ||
        !session ||
        !targetMemberId ||
        targetMemberId === memberId
      ) {
        return;
      }
      setPartyError(null);
      ws.send(
        JSON.stringify({
          type: 'party:transfer-host',
          code: session.code,
          hostSecret: hostSecretRef.current,
          targetMemberId,
        })
      );
    },
    [isHost, memberId]
  );

  const value: WatchPartyContextValue = {
    room,
    memberId,
    isHost,
    connectionStatus,
    partyError,
    savedDisplayName,
    playbackSignal,
    reactions,
    typingDisplayNames,
    isJoinModalOpen,
    prefillCode,
    openJoinModal,
    closeJoinModal,
    clearPartyError,
    createRoom,
    joinRoom,
    leaveRoom,
    sendChat,
    sendReaction,
    sendTyping,
    emitHostSync,
    transferHost,
  };

  return <WatchPartyContext.Provider value={value}>{children}</WatchPartyContext.Provider>;
}

export function useWatchParty(): WatchPartyContextValue {
  const ctx = useContext(WatchPartyContext);
  if (!ctx) throw new Error('useWatchParty must be used within a WatchPartyProvider');
  return ctx;
}
