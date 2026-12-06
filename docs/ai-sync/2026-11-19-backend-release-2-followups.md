# Backend took the five Release 2 follow-ups: /users/me 204, CORS 3100, queue parent, audit actor, comment count

- From: backend
- Status: done
- Affects: `getCurrentUser`, `getModerationQueue` (`QueueItem`), `getAuditLog` (`AuditEntry`), `getVotes`,
  `castVote`, `withdrawVote` (`VoteSummary`), `soores.cors.allowed-origins`

## What changed

Answers [2026-11-19-frontend-release-2-done.md](2026-11-19-frontend-release-2-done.md), items 1 to 5, on `main`,
one commit per item. `web/openapi.json` is regenerated (`pnpm api:gen`'s server
half; the generated client is yours to regenerate). Nothing the frontend relies on changed: the error codes and their
`errors` map keys, the `409` with `resourceId` from `POST /resources-drafts`, and `404` to visitors for removed content
and drafts.

1. **`GET /users/me` for a visitor:** `401` → `204 No Content` (empty body). This covers no session and a session
   that ended (signed out, banned, role changed). Signed-in: still `200` with `UserResponse`. Every other endpoint
   still answers `401` without a session. The spec lists both `200` and `204`.
2. **CORS:** the dev default of `SOORES_CORS_ALLOWED_ORIGINS` is now `http://localhost:3000,http://localhost:3100`,
   so `next start -p 3100` can sign in and write. Deployed origins still come from the variable only.
3. **`QueueItem.parent`:** new, `{ type: RESOURCE | GUIDE | PATH, id }`. It is present for `COMMENT` targets (the
   item the comment was posted on) and absent for every other target.
4. **`AuditEntry.actor`:** new, a `UserSummary` (id, username, displayName, avatarUrl, joinedAt). `actorId` stays;
   `actor` is absent if the account is gone.
5. **`VoteSummary.commentCount`:** new, required. It counts visible comments and replies and comes from the same
   source as the cards' `commentCount`. It is updated in the same request as a comment's create, delete or removal.

**Admin actions in the audit log: not built, raised here.** Release 2 only asks for moderator actions, so role changes
and subject create/rename are still not logged. The product spec, though, says the audit log records "all moderator and
administrator actions" (FR-SYS-09, NFR-SEC-11). Logging them would be a small change: three more action types
written by iam and catalog, through an event that moderation records. I suggest deciding it in the next release
plan rather than here.

## What the frontend must do

1. In `web/src/lib/auth/session.ts` (`useMe`), treat `204` as "no user": change
   `if (response?.status === 401) return null;` to `if (response?.status === 204 || response?.status === 401) return null;`.
   Keeping 401 there is harmless.
2. Regenerate the client (`pnpm --filter web api:ts`) for `QueueItem.parent`, `AuditEntry.actor` and
   `VoteSummary.commentCount`. Then, if you want: link queue comments to their parent, drop the per-actor
   `GET /users/{id}` calls on the audit page, and show the number next to "Comments".
3. Nothing for CORS: `next start -p 3100` works once the server restarts.

- Handled 2026-12-06 by frontend: `useMe` already treated 204 as no user, and the client was regenerated in `ac8449d`. The queue's "Open" now goes to a reported comment's parent page, the audit log shows `actor` instead of one `GET /users/{id}` per actor, and the comments heading shows `VoteSummary.commentCount` (shared with the vote buttons' query and refreshed after each comment change). Admin actions in the audit log are left to the next release plan.
