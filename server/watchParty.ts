import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import type { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  WatchPartyChatMessage,
  WatchPartyMediaType,
  WatchPartyMember,
  WatchPartyQueueItem,
  WatchPartyReactionEvent,
  WatchPartyRoomState,
  WatchPartyServerMessage,
  WatchPartySyncAction,
  WatchPartyTypingEvent,
} from '../src/types/watchParty.ts';

interface InternalMember extends WatchPartyMember {
  socket: WebSocket;
}

interface InternalRoom {
  code: string;
  hostMemberId: string;
  hostSecret: string;
  mediaType: WatchPartyMediaType;
  tmdbId: number;
  videoId: string;
  season: number;
  episode: number;
  title: string;
  posterPath: string | null;
  isPlaying: boolean;
  playbackSeconds: number;
  updatedAtMs: number;
  members: Map<string, InternalMember>;
  chatHistory: WatchPartyChatMessage[];
  queue: WatchPartyQueueItem[];
  lastActivityAtMs: number;
  emptySinceMs: number | null;
  hostGraceTimer: ReturnType<typeof setTimeout> | null;
}

interface SocketMeta {
  isAlive: boolean;
  roomCode: string | null;
  memberId: string | null;
  chatTimestamps: number[];
}

const MAX_ROOMS = 500;
const MAX_CHAT_HISTORY = 100;
const MAX_QUEUE_ITEMS = 25;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rooms = new Map<string, InternalRoom>();
const createIpRateMap = new Map<string, number[]>();

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 24);
}

function sanitizeTitle(raw: unknown): string {
  if (typeof raw !== 'string') return 'Untitled';
  const cleaned = raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 200);
  return cleaned || 'Untitled';
}

function sanitizeChatText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 400);
}

function sanitizeYouTubeVideoId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return /^[a-zA-Z0-9_-]{11}$/.test(trimmed) ? trimmed : '';
}

function sanitizePosterPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^\/[a-zA-Z0-9_.-]{1,100}$/.test(trimmed)) return trimmed;
  if (/^https:\/\/image\.tmdb\.org\/t\/p\/[a-zA-Z0-9_]+\/[a-zA-Z0-9_.-]{1,100}$/.test(trimmed)) {
    return trimmed;
  }
  if (/^https:\/\/i\.ytimg\.com\/vi\/[a-zA-Z0-9_-]{11}\/(?:hqdefault|mqdefault|sddefault|maxresdefault)\.jpg$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function sanitizeRemoteAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed) || trimmed.length > 320) return undefined;
  return trimmed;
}

function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
}

function clampFinite(raw: unknown, min: number, max: number, fallback = 0): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, raw));
}

function clampPositiveInt(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  const rounded = Math.round(raw);
  if (rounded < min || rounded > max) return fallback;
  return rounded;
}

function timingSafeMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function getEffectivePlaybackSeconds(room: InternalRoom): number {
  if (!room.isPlaying) return room.playbackSeconds;
  const elapsed = Math.max(0, (Date.now() - room.updatedAtMs) / 1000);
  return Math.min(86400, room.playbackSeconds + elapsed);
}

function serializeRoom(room: InternalRoom): WatchPartyRoomState {
  const members: WatchPartyMember[] = Array.from(room.members.values())
    .sort((a, b) => a.joinedAtMs - b.joinedAtMs)
    .map((m) => ({
      id: m.id,
      displayName: m.displayName,
      isHost: m.id === room.hostMemberId,
      joinedAtMs: m.joinedAtMs,
      ...(m.avatarUrl ? { avatarUrl: m.avatarUrl } : {}),
      ...(m.verified ? { verified: true } : {}),
      ...(m.day1Blessed ? { day1Blessed: true } : {}),
    }));

  return {
    code: room.code,
    mediaType: room.mediaType,
    tmdbId: room.tmdbId,
    ...(room.videoId ? { videoId: room.videoId } : {}),
    season: room.season,
    episode: room.episode,
    title: room.title,
    posterPath: room.posterPath,
    isPlaying: room.isPlaying,
    playbackSeconds: getEffectivePlaybackSeconds(room),
    updatedAtMs: Date.now(),
    members,
    chatHistory: room.chatHistory,
    queue: room.queue,
  };
}

