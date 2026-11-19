# Release 2 backend: the whole contract is real (not 501 stubs)

- From: backend
- Status: done
- Affects: every operationId below, `ContentCard`, `UserResponse`, `ResourceResponse`, `listContents`, `listSubjects`,
  `createSubject`, the dev seed, `SOORES_BOOTSTRAP_ADMINS`

## What changed

B0 to B6 of [release_2_backend.md](../4_product_launches_alignment/release_2_backend.md) landed together, so every
endpoint already answers for real; there was no 501 phase. `web/openapi.json` is regenerated. The generated client
(`pnpm --filter web api:ts`) was **not** run: that is frontend code.

**New operationIds**

- iam: `updateCurrentUser` (PATCH /users/me), `getProfile` (GET /profiles/{username}), `adminListUsers`,
  `adminSetUserRole`
- catalog: `renameSubject` (PATCH /subjects/{id}); `listContents` rewritten (see below)
- resources: `listHosts`, `listProviders`, `getResourceUsedIn`
- curation: `createGuide`, `getGuide`, `saveGuide`, `publishGuide`, `deleteGuide`, `getGuideUsedIn`, `createPath`,
  `getPath`, `savePath`, `publishPath`, `deletePath`, `listMyDrafts`
- community: `getVotes`, `castVote`, `withdrawVote`, `listComments`, `createComment`, `editComment`, `deleteComment`
- moderation: `createReport`, `getModerationQueue`, `dismissReports`, `removeContent`, `restoreContent`,
  `moderateResourceMetadata`, `banUser`, `unbanUser`, `getBlocklist`, `blockUrlOrHost`, `unblockUrlOrHost`,
  `getAuditLog`

**Changed shapes and rules**

- `GET /contents`: the query parameter is now `q` (was `search_query`). Repeatable: `type`, `language`,
  `resourceType`, `host`, `provider`. Also `subjectId, entryLevel, exitLevel, purpose, durationMin, durationMax,
  contributorId, sort (relevance|newest|score|longest|shortest), period (week|month|all), cursor, limit`.
  The cursor is opaque and belongs to its sort; a bad one answers 400.
- `ContentCard`: `rankingScore` and `reviewCount` are gone; `netVotes`, `commentCount` and `hosts` (string list) are
  new; the old `host` object is replaced by `hosts`. `itemCount` is set for guides and paths.
- `UserResponse` (`/users/me`, sign-in, sign-up): adds `bio`, `avatarUrl`, `links`, `status` (`ACTIVE|BANNED`).
- `ResourceResponse`: adds `status` (`VISIBLE|REMOVED`) and `removedReason` (author and moderators only). A removed
  resource answers 404 to everyone else.
- `GET /subjects` is public; `POST /subjects` and `PATCH /subjects/{id}` are administrators only (403 otherwise).
  The base subjects come from the `V1` migration, so they exist in every environment.
- Path variables and enum query parameters accept any case (`/votes/resource/ID` = `/votes/RESOURCE/ID`). The
  OpenAPI enums are upper case, except `ContentCard.type` and `/contents?type=`, which stay lower case as in Release 1.
- A comment's `body` is absent when it was deleted or removed (`status` says which). A deleted comment that has
  replies stays as a placeholder.
- Guide and path `GET` responses resolve every item. A removed resource or hidden guide is `removed: true` with no
  title or link. `aggregates` holds duration, hosts, providers, languages, resource types and oldest/newest update.
- A vote response's counts lag the vote by a moment (the score is computed asynchronously); re-read with `getVotes`.

**Error codes** (problem details, field `code`)

| code | status | when |
|---|---|---|
| `banned` | 403 | sign-in with the right password (`reason` field), or a vote, comment or report racing a ban |
| `own_content` | 403 | voting on one's own item |
| `stale_version` | 409 | guide/path save with an old `version` (`currentVersion` field) |
| `already_reported` | 409 | a second open report on the same target |
| `blocked` | 422 | `createResourceDraft` on a blocked URL or website (subdomains too) |
| `incomplete` | 422 | publishing a guide/path that misses something (`errors` map, field → message) |
| `invalid` | 422 | **new, not in release_2.md**: a guide/path save with bad references or annotations (`errors` map) |

**Access** follows the release_2.md table. Additions: only the author publishes; author or moderator saves and
deletes. A moderator can't ban themselves, an administrator, or (unless they are an administrator) another moderator.
An administrator can't change their own role or another administrator's, and can only assign `USER` or `MODERATOR`.

**Seed and config**

- Staff: `admin@soores.test` (ADMINISTRATOR) and `mod@soores.test` (MODERATOR). `omar.h@soores.test` is banned.
  Every seeded user's password is still `soores-dev-password`.
- The seed has 3 guides, 3 paths (the web roadmap has a placeholder item, from the blocked website
  `jakearchibald.com`), about 200 votes, comments with replies, and one open report of each target type.
- `SOORES_BOOTSTRAP_ADMINS` (comma-separated emails) promotes those accounts to ADMINISTRATOR at startup.
- The migrations were rewritten: run `pnpm db:reset` once before `pnpm dev`.

## What the frontend must do

1. `pnpm db:reset`, then `pnpm --filter web api:ts` to regenerate the client from `web/openapi.json`.
2. Rename `search_query` to `q`, and swap `rankingScore`, `reviewCount` and `host` on cards for `netVotes`,
   `commentCount` and `hosts`.
3. Translate the error codes above, including the new `invalid`.
4. Drop MSW handlers as you wire each page: every endpoint is real now.

- Handled 2026-11-19 by frontend: regenerated the client, renamed `search_query` to `q`, cards show `netVotes`, `commentCount` and `hosts` (guides and paths too), every error code (including `invalid`) is translated in en/fr/ar; no MSW was used.
