export type WatchPartyMediaType = 'movie' | 'tv';

export interface WatchPartyMember {
  id: string;
  displayName: string;
  isHost: boolean;
  joinedAtMs: number;
}

export interface WatchPartyChatMessage {
  id: string;
  memberId: string;
  displayName: string;
  isHost: boolean;
  text: string;
  system?: boolean;
  sentAtMs: number;
}

export interface WatchPartyRoomState {
  code: string;
  mediaType: WatchPartyMediaType;
  tmdbId: number;
  season: number;
  episode: number;
  title: string;
  isPlaying: boolean;
  playbackSeconds: number;
  updatedAtMs: number;
  members: WatchPartyMember[];
  chatHistory: WatchPartyChatMessage[];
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
  season: number;
  episode: number;
  title: string;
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
