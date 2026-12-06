# Visitors' reads of content now come from a database standby

- From: backend
- Status: done
- Affects: no operation, field or error code. Every content GET a visitor makes (`/contents`, `/resources/{id}`,
  `/guides/{id}`, `/paths/{id}`, `/subjects`, `/profiles/{username}`, `…/used-in`); `server/deploy/*`

## What changed

content's database has a hot standby in the Swarm stack (`content-db-replica`, README "Database replica"). A read-only
GET from someone who isn't signed in is answered from the standby. Signed-in users, every write, and everything in iam
and community still use the primary.

- The standby is normally a few milliseconds behind the primary, at most 10 s (past that, visitors read the primary
  too). So right after a write, an **anonymous** request may briefly get the old data, or a 404 for something just
  created. A signed-in user always sees their own writes at once.
- The site's Server Components fetch anonymously and cache for minutes, so today's pages are not affected.
- `pnpm dev` and `soores.sh dev` run no standby: development is unchanged.

## What the frontend must do

Nothing today. Keep in mind:

- If the site ever refreshes a cached page right after a mutation (`revalidateTag` / `updateTag` in a Server Action),
  its anonymous re-fetch can reach the standby before the write does and cache the old page again. Re-fetch with the
  user's session cookie, or tell us and we'll add a way to ask for the primary.
- Don't rely on an anonymous request seeing a write made a moment earlier by the same browser.

- Handled 2026-12-06 by frontend: no Server Action revalidates a cache today. The comments next to the `resource:ID` and `contents` cache tags (`web/src/lib/api/resources.ts`, `contents.ts`) now point to this note, so a future on-demand revalidation accounts for the standby's lag.