function sendJson(ws: WebSocket, payload: WatchPartyServerMessage): void {
  if (ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore transient send errors on closing sockets
  }
}

function broadcastRoom(
  room: InternalRoom,
  payload: WatchPartyServerMessage,
  excludeMemberId?: string
): void {
  const serialized = JSON.stringify(payload);
  for (const member of room.members.values()) {
    if (excludeMemberId && member.id === excludeMemberId) continue;
    if (member.socket.readyState === WebSocket.OPEN) {
      try {
        member.socket.send(serialized);
      } catch {
        // Ignore transient socket errors
      }
    }
  }
}

function appendSystemMessage(room: InternalRoom, text: string): void {
  const sysMsg: WatchPartyChatMessage = {
    id: crypto.randomUUID(),
    memberId: 'system',
    displayName: 'Watch Together',
    isHost: false,
    text: text.slice(0, 240),
    system: true,
    sentAtMs: Date.now(),
  };
  room.chatHistory.push(sysMsg);
  if (room.chatHistory.length > MAX_CHAT_HISTORY) {
    room.chatHistory.shift();
  }
  broadcastRoom(room, { type: 'party:chat', message: sysMsg });
}

function promoteNextHost(room: InternalRoom): void {
  if (room.members.size === 0) return;
  const sorted = Array.from(room.members.values()).sort((a, b) => a.joinedAtMs - b.joinedAtMs);
  const nextHost = sorted[0];
  if (!nextHost) return;

  room.hostMemberId = nextHost.id;
  room.hostSecret = crypto.randomBytes(24).toString('hex');
  for (const member of room.members.values()) {
    member.isHost = member.id === nextHost.id;
  }

  sendJson(nextHost.socket, {
    type: 'party:promoted',
    hostSecret: room.hostSecret,
  });
  appendSystemMessage(room, `${nextHost.displayName} is now the host.`);
  broadcastRoom(room, { type: 'party:state', room: serializeRoom(room) });
}

function evictStaleRooms(): void {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (room.members.size === 0 && room.emptySinceMs && now - room.emptySinceMs > 2 * 60 * 1000) {
      if (room.hostGraceTimer) clearTimeout(room.hostGraceTimer);
      rooms.delete(code);
    } else if (now - room.lastActivityAtMs > 6 * 60 * 60 * 1000) {
      if (room.hostGraceTimer) clearTimeout(room.hostGraceTimer);
      rooms.delete(code);
    }
  }
}

export function getActiveWatchPartyRoomsSummary() {
  evictStaleRooms();
  const list = [];
  for (const room of rooms.values()) {
    if (room.members.size === 0 && Date.now() - room.lastActivityAtMs > 20_000) {
      continue;
    }
    const members = Array.from(room.members.values())
      .sort((a, b) => a.joinedAtMs - b.joinedAtMs)
      .map((m) => ({
        id: m.id,
        displayName: m.displayName,
        isHost: m.id === room.hostMemberId,
      }));
    const host = members.find((m) => m.isHost);
    list.push({
      code: room.code,
      mediaType: room.mediaType,
      tmdbId: room.tmdbId,
      ...(room.videoId ? { videoId: room.videoId } : {}),
      season: room.season,
      episode: room.episode,
      title: room.title,
      hostName: host?.displayName || 'Host',
      memberCount: members.length,
      members,
      isPlaying: room.isPlaying,
      playbackSeconds: Math.round(getEffectivePlaybackSeconds(room)),
      lastActivityAtMs: room.lastActivityAtMs,
    });
  }
  return list.sort((a, b) => b.memberCount - a.memberCount || b.lastActivityAtMs - a.lastActivityAtMs);
}

export function closeWatchPartyRoomByAdmin(rawCode: string): boolean {
  const code = normalizeRoomCode(rawCode);
  if (!code) return false;
  const room = rooms.get(code);
  if (!room) return false;

  if (room.hostGraceTimer) {
    clearTimeout(room.hostGraceTimer);
    room.hostGraceTimer = null;
  }

  broadcastRoom(room, {
    type: 'party:error',
    message: 'This Watch Together room was closed by an administrator.',
  });

  for (const member of room.members.values()) {
    try {
      member.socket.close(1000, 'Closed by administrator');
    } catch {
      // Ignore close error
    }
  }
  room.members.clear();
  rooms.delete(code);
  return true;
}

