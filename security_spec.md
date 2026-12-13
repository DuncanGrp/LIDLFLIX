# Lidlflix Security Specification

## 1. Data Invariants
1. **Owner Isolation**: Every user document and subcollection (`/users/{userId}/watchlist`, `/users/{userId}/history`, `/users/{userId}/customMedia`, `/users/{userId}/customMedia/{mediaId}/episodes`) is strictly private to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. **Identity Integrity**: Every written document's `uid` or `ownerId` must equal `request.auth.uid`, and `ownerId` / `createdAt` / `mediaId` / `id` are immutable after creation.
3. **Episode Master Gate**: A `CustomEpisodeItem` cannot exist without an existing parent `CustomMediaItem` owned by `request.auth.uid` whose `mediaType == 'tv'`.
4. **URL & Protocol Safety**: All custom `embedUrl` and `sourceUrl` values must begin with `https://` and stay within 500 characters (`javascript:`, `data:`, and `http://` schemes are rejected).
5. **Temporal & Volumetric Integrity**: All `createdAt`, `updatedAt`, `addedAt`, and `lastWatchedAt` timestamps must match `request.time`; all string fields have explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Signed-out request reading `/users/userA/watchlist/film1` -> `PERMISSION_DENIED`.
2. **Cross-User Spoofed Read**: `userB` attempting `get` or `list` on `/users/userA/history` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Signed-in user with `email_verified: false` writing a custom movie -> `PERMISSION_DENIED`.
4. **Owner ID Spoofing**: `userA` writing `ownerId: "userB"` inside `/users/userA/customMedia/m1` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field**: `userA` adding `isAdmin: true` to `/users/userA` or `customMedia/m1` -> `PERMISSION_DENIED`.
6. **Javascript Scheme XSS Injection**: `userA` submitting `embedUrl: "javascript:alert(1)"` -> `PERMISSION_DENIED`.
7. **Movie Without Embed URL**: `userA` creating `mediaType: "movie"` with `embedUrl: ""` -> `PERMISSION_DENIED`.
8. **Orphaned TV Episode**: `userA` creating an episode under a non-existent `customMedia/missing` -> `PERMISSION_DENIED`.
9. **Episode Under a Movie**: `userA` creating an episode under a `customMedia` doc whose `mediaType == "movie"` -> `PERMISSION_DENIED`.
10. **Immortal Field Mutation**: `userA` updating `createdAt` or `mediaType` on an existing `customMedia` doc -> `PERMISSION_DENIED`.
11. **Backdated Timestamp Spoofing**: `userA` setting `addedAt` to a client-chosen past timestamp instead of `request.time` -> `PERMISSION_DENIED`.
12. **Resource Exhaustion / ID Poisoning**: `userA` writing a 10KB `title` or an invalid document ID `../../hack` -> `PERMISSION_DENIED`.
