# VANTS GAMES Firestore Security Specification (`semiotic-ion-508913-r1`)

## 1. Security Model, PII Isolation & Ownership
- **Database**: Dedicated Firestore database (`ai-studio-vantsgamesweb-ba128e10-3124-4199-bc0b-2872b129cc2b`) in region `europe-west1` under GCP project `semiotic-ion-508913-r1`.
- **Global Default-Deny**: `match /{document=**}` at the root explicitly denies all `read` and `write` operations.
- **Strict Tenant / Owner Isolation**:
  - `/users/{userId}`: Private competitive player preferences (`UserPreferences`). `allow list: if false;` prevents user enumeration. `get`, `create`, `update`, `delete` require `isOwner(userId)`.
  - `/users/{userId}/tactical_notes/{noteId}`: Private player strategy/scrim notes (`TacticalNote`). Strictly `isOwner(userId)`.
  - `/users/{userId}/saved_tournaments/{bookmarkId}`: Private tournament bookmarks (`SavedTournament`). Strictly `isOwner(userId)`.
- **Zero PII & Zero Client-Writable Roles**: No `email`, `phone`, `role`, or `isAdmin` fields are accepted in client-writable documents.
- **Bootstrapped Admin Helper**: `isAdmin()` validates `isVerifiedUser() && request.auth.token.email != null && request.auth.token.email.lower() == 'geimerjhoan099@gmail.com'`.

## 2. Data Invariants
1. **Verified Auth Required**: `request.auth != null && request.auth.token.email_verified == true`.
2. **Document ID Format**: Every wildcard ID (`userId`, `noteId`, `bookmarkId`) MUST match `^[a-zA-Z0-9_-]{1,128}$`.
3. **Immutable Ownership & Timestamps**:
   - On `create`: `ownerId == userId`, `createdAt == request.time`, `updatedAt == request.time`.
   - On `update`: `resource.data.ownerId == userId`, `request.resource.data.ownerId == resource.data.ownerId`, `request.resource.data.createdAt == resource.data.createdAt`, `request.resource.data.updatedAt == request.time`.
   - On `saved_tournaments` `update`: `tournamentSlug` is also immutable (`request.resource.data.tournamentSlug == resource.data.tournamentSlug`).
4. **Exact Key Whitelists**:
   - `UserPreferences`: required `['ownerId', 'gamerTag', 'mainGame', 'region', 'notifyTournaments', 'createdAt', 'updatedAt']`, optional `['preferredRole', 'bio']`; update `affectedKeys()` limited to `['gamerTag', 'mainGame', 'region', 'preferredRole', 'bio', 'notifyTournaments', 'updatedAt']`.
   - `TacticalNote`: required `['ownerId', 'title', 'content', 'gameSlug', 'category', 'pinned', 'createdAt', 'updatedAt']`; update `affectedKeys()` limited to `['title', 'content', 'gameSlug', 'category', 'pinned', 'updatedAt']`.
   - `SavedTournament`: required `['ownerId', 'tournamentSlug', 'tournamentName', 'gameSlug', 'status', 'createdAt', 'updatedAt']`, optional `['reminderNote']`; update `affectedKeys()` limited to `['tournamentName', 'gameSlug', 'reminderNote', 'status', 'updatedAt']`.
5. **Bounded Types & Strict Enums**:
   - `mainGame` / `gameSlug` ∈ `['valorant', 'cs2', 'lol', 'fortnite', 'fc', 'warzone', 'apex', 'rl', 'r6', 'sf6', 'dota2']`.
   - `region` ∈ `['LATAM-N', 'LATAM-S', 'NA', 'EU', 'BR']`.
   - `category` ∈ `['estrategia', 'scrim', 'torneo', 'mapa', 'general']`.
   - `status` ∈ `['seguimiento', 'inscrito', 'completado']`.
   - Strict string length limits on every text field (`gamerTag` 1..32, `preferredRole` 0..40, `bio` 0..280, `title` 1..120, `content` 1..4000, `tournamentSlug` 1..120, `tournamentName` 1..140, `reminderNote` 0..500).

## 3. Dirty Dozen Attack Vectors (Red Team Audit)
1. **Unauthenticated read/write**: Denied by `isVerifiedUser()`.
2. **Unverified email token (`email_verified == false`)**: Denied by `isVerifiedUser()`.
3. **Cross-user access (`/users/victimUid/...`)**: Denied by `request.auth.uid == userId`.
4. **User enumeration (`list /users`)**: Explicitly denied (`allow list: if false;`).
5. **Shadow Update / Mass Assignment (`{ isAdmin: true }` or `{ role: 'admin' }`)**: Denied by `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.
6. **Ownership hijacking on update (changing `ownerId`)**: Denied by `affectedKeys().hasOnly(...)` + `ownerId == resource.data.ownerId`.
7. **Timestamp backdating (`createdAt` or `updatedAt` forged by client)**: Denied by `== request.time` on create/update and immutability of `createdAt`.
8. **Immutable slug tampering on `saved_tournaments`**: Denied by excluding `tournamentSlug` from update `affectedKeys()` and asserting equality with `resource.data.tournamentSlug`.
9. **Oversized payload / DoS (`content` > 4000 chars or `gamerTag` > 32 chars)**: Denied by strict `isValidString` bounds.
10. **Invalid enum poisoning (`mainGame: "hacked"`, `status: "winner"`)**: Denied by strict `in [...]` allowlists.
11. **Path traversal / malformed document IDs (`../admin`, empty, > 128 chars)**: Denied by `isValidId()`.
12. **Subcollection escape (`/users/{uid}/unknown/{doc}`)**: Denied by root catch-all `match /{document=**} { allow read, write: if false; }`.
