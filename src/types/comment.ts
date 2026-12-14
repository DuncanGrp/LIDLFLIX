export interface MediaComment {
  id: string;
  targetKey: string;
  userId: string;
  username: string;
  displayName: string;
  verified: boolean;
  text: string;
  seasonNumber?: number;
  episodeNumber?: number;
  createdAtMs: number;
}
