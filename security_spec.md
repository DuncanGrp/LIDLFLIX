# Lidlflix Security Specification

## 1. Data Invariants
1. **Owner & Admin Isolation**: Private account records (`/users/{userId}`) and personal subcollections (`/watchlist`, `/history`, `/customMedia`, `/episodes`) are strictly restricted to the verified owner (`request.auth.uid == userId`) or the verified admin (`isAdmin()`). Public display profiles (`/publicProfiles/{userId}`) contain zero PII and only allow single-doc `get` lookups (listing all users requires `isAdmin()`).
2. **Self-Verification & Suspension Protection**: Standard users MUST create profiles with `verified == false` and `suspended == false` (if present), and are strictly prevented from modifying `verified` or `suspended` on `/users/{userId}` or `/publicProfiles/{userId}`. Only `isAdmin()` can toggle `verified` or `suspended`.
3. **Comment Ownership & Moderation**: Only verified signed-in users (`email_verified == true`) can create `/comments/{commentId}` with `authorId == request.auth.uid` and `createdAt == request.time`. Only the comment author or `isAdmin()` can delete a comment.
4. **Admin Catalog, Featured Films, Site Config & Feedback Protection**: `/catalogItems`, `/featuredFilms`, and `/siteConfig/global` can only be written or deleted by `isAdmin()`. `/feedback` entries allow validated public `create` with `status == 'pending'`, while reading, updating status, and deleting feedback require `isAdmin()`.
5. **Failed Stream Reports & Watch Analytics**: `/streamReports` entries allow validated `create` only with `status == 'open'`, `createdAt == request.time`, and accurate `reporterUid` (matching `request.auth.uid` if signed in, or `''` if guest); reading, resolving, and deleting reports require `isAdmin()`. `/mediaStats` allows single-document watch counter creation (`watchCount == 1`) and strict monotonic increments (`watchCount == existing().watchCount + 1`) while bulk listing and deleting require `isAdmin()`.
6. **URL, ID & Temporal Integrity**: All custom `streamUrl`, `embedUrl`, `sourceUrl`, `posterUrl`, `backdropUrl`, `announcementCtaUrl`, and `photoUrl` fields reject `javascript:`, `data:`, and `http://` schemes. All IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string has explicit `.size()` bounds, and timestamps match `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Private Read**: Signed-out request reading `/users/userA/watchlist/film_1`, `/feedback`, or `/streamReports` -> `PERMISSION_DENIED`.
2. **Cross-User List Scraping**: `userB` attempting `list` on `/users`, `/publicProfiles`, `/feedback`, `/streamReports`, `/mediaStats`, or `/users/userA/history` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Signed-in user with `email_verified: false` creating `/comments/c1` or `/users/userA/watchlist/film_1` -> `PERMISSION_DENIED`.
4. **Self-Verification / Unsuspension Privilege Escalation**: `userA` setting `verified: true` or `suspended: false` on `/users/userA` or `/publicProfiles/userA` -> `PERMISSION_DENIED`.
5. **Admin Email Spoofing**: Attacker with `email: "tylertroth2929@gmail.com"` and `email_verified: false` reading `/feedback` or writing `/catalogItems`, `/siteConfig/global`, or `/featuredFilms` -> `PERMISSION_DENIED`.
6. **Comment Author Spoofing**: `userA` posting `/comments/c1` with `authorId: "userB"` -> `PERMISSION_DENIED`.
7. **Feedback / Stream Report Status Spoofing**: Public visitor creating `/feedback/f1` with `status: "added"` or `/streamReports/r1` with `status: "resolved"` -> `PERMISSION_DENIED`.
8. **Shadow Ghost Field**: `userA` adding `isAdmin: true` or extra fields to `/users/userA` or `/publicProfiles/userA` -> `PERMISSION_DENIED`.
9. **Javascript Scheme Injection**: Writing `streamUrl: "javascript:alert(1)"` in `/catalogItems` or `announcementCtaUrl: "javascript:alert(1)"` in `/siteConfig/global` -> `PERMISSION_DENIED`.
10. **Watch Count Tampering**: Client updating `/mediaStats/movie_550` with `watchCount: 99999` instead of `existing().watchCount + 1` -> `PERMISSION_DENIED`.
11. **Backdated Timestamp Spoofing**: Submitting client-chosen `createdAt` or `addedAt` instead of `request.time` -> `PERMISSION_DENIED`.
12. **ID Poisoning & Payload Bloat**: Submitting an invalid document ID `../../hack` or a 5,000-character comment `text` -> `PERMISSION_DENIED`.
13. **Persistent Pre-Roll Media Integrity**: `/introMedia/active` and `/introMedia/active/chunks/{chunkId}` only allow `isAdmin()` to create, update, or delete validated manifests (`sizeBytes <= 62914560`, `chunkCount <= 86`, valid SHA-256) and bounded binary chunks (`chunk_0`..`chunk_85`, `bytes` size `<= 800000`), while exposing single-document read-only `get` so servers can hydrate the intro MP4 across restarts without IAM.

