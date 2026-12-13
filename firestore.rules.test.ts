/**
 * Security rules specification test cases for Lidlflix.
 * Verifies the "Dirty Dozen" adversarial payloads defined in security_spec.md.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Read',
    operation: 'get',
    path: '/users/userA/watchlist/film_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-User List Scraping',
    operation: 'list',
    path: '/users/userA/history',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/users/userA/watchlist/film_1',
    auth: { uid: 'userA', email_verified: false },
    payload: { mediaId: 'film_1', ownerId: 'userA', addedAt: 'SERVER_TIME' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Owner ID Spoofing',
    operation: 'create',
    path: '/users/userA/customMedia/m_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'm_1', ownerId: 'userB', mediaType: 'movie', title: 'Spoof' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow Ghost Field',
    operation: 'create',
    path: '/users/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userA', displayName: 'Tester', photoUrl: '', isAdmin: true, updatedAt: 'SERVER_TIME' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Javascript Scheme Injection',
    operation: 'create',
    path: '/users/userA/customMedia/m_2',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      id: 'm_2',
      ownerId: 'userA',
      mediaType: 'movie',
      title: 'XSS Movie',
      year: 2024,
      genre: 'Horror',
      creator: 'Test',
      synopsis: 'Test',
      runtimeMinutes: 90,
      embedUrl: 'javascript:alert(1)',
      sourceUrl: 'https://example.com',
      posterAsset: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Movie Without Embed URL',
    operation: 'create',
    path: '/users/userA/customMedia/m_3',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      id: 'm_3',
      ownerId: 'userA',
      mediaType: 'movie',
      title: 'Empty Movie',
      year: 2024,
      genre: 'Drama',
      creator: 'Test',
      synopsis: 'Test',
      runtimeMinutes: 90,
      embedUrl: '',
      sourceUrl: '',
      posterAsset: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned TV Episode',
    operation: 'create',
    path: '/users/userA/customMedia/nonexistent_show/episodes/ep_1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      id: 'ep_1',
      ownerId: 'userA',
      mediaId: 'nonexistent_show',
      seasonNumber: 1,
      episodeNumber: 1,
      title: 'Pilot',
      runtimeMinutes: 45,
      embedUrl: 'https://archive.org/embed/test',
      sourceUrl: 'https://archive.org/details/test',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Episode Attached To Movie',
    operation: 'create',
    path: '/users/userA/customMedia/movie_1/episodes/ep_1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      id: 'ep_1',
      ownerId: 'userA',
      mediaId: 'movie_1',
      seasonNumber: 1,
      episodeNumber: 1,
      title: 'Invalid Ep',
      runtimeMinutes: 45,
      embedUrl: 'https://archive.org/embed/test',
      sourceUrl: 'https://archive.org/details/test',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immortal Field Mutation',
    operation: 'update',
    path: '/users/userA/customMedia/tv_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { mediaType: 'movie', createdAt: 'FAKE_NEW_TIME' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Client Timestamp Spoofing',
    operation: 'create',
    path: '/users/userA/watchlist/film_2',
    auth: { uid: 'userA', email_verified: true },
    payload: { mediaId: 'film_2', ownerId: 'userA', addedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'ID Poisoning & Payload Bloat',
    operation: 'create',
    path: '/users/userA/customMedia/bad.id$123',
    auth: { uid: 'userA', email_verified: true },
    payload: { title: 'A'.repeat(2000) },
    expected: 'PERMISSION_DENIED',
  },
];