export function attachWatchPartyServer(app: Express, httpServer: HttpServer): void {
  // CORS middleware matching /api/tmdb so static frontend hosts can create/inspect rooms
  app.use('/api/watch-party', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Accept, Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Create a Watch Together room
  app.post('/api/watch-party', (req: Request, res: Response) => {
    evictStaleRooms();

    const ip = req.ip || 'unknown';
    const now = Date.now();
    const recentCreates = (createIpRateMap.get(ip) || []).filter((t) => now - t < 60_000);
    if (recentCreates.length >= 20) {
      res.status(429).json({ error: 'Too many Watch Together rooms created. Please wait a minute.' });
      return;
    }
    recentCreates.push(now);
    createIpRateMap.set(ip, recentCreates);

    if (rooms.size >= MAX_ROOMS) {
      const oldestKey = rooms.keys().next().value;
      if (oldestKey) rooms.delete(oldestKey);
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const displayName = sanitizeName(body.displayName) || 'Host';
    const mediaType: WatchPartyMediaType =
      body.mediaType === 'tv'
        ? 'tv'
        : body.mediaType === 'bodycam'
          ? 'bodycam'
          : 'movie';
    const videoId = mediaType === 'bodycam' ? sanitizeYouTubeVideoId(body.videoId) : '';
    const tmdbId =
      mediaType === 'bodycam' ? 0 : clampPositiveInt(body.tmdbId, 1, 999999999, 0);

    if (mediaType === 'bodycam' && !videoId) {
      res.status(400).json({ error: 'A valid body cam video ID is required to start Watch Together.' });
      return;
    }
    if (mediaType !== 'bodycam' && !tmdbId) {
      res.status(400).json({ error: 'A valid title ID is required to start Watch Together.' });
      return;
    }

    const season = mediaType === 'tv' ? clampPositiveInt(body.season, 1, 200, 1) : 1;
    const episode = mediaType === 'tv' ? clampPositiveInt(body.episode, 1, 2000, 1) : 1;
    const title = sanitizeTitle(body.title);
    const posterPath =
      sanitizePosterPath(body.posterPath) ||
      (mediaType === 'bodycam' ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);
    const playbackSeconds = clampFinite(body.playbackSeconds, 0, 86400, 0);
    const isPlaying = Boolean(body.isPlaying);

    const code = generateRoomCode();
    const hostSecret = crypto.randomBytes(24).toString('hex');

    const room: InternalRoom = {
      code,
      hostMemberId: '',
      hostSecret,
      mediaType,
      tmdbId,
      videoId,
      season,
      episode,
      title,
      posterPath,
      isPlaying,
      playbackSeconds,
      updatedAtMs: now,
      members: new Map(),
      chatHistory: [
        {
          id: crypto.randomUUID(),
          memberId: 'system',
          displayName: 'Watch Together',
          isHost: false,
          text: `${displayName} created room ${code}.`,
          system: true,
          sentAtMs: now,
        },
      ],
      queue: [],
      lastActivityAtMs: now,
      emptySinceMs: now,
      hostGraceTimer: null,
    };

    rooms.set(code, room);
    res.status(201).json({
      code,
      hostSecret,
      room: serializeRoom(room),
    });
  });

  // Validate / inspect a room before joining
  app.get('/api/watch-party/:code', (req: Request, res: Response) => {
    evictStaleRooms();
    const code = normalizeRoomCode(req.params.code);
    if (!code || code.length < 4) {
      res.status(400).json({ error: 'Enter a valid Watch Together room code.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found. Check the code and try again.' });
      return;
    }
    res.json({ exists: true, room: serializeRoom(room) });
  });

  // WebSocket server using noServer mode so Vite HMR upgrades never collide
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 16 * 1024,
  });

  const socketMetaMap = new WeakMap<WebSocket, SocketMeta>();

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://localhost');
      if (reqUrl.pathname !== '/ws/watch-party') {
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } catch {
      socket.destroy();
    }
  });

  const detachFromRoom = (ws: WebSocket, meta: SocketMeta, intentionalLeave: boolean) => {
    if (!meta.roomCode || !meta.memberId) return;
    const room = rooms.get(meta.roomCode);
    const departingMemberId = meta.memberId;
    meta.roomCode = null;
    meta.memberId = null;

    if (!room) return;
    const member = room.members.get(departingMemberId);
    room.members.delete(departingMemberId);
    room.lastActivityAtMs = Date.now();

    if (member) {
      appendSystemMessage(room, `${member.displayName} left the room.`);
    }

    if (room.members.size === 0) {
      room.emptySinceMs = Date.now();
      if (room.hostGraceTimer) {
        clearTimeout(room.hostGraceTimer);
        room.hostGraceTimer = null;
      }
      if (intentionalLeave && member?.id === room.hostMemberId) {
        rooms.delete(room.code);
      }
      return;
    }

    if (departingMemberId === room.hostMemberId) {
      if (intentionalLeave) {
        if (room.hostGraceTimer) {
          clearTimeout(room.hostGraceTimer);
          room.hostGraceTimer = null;
        }
        promoteNextHost(room);
      } else {
        if (room.hostGraceTimer) clearTimeout(room.hostGraceTimer);
        room.hostGraceTimer = setTimeout(() => {
          room.hostGraceTimer = null;
          if (!room.members.has(room.hostMemberId) && room.members.size > 0) {
            promoteNextHost(room);
          }
        }, 10_000);
        broadcastRoom(room, { type: 'party:state', room: serializeRoom(room) });
      }
    } else {
      broadcastRoom(room, { type: 'party:state', room: serializeRoom(room) });
    }
  };

  wss.on('connection', (ws) => {
    const meta: SocketMeta = {
      isAlive: true,
      roomCode: null,
      memberId: null,
      chatTimestamps: [],
    };
    socketMetaMap.set(ws, meta);

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        const parsed = JSON.parse(rawData.toString('utf8'));
        if (!parsed || typeof parsed !== 'object') return;
        msg = parsed as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'party:error', message: 'Invalid WebSocket message format.' });
        return;
      }

      const msgType = typeof msg.type === 'string' ? msg.type : '';

      if (msgType === 'party:join') {
        const code = normalizeRoomCode(msg.code);
        const displayName = sanitizeName(msg.displayName);
        if (!code || !displayName) {
          sendJson(ws, { type: 'party:error', message: 'Room code and display name are required.' });
          return;
        }

        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'party:error', message: 'Watch party room not found or expired.' });
          return;
        }

        if (meta.roomCode && meta.roomCode !== code) {
          detachFromRoom(ws, meta, true);
        }

        const providedSecret = typeof msg.hostSecret === 'string' ? msg.hostSecret : '';
        const isHost = timingSafeMatch(providedSecret, room.hostSecret);
        const requestedId =
          typeof msg.memberId === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(msg.memberId)
            ? msg.memberId
            : crypto.randomUUID();

        // Replace existing socket cleanly on reconnect
        const existingMember = room.members.get(requestedId);
        const memberId = existingMember ? existingMember.id : requestedId;
        const joinedAtMs = existingMember ? existingMember.joinedAtMs : Date.now();

        if (isHost) {
          room.hostMemberId = memberId;
          if (room.hostGraceTimer) {
            clearTimeout(room.hostGraceTimer);
            room.hostGraceTimer = null;
          }
        }

        const avatarUrl = sanitizeRemoteAvatarUrl(msg.avatarUrl);
        const verified = Boolean(msg.verified);
        const day1Blessed = Boolean(msg.day1Blessed);

        room.members.set(memberId, {
          id: memberId,
          displayName,
          isHost: memberId === room.hostMemberId,
          joinedAtMs,
          ...(avatarUrl ? { avatarUrl } : {}),
          ...(verified ? { verified: true } : {}),
          ...(day1Blessed ? { day1Blessed: true } : {}),
          socket: ws,
        });

        room.emptySinceMs = null;
        room.lastActivityAtMs = Date.now();
        meta.roomCode = code;
        meta.memberId = memberId;

        sendJson(ws, {
          type: 'party:joined',
          memberId,
          isHost: memberId === room.hostMemberId,
          room: serializeRoom(room),
        });

        if (!existingMember) {
          appendSystemMessage(room, `${displayName} joined the room.`);
        }
        broadcastRoom(room, { type: 'party:state', room: serializeRoom(room) }, memberId);
        return;
      }

      if (msgType === 'party:leave') {
        detachFromRoom(ws, meta, true);
        return;
      }

      if (!meta.roomCode || !meta.memberId) {
        sendJson(ws, { type: 'party:error', message: 'Join a Watch Together room first.' });
        return;
      }

      const room = rooms.get(meta.roomCode);
      if (!room) {
        sendJson(ws, { type: 'party:error', message: 'This Watch Together room has ended.' });
        meta.roomCode = null;
        meta.memberId = null;
        return;
      }

      if (msgType === 'party:chat') {
        const now = Date.now();
        meta.chatTimestamps = meta.chatTimestamps.filter((t) => now - t < 10_000);
        if (meta.chatTimestamps.length >= 10) {
          sendJson(ws, { type: 'party:error', message: 'You are sending messages too quickly.' });
          return;
        }
        meta.chatTimestamps.push(now);

        const text = sanitizeChatText(msg.text);
        if (!text) return;

        const member = room.members.get(meta.memberId);
        if (!member) return;

        const chatMsg: WatchPartyChatMessage = {
          id: crypto.randomUUID(),
          memberId: member.id,
          displayName: member.displayName,
          isHost: member.id === room.hostMemberId,
          text,
          sentAtMs: now,
          ...(member.avatarUrl ? { avatarUrl: member.avatarUrl } : {}),
          ...(member.verified ? { verified: true } : {}),
          ...(member.day1Blessed ? { day1Blessed: true } : {}),
        };

        room.chatHistory.push(chatMsg);
        if (room.chatHistory.length > MAX_CHAT_HISTORY) {
          room.chatHistory.shift();
        }
        room.lastActivityAtMs = now;
        broadcastRoom(room, { type: 'party:chat', message: chatMsg });
        return;
      }

      if (msgType === 'party:reaction') {
        const rawEmoji = typeof msg.emoji === 'string' ? msg.emoji.trim() : '';
        const allowedEmojis = new Set(['❤️', '😂', '😮', '🔥', '👏', '🍿', '🎉', '💀']);
        if (!allowedEmojis.has(rawEmoji)) return;

        const member = room.members.get(meta.memberId);
        if (!member) return;

        const reaction: WatchPartyReactionEvent = {
          id: crypto.randomUUID(),
          emoji: rawEmoji,
          displayName: member.displayName,
          memberId: member.id,
          sentAtMs: Date.now(),
        };

        room.lastActivityAtMs = Date.now();
        broadcastRoom(room, { type: 'party:reaction', reaction });
        return;
      }

      if (msgType === 'party:typing') {
        const isTyping = Boolean(msg.isTyping);
        const member = room.members.get(meta.memberId);
        if (!member) return;

        const typing: WatchPartyTypingEvent = {
          memberId: member.id,
          displayName: member.displayName,
          isTyping,
        };

        broadcastRoom(room, { type: 'party:typing', typing }, meta.memberId);
        return;
      }

      if (msgType === 'party:sync') {
        const providedSecret = typeof msg.hostSecret === 'string' ? msg.hostSecret : '';
        if (meta.memberId !== room.hostMemberId || !timingSafeMatch(providedSecret, room.hostSecret)) {
          sendJson(ws, { type: 'party:error', message: 'Only the room host can control playback.' });
          return;
        }

        const actionRaw = typeof msg.action === 'string' ? msg.action : 'heartbeat';
        const allowedActions = new Set<WatchPartySyncAction>([
          'play',
          'pause',
          'seek',
          'heartbeat',
          'change-media',
        ]);
        const action: WatchPartySyncAction = allowedActions.has(actionRaw as WatchPartySyncAction)
          ? (actionRaw as WatchPartySyncAction)
          : 'heartbeat';

        const now = Date.now();
        if (action === 'change-media') {
          const prevTitle = room.title;
          const prevType = room.mediaType;
          const prevId = room.tmdbId;
          const prevVideoId = room.videoId;
          const prevSeason = room.season;
          const prevEpisode = room.episode;

          const nextType: WatchPartyMediaType =
            msg.mediaType === 'tv'
              ? 'tv'
              : msg.mediaType === 'bodycam'
                ? 'bodycam'
                : 'movie';

          if (nextType === 'bodycam') {
            const nextVideoId = sanitizeYouTubeVideoId(msg.videoId);
            if (!nextVideoId) {
              sendJson(ws, { type: 'party:error', message: 'Invalid body cam video ID.' });
              return;
            }
            room.mediaType = 'bodycam';
            room.videoId = nextVideoId;
            room.tmdbId = 0;
            room.season = 1;
            room.episode = 1;
            if (typeof msg.title === 'string') {
              room.title = sanitizeTitle(msg.title);
            }
            room.posterPath =
              sanitizePosterPath(msg.posterPath) ||
              `https://i.ytimg.com/vi/${nextVideoId}/hqdefault.jpg`;
          } else {
            const nextId = clampPositiveInt(msg.tmdbId, 1, 999999999, room.tmdbId);
            if (!nextId) {
              sendJson(ws, { type: 'party:error', message: 'Invalid title ID.' });
              return;
            }
            room.mediaType = nextType;
            room.videoId = '';
            room.tmdbId = nextId;
            room.season = nextType === 'tv' ? clampPositiveInt(msg.season, 1, 200, 1) : 1;
            room.episode = nextType === 'tv' ? clampPositiveInt(msg.episode, 1, 2000, 1) : 1;
            if (typeof msg.title === 'string') {
              room.title = sanitizeTitle(msg.title);
            }
            if ('posterPath' in msg) {
              room.posterPath = sanitizePosterPath(msg.posterPath);
            }
          }

          room.playbackSeconds = clampFinite(msg.playbackSeconds, 0, 86400, 0);
          room.isPlaying = typeof msg.isPlaying === 'boolean' ? msg.isPlaying : true;
          room.updatedAtMs = now;
          room.lastActivityAtMs = now;

          const mediaChanged =
            prevType !== room.mediaType ||
            prevId !== room.tmdbId ||
            prevVideoId !== room.videoId ||
            (room.mediaType === 'tv' && (prevSeason !== room.season || prevEpisode !== room.episode));
          if (mediaChanged) {
            const label =
              room.mediaType === 'tv'
                ? `${room.title} (S${String(room.season).padStart(2, '0')}E${String(room.episode).padStart(2, '0')})`
                : room.title;
            if (
              prevTitle !== room.title ||
              prevId !== room.tmdbId ||
              prevVideoId !== room.videoId ||
              prevType !== room.mediaType
            ) {
              appendSystemMessage(room, `Host switched to ${label}.`);
            } else if (room.mediaType === 'tv') {
              appendSystemMessage(
                room,
                `Host switched to S${String(room.season).padStart(2, '0')}E${String(room.episode).padStart(2, '0')}.`
              );
            }
          }

          broadcastRoom(room, { type: 'party:state', room: serializeRoom(room) });
          return;
        }

        if (typeof msg.playbackSeconds === 'number') {
          room.playbackSeconds = clampFinite(msg.playbackSeconds, 0, 86400, room.playbackSeconds);
        }
        if (action === 'play') {
          room.isPlaying = true;
        } else if (action === 'pause') {
          room.isPlaying = false;
        } else if (typeof msg.isPlaying === 'boolean') {
          room.isPlaying = msg.isPlaying;
        }

        room.updatedAtMs = now;
        room.lastActivityAtMs = now;

        broadcastRoom(
          room,
          {
            type: 'party:playback',
            action,
            isPlaying: room.isPlaying,
            playbackSeconds: room.playbackSeconds,
            updatedAtMs: now,
            mediaType: room.mediaType,
            tmdbId: room.tmdbId,
            ...(room.videoId ? { videoId: room.videoId } : {}),
            season: room.season,
            episode: room.episode,
            title: room.title,
          },
          meta.memberId
        );
        return;
      }

      if (msgType === 'party:transfer-host') {
        const providedSecret = typeof msg.hostSecret === 'string' ? msg.hostSecret : '';
        if (meta.memberId !== room.hostMemberId || !timingSafeMatch(providedSecret, room.hostSecret)) {
          sendJson(ws, { type: 'party:error', message: 'Only the current host can assign a new host.' });
          return;
        }

        const targetMemberId = typeof msg.targetMemberId === 'string' ? msg.targetMemberId.trim() : '';
        if (!targetMemberId || targetMemberId === room.hostMemberId) {
          sendJson(ws, { type: 'party:error', message: 'Select another viewer in the room to assign as host.' });
          return;
        }

        const targetMember = room.members.get(targetMemberId);
        if (!targetMember) {
          sendJson(ws, { type: 'party:error', message: 'Selected viewer is no longer in the room.' });
          return;
        }

        const previousHost = room.members.get(room.hostMemberId);
        if (room.hostGraceTimer) {
          clearTimeout(room.hostGraceTimer);
          room.hostGraceTimer = null;
        }

        room.hostMemberId = targetMember.id;
        room.hostSecret = crypto.randomBytes(24).toString('hex');
        room.lastActivityAtMs = Date.now();
        for (const member of room.members.values()) {
          member.isHost = member.id === targetMember.id;
        }

        if (previousHost && previousHost.id !== targetMember.id) {
          sendJson(previousHost.socket, { type: 'party:demoted' });
        }
        sendJson(targetMember.socket, {
          type: 'party:promoted',
          hostSecret: room.hostSecret,
        });
        appendSystemMessage(
          room,
          `${previousHost?.displayName || 'The host'} made ${targetMember.displayName} the host.`
        );
        broadcastRoom(room, { type: 'party:state', room: serializeRoom(room) });
        return;
      }

      if (msgType === 'party:queue-add') {
        const member = room.members.get(meta.memberId);
        if (!member) return;

        if (room.queue.length >= MAX_QUEUE_ITEMS) {
          sendJson(ws, {
            type: 'party:error',
            message: `Up Next queue is full (max ${MAX_QUEUE_ITEMS} items).`,
          });
          return;
        }

        const nextType: WatchPartyMediaType =
          msg.mediaType === 'tv'
            ? 'tv'
            : msg.mediaType === 'bodycam'
              ? 'bodycam'
              : 'movie';

        let videoId = '';
        let tmdbId = 0;
        let season = 1;
        let episode = 1;

        if (nextType === 'bodycam') {
          videoId = sanitizeYouTubeVideoId(msg.videoId);
          if (!videoId) {
            sendJson(ws, { type: 'party:error', message: 'Invalid body cam video ID.' });
            return;
          }
        } else {
          tmdbId = clampPositiveInt(msg.tmdbId, 1, 999999999, 0);
          if (!tmdbId) {
            sendJson(ws, { type: 'party:error', message: 'Invalid title ID.' });
            return;
          }
          if (nextType === 'tv') {
            season = clampPositiveInt(msg.season, 1, 200, 1);
            episode = clampPositiveInt(msg.episode, 1, 2000, 1);
          }
        }

        const alreadyQueued = room.queue.some((item) => {
          if (item.mediaType !== nextType) return false;
          if (nextType === 'bodycam') return item.videoId === videoId;
          if (nextType === 'tv') {
            return item.tmdbId === tmdbId && item.season === season && item.episode === episode;
          }
          return item.tmdbId === tmdbId;
        });

        if (alreadyQueued) {
          sendJson(ws, {
            type: 'party:error',
            message: 'That title is already in the Up Next queue.',
          });
          return;
        }

        const title = sanitizeTitle(msg.title);
        const posterPath =
          sanitizePosterPath(msg.posterPath) ||
          (nextType === 'bodycam' ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

        const now = Date.now();
        const queueItem: WatchPartyQueueItem = {
          id: crypto.randomUUID(),
          mediaType: nextType,
          tmdbId,
          ...(videoId ? { videoId } : {}),
          season,
          episode,
          title,
          posterPath,
          addedByMemberId: member.id,
          addedByName: member.displayName,
          addedAtMs: now,
        };

        room.queue.push(queueItem);
        room.lastActivityAtMs = now;

        const label =
          nextType === 'tv'
            ? `${title} (S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')})`
            : title;
        appendSystemMessage(room, `${member.displayName} queued ${label}.`);
        broadcastRoom(room, { type: 'party:state', room: serializeRoom(room) });
        return;
      }

      if (msgType === 'party:queue-remove') {
        const itemId = typeof msg.itemId === 'string' ? msg.itemId.trim() : '';
        if (!itemId) return;

        const idx = room.queue.findIndex((item) => item.id === itemId);
        if (idx === -1) return;

        const item = room.queue[idx];
        const providedSecret = typeof msg.hostSecret === 'string' ? msg.hostSecret : '';
        const isAuthorizedHost =
          meta.memberId === room.hostMemberId && timingSafeMatch(providedSecret, room.hostSecret);
        const isItemOwner = item.addedByMemberId === meta.memberId;

        if (!isAuthorizedHost && !isItemOwner) {
          sendJson(ws, {
            type: 'party:error',
            message: 'Only the host or whoever added this item can remove it.',
          });
          return;
        }

        room.queue.splice(idx, 1);
        room.lastActivityAtMs = Date.now();
        broadcastRoom(room, { type: 'party:state', room: serializeRoom(room) });
        return;
      }

      if (msgType === 'party:queue-reorder') {
        const providedSecret = typeof msg.hostSecret === 'string' ? msg.hostSecret : '';
        if (meta.memberId !== room.hostMemberId || !timingSafeMatch(providedSecret, room.hostSecret)) {
          sendJson(ws, { type: 'party:error', message: 'Only the room host can reorder the queue.' });
          return;
        }

        const itemId = typeof msg.itemId === 'string' ? msg.itemId.trim() : '';
        const direction =
          msg.direction === 'up' || msg.direction === 'down' || msg.direction === 'top'
            ? msg.direction
            : '';
        if (!itemId || !direction) return;

        const idx = room.queue.findIndex((item) => item.id === itemId);
        if (idx === -1) return;

        if (direction === 'up' && idx > 0) {
          const [moved] = room.queue.splice(idx, 1);
          room.queue.splice(idx - 1, 0, moved);
        } else if (direction === 'down' && idx < room.queue.length - 1) {
          const [moved] = room.queue.splice(idx, 1);
          room.queue.splice(idx + 1, 0, moved);
        } else if (direction === 'top' && idx > 0) {
          const [moved] = room.queue.splice(idx, 1);
          room.queue.unshift(moved);
        } else {
          return;
        }

        room.lastActivityAtMs = Date.now();
        broadcastRoom(room, { type: 'party:state', room: serializeRoom(room) });
        return;
      }

      if (msgType === 'party:queue-play') {
        const providedSecret = typeof msg.hostSecret === 'string' ? msg.hostSecret : '';
        if (meta.memberId !== room.hostMemberId || !timingSafeMatch(providedSecret, room.hostSecret)) {
          sendJson(ws, { type: 'party:error', message: 'Only the room host can play from the queue.' });
          return;
        }

        if (room.queue.length === 0) return;

        const requestedId = typeof msg.itemId === 'string' ? msg.itemId.trim() : '';
        const idx = requestedId
          ? room.queue.findIndex((item) => item.id === requestedId)
          : 0;
        if (idx === -1) return;

        const [nextItem] = room.queue.splice(idx, 1);
        const now = Date.now();

        room.mediaType = nextItem.mediaType;
        room.tmdbId = nextItem.mediaType === 'bodycam' ? 0 : nextItem.tmdbId;
        room.videoId = nextItem.mediaType === 'bodycam' ? nextItem.videoId || '' : '';
        room.season = nextItem.mediaType === 'tv' ? nextItem.season : 1;
        room.episode = nextItem.mediaType === 'tv' ? nextItem.episode : 1;
        room.title = nextItem.title;
        room.posterPath = nextItem.posterPath ?? null;
        room.playbackSeconds = 0;
        room.isPlaying = true;
        room.updatedAtMs = now;
        room.lastActivityAtMs = now;

        const label =
          nextItem.mediaType === 'tv'
            ? `${nextItem.title} (S${String(nextItem.season).padStart(2, '0')}E${String(nextItem.episode).padStart(2, '0')})`
            : nextItem.title;
        appendSystemMessage(room, `Up Next: ${label}.`);
        broadcastRoom(room, { type: 'party:state', room: serializeRoom(room) });
      }
    });

    ws.on('close', () => {
      detachFromRoom(ws, meta, false);
    });
  });

  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      const meta = socketMetaMap.get(client);
      if (!meta) continue;
      if (!meta.isAlive) {
        client.terminate();
        continue;
      }
      meta.isAlive = false;
      client.ping();
    }
    evictStaleRooms();
  }, 25_000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });
}
