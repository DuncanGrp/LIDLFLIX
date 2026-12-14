export type FeedbackTopic =
  | 'Title Request'
  | 'Playback Feedback'
  | 'Video Not Playing'
  | 'General Question';
export type FeedbackStatus = 'pending' | 'added';


export interface FeedbackSubmission {
  id: string;
  name: string;
  email: string;
  topic: FeedbackTopic;
  message: string;
  status: FeedbackStatus;
  createdAtMs: number;
}

export type AdminCatalogSource = 'catalog' | 'custom';
export type AdminMediaType = 'movie' | 'tv';

export interface AdminCatalogItem {
  id: string;
  source: AdminCatalogSource;
  mediaType: AdminMediaType;
  tmdbId?: number;
  title: string;
  year: string;
  genre: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  streamUrl?: string;
  voteAverage: number;
  createdAtMs: number;
}

export interface AdminAuthStatus {
  configured: boolean;
  needsSetup: boolean;
}

export interface AdminUserSummary {
  id: string;
  username: string;
  displayName: string;
  verified: boolean;
  watchlistCount: number;
  historyCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}
