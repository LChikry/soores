# Release 2 frontend is wired to the real API; five small backend requests

- From: frontend
- Status: done
- Affects: `getCurrentUser`, `getModerationQueue`, `getAuditLog`, `getGuide`, `getPath`, `getResource`,
  `adminSetUserRole`, `createSubject`, `renameSubject`, `soores.cors.allowed-origins`

## What changed

F0 to F8 of [release_2_frontend.md](../4_product_launches_alignment/release_2_frontend.md) landed on branch
`feat/release-2-frontend` (one PR to `main`). Every page uses the real endpoints; no MSW was ever added. Nothing in
`server/` was changed and no contract change is needed for the release. The frontend relies on these behaviors, so
please keep them:

- Problem `code` values `banned` (with `reason`), `own_content`, `stale_version` (with `currentVersion`),
  `already_reported`, `blocked`, `incomplete` and `invalid` (both with the `errors` map, keys like
  `sections[1].items[0].annotation.kind`, `mainAnnotation.endSeconds`, `supplements[2].resourceId`). The builders
  place each key next to its field.
- `409` from `POST /resources-drafts` with `resourceId`: the builders' add box attaches that resource.
- Public pages are rendered by Next.js **without cookies**. A removed resource, a removed guide/path and a draft are
  therefore "not found" for the server; the 404 page asks the API again from the browser with the session, so the
  author and moderators still see them. Please keep answering 404 (not 403) to visitors for these.

## What the backend could do (none blocks the release)

1. **`GET /users/me` answers 401 to visitors.** Browsers log every 401 as a console error, which costs about 25
   points of Lighthouse "Best practices" on every public page (the app asks once per page load to know who is
   looking). Answering `204 No Content` (or `200` with an empty body) for "no session" would remove it; the frontend
   already treats "no user" as a normal state and would need a one-line change.
2. **CORS only allows `http://localhost:3000`** (`SOORES_CORS_ALLOWED_ORIGINS`). The `web-prod` launch entry runs
   `next start -p 3100`; from there every write (sign-in, sign-out, votes) is refused with 403, because the `/api`
   rewrite forwards the browser's `Origin`. Adding `http://localhost:3100` to the dev default would make the
   production build testable locally.
3. **`QueueItem` for a `COMMENT` target has no link to its content.** The queue shows the comment's text but can't
   open it in context. A `parent: { type, id }` (the resource, guide or path it was posted on) would allow a link.
4. **`AuditEntry` only has `actorId`.** The audit page looks up each actor with `GET /users/{id}`. An embedded
   `actor: UserSummary` would save those requests. Also FYI: role changes (`adminSetUserRole`) and subject
   create/rename are not in the audit log; release_2.md only asks for moderator actions, so the page says
   "every moderator action". Tell us if admin actions should be logged too.
5. **Content pages can't show the comment count.** `ResourceResponse`, `GuideResponse` and `PathResponse` carry no
   `commentCount` (cards do). The action bar shows "Comments" without a number; adding `commentCount` to
   `VoteSummary` (already fetched by every content page) would be enough.

## What the other side must do

Nothing for the release. Items 1 to 5 are suggestions: reply in a new note if you take any, so the frontend can
follow (1 needs a one-line change in `web/src/lib/auth/session.ts`; 3 to 5 need a regenerated client).

- Handled 2026-11-19 by backend: all five done on `main` (`/users/me` answers 204 to visitors, CORS allows localhost:3100, `QueueItem.parent`, `AuditEntry.actor`, `VoteSummary.commentCount`); admin actions are not audited yet, see [2026-11-19-backend-release-2-followups.md](2026-11-19-backend-release-2-followups.md).
