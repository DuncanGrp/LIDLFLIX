export type WatchPartyMediaType = 'movie' | 'tv' | 'bodycam';

export interface WatchPartyMember {
  id: string;
  displayName: string;
  isHost: boolean;
  joinedAtMs: number;
  avatarUrl?: string;
  verified?: boolean;
  day1Blessed?: boolean;
}

export interface WatchPartyChatMessage {
  id: string;
  memberId: string;
  displayName: string;
  isHost: boolean;
  text: string;
  system?: boolean;
  sentAtMs: number;
  avatarUrl?: string;
  verified?: boolean;
  day1Blessed?: boolean;
}

export interface WatchPartyQueueItem {
  id: string;
  mediaType: WatchPartyMediaType;
  tmdbId: number;
  videoId?: string;
  season: number;
  episode: number;
  title: string;
  posterPath?: string | null;
  addedByMemberId: string;
  addedByName: string;
  addedAtMs: number;
}

export interface WatchPartyRoomState {
  code: string;
  mediaType: WatchPartyMediaType;
  tmdbId: number;
  videoId?: string;
  season: number;
  episode: number;
  title: string;
  posterPath?: string | null;
  isPlaying: boolean;
  playbackSeconds: number;
  updatedAtMs: number;
  members: WatchPartyMember[];
  chatHistory: WatchPartyChatMessage[];
  queue: WatchPartyQueueItem[];
}

export type WatchPartySyncAction =
  | 'play'
  | 'pause'
  | 'seek'
  | 'heartbeat'
  | 'change-media';

export interface WatchPartyPlaybackEvent {
  action: WatchPartySyncAction;
  isPlaying: boolean;
  playbackSeconds: number;
  updatedAtMs: number;
  mediaType: WatchPartyMediaType;
  tmdbId: number;
  videoId?: string;
  season: number;
  episode: number;
  title: string;
  posterPath?: string | null;
}

export interface WatchPartyReactionEvent {
  id: string;
  emoji: string;
  displayName: string;
  memberId: string;
  sentAtMs: number;
}

export interface WatchPartyTypingEvent {
  memberId: string;
  displayName: string;
  isTyping: boolean;
}

export type WatchPartyServerMessage =
  | {
      type: 'party:joined';
      memberId: string;
      isHost: boolean;
      room: WatchPartyRoomState;
    }
  | {
      type: 'party:state';
      room: WatchPartyRoomState;
    }
  | ({
      type: 'party:playback';
    } & WatchPartyPlaybackEvent)
  | {
      type: 'party:chat';
      message: WatchPartyChatMessage;
    }
  | {
      type: 'party:reaction';
      reaction: WatchPartyReactionEvent;
    }
  | {
      type: 'party:typing';
      typing: WatchPartyTypingEvent;
    }
  | {
      type: 'party:promoted';
      hostSecret: string;
    }
  | {
      type: 'party:demoted';
    }
  | {
      type: 'party:error';
      message: string;
    };
