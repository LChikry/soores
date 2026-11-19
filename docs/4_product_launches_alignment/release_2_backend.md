# Release 2: Backend plan (`server/`)

Read [release_2.md](release_2.md) first: it holds the decisions, data model and API contract this plan implements.
Before every work session, read new notes in [`docs/ai-sync/`](../ai-sync/README.md); after any change the frontend
must know about, write one.

**Order matters.** B0 unblocks the frontend, so it comes first and lands by the middle of day 2. After that, the order
follows what the frontend needs real (see "Unblocks" on each task).

Conventions to keep from Release 1: ULID ids, `@Schema(requiredMode = REQUIRED)` on never-null fields,
`operationId` on every endpoint, problem-details errors, Testcontainers integration tests, `ModularityTests` green,
a comment on each class saying why it exists.

---

## B0. Schema rewrite, contract stubs, security rules (days 1–2)

**Unblocks:** all frontend work (generated client).

1. **Rewrite migrations** (no data migration needed, `pnpm db:reset` after):
   - fold `V7__draft_owner.sql` into `V2`, move the base subject list from `R__dev_seed.sql` into `V1`;
   - add the new columns and tables from release_2.md "Data model", grouped by module
     (`V1 catalog`, `V2 resources`, `V3 iam`, `V4 sessions`, `V5 events`, `V6 search`, then `V7 curation`,
     `V8 community`, `V9 moderation`, `V10 content_index`).
2. **Create the new module packages** `curation`, `community`, `moderation` (each with `internal/`), and the shared
   contract `com.soores.shared.content`: `ContentType`, `ContentRef`, `ContentSnapshot`, `ContentInfo`, the three
   events, and the `ContentProvider` SPI.
3. **Stub every new controller** with its final request/response records and `operationId`, method bodies throwing a
   `501` (`ResponseStatusException(NOT_IMPLEMENTED)`). Include the changed shapes of existing endpoints
   (`ContentCard` new fields, `UserResponse` new fields, resource `status`, `/contents` new params).
   Enums for reasons, annotation kinds, sorts and periods must be real Java enums so the TypeScript types list them.
4. **Annotation schema:** one `Annotation` record with `kind` (nullable enum `TIME_RANGE | ITEM_RANGE | SECTIONS`),
   `startSeconds`, `endSeconds`, `fromItem`, `toItem`, `sections`, `note`. (A flat record generates simpler TypeScript
   than a polymorphic one.)
5. **Security rules** in `SecurityConfig`: public GETs from the contract table; `/api/v1/moderation/**` →
   `hasAnyRole('MODERATOR','ADMINISTRATOR')`; `/api/v1/admin/**`, `POST/PATCH /subjects` → `hasRole('ADMINISTRATOR')`.
   Make sure the user's role becomes a `ROLE_*` authority at sign-in.
6. Run `pnpm api:gen`, commit `web/openapi.json`, and write `docs/ai-sync/2026-11-20-backend-contract-v1.md` listing
   every new `operationId`.

**Done when:** the app boots, all tests pass, Swagger UI lists every endpoint, and each new one answers 501.

## B1. iam: profiles, roles, bans, admins; subjects admin-only (days 2–3)

**Unblocks:** F6 profile/settings, F7 admin users, role-aware UI everywhere.

- `User`: `bio`, `avatarUrl`, `links`, `status`, `bannedAt`, `banReason`. `UserDirectory.UserSummary.avatarUrl`
  filled for real.
- `PATCH /users/me` with validation (username rules as sign-up, `avatarUrl` must be `https://`, ≤ 5 links, each
  `https://`). `GET /profiles/{username}` (case-insensitive) with contribution counts read from `content_index`
  through a small catalog API, or left at 0 until B2 lands.
- `UserAdmin` (public iam API): `ban(userId, reason)`, `unban(userId, reason)`, `setRole(userId, role)`.
  Ban and role change delete the user's rows in `SPRING_SESSION` (`FindByIndexNameSessionRepository`
  by principal name). Sign-in of a banned account answers 403 with `code: "banned"` and the reason.
- `soores.bootstrap-admins` property + `ApplicationRunner` that promotes those emails to `ADMINISTRATOR`.
- `GET /admin/users`, `PUT /admin/users/{id}/role` (only `USER`/`MODERATOR`; can't change own role; can't touch
  another admin).
- Subjects: `GET /subjects` public, `POST` admin-only, `PATCH /subjects/{id}` rename (unique name, 409 on clash).
- Dev seed: one admin (`admin@soores.test`) and one moderator (`mod@soores.test`), same dev password as the others;
  bios, avatars and links on the existing users.

**Tests:** profile edit, username clash, banned sign-in refused and sessions gone, role change takes effect,
non-admin gets 403 on admin endpoints.

## B2. Content index, search filters, sorts (days 3–5)

**Unblocks:** F1 search filters (real), F5 ranking, profile/My stuff lists.

- `content_index` entity/repository in `catalog`, with listeners (`@ApplicationModuleListener`) for
  `ContentUpserted`, `ContentVisibilityChanged`, `ContentDeleted`, `ScoreChanged`, `CommentCountChanged`.
  Upsert must be idempotent (events can be redelivered).
- `resources` publishes `ContentUpserted` on create and moderator edit, `ContentVisibilityChanged` on remove/restore.
  Resources' `ContentSnapshot` fills `resource_types`, `host_names`, `provider_names`, `language_codes` with one value.
- `GET /contents` rewritten on `content_index` (replace `ResourceSearch` use): text search with
  `to_tsquery('simple', …)` built from each word as a prefix (`word:*`, joined by `&`, input unaccented and escaped),
  `ts_rank` for `relevance`; every filter from the contract; `period` = `created_at >= now() - interval`;
  only `visible = true`. Opaque cursor = base64 of `(sortValue, id)`.
- `GET /hosts?q=`, `GET /providers?q=` (prefix match, top 20).
- A startup or test helper that rebuilds the index from all owners (`ContentProvider.snapshots()`), handy after seeding
  and for the next milestone's search service.
- Remove the old trigram title index once nothing reads it.

**Tests:** each filter, each sort with paging across two pages, accent/case/prefix search
("algeb" finds "Algèbre"), hidden content excluded. Check `EXPLAIN` uses the indexes on a 10k-row seed (NFR-PRF-03).

## B3. Votes, comments, scores (days 4–6)

**Unblocks:** F2 vote widget and comments, F5 ranking with real scores.

- `community` implements votes: `PUT`/`DELETE /votes/{type}/{id}`, `GET /votes/{type}/{id}` with `myVote`.
  Uses `ContentProvider.find` to check the target exists, is visible, and isn't the voter's own (`403 own_content`).
  Banned users can't vote (their sessions are gone anyway; check status too).
- On each vote change publish an internal `VoteChanged`; an async listener recomputes `content_scores`
  (counts from `votes`, Wilson lower bound with z = 1.96) and publishes `ScoreChanged`. Acknowledge within 200 ms
  (NFR-PRF-07); score visible in search within seconds.
- Comments: create (reply only to a top-level comment), edit/delete own (`DELETED` keeps the row; a deleted parent
  with replies shows "deleted"), list with replies and each commenter's vote. Publish `CommentCountChanged`.
- Implement `ContentProvider` for `COMMENT` (remove/restore/removeAllBy).
- Rate limits via the existing `AttemptLimiter`: votes 60/min, comments 10/min per user (config in `application.yaml`).

**Tests:** vote/change/withdraw, own-content vote refused, score math (5–0 vs 480–20), comment reply depth,
edit someone else's comment refused.

## B4. Guides and paths (days 5–8)

**Unblocks:** F3 and F4 (the longest frontend stretch on mocks; land guides first, then paths).

- Entities, repositories, services for guides, supplements, paths, sections, items, prerequisites.
- `ResourceLookup` (public resources API): `findAll(ids)` → title, url, thumbnail, type, host, provider, language,
  duration, `lastUpdateAt`, visible. Extend or replace `ResourceSearch`.
- `POST` creates an empty draft owned by the caller. `PUT` replaces the whole document (sections/items/supplements
  rebuilt in one transaction), checks `version`, validates annotations against each resource's type, rejects paths
  inside paths, missing or removed references, and more than 50 sections / 200 items.
- `POST …/publish` runs completeness validation (see release_2.md) and returns 422 field errors with
  `code: "incomplete"`.
- `GET` resolves items into display records (resource summary or guide summary, annotation, `removed: true`
  placeholder) and computes aggregates (effective duration with `TIME_RANGE`, distinct hosts/providers/languages/types,
  oldest/newest `lastUpdateAt`).
- On publish, edit of a published item, delete: publish `ContentUpserted` / `ContentDeleted` with the aggregates.
- Listen to resources' `ContentVisibilityChanged`: recompute affected guides/paths (re-publish snapshots); a guide whose
  main resource is removed becomes `visible = false` in the index until edited.
- `GET /resources/{id}/used-in`, `GET /guides/{id}/used-in` (published, visible only).
- `GET /me/drafts`.
- Implement `ContentProvider` for `GUIDE` and `PATH`.

**Tests:** draft → publish → edit → delete; stale version 409; wrong annotation kind 422; incomplete publish 422;
removed resource shows as placeholder and hides a guide; aggregates.

## B5. Reports, moderation, blocklist, audit log (days 7–9)

**Unblocks:** F7 moderation and admin pages, report dialog (real), moderator toolbar.

- `POST /reports`: reason allowed for the target type, target exists (`ContentProvider` or `UserDirectory`),
  one open report per reporter/target (409 `already_reported`), 20/hour per user.
- Queue query grouped by target with counts and reasons, oldest first, cursor paging; target title and author come from
  `ContentProvider.find` / `UserDirectory`.
- Each action is one service method that: calls the owner (`ContentProvider.remove/restore`, `ResourceAdmin.edit`,
  `UserAdmin.ban/unban`, `ResourceAdmin.block/unblock`), resolves the target's open reports, and appends to
  `moderation_actions` with the hash chain, in the same transaction.
- Ban with `removeContent` calls `removeAllBy(userId)` on every `ContentProvider`.
- Blocklist lives in `resources` (`ResourceAdmin.blockUrl/blockHost`): checked in `ResourceDraftService.create`
  (422 `blocked`), and blocking removes matching existing resources.
- `GET /moderation/audit` + a verify method that walks the hash chain (used by a test).

**Tests:** report flow, queue grouping, each action audited and resolves reports, banned user's content removed only
when asked, blocklisted host rejects new drafts and hides existing resources, tampering with an audit row is detected.

## B6. Seed, limits, hardening, docs (days 9–10)

- Dev seed: 3 guides and 3 paths (one with a removed resource), votes spread so ranking is interesting, comments with
  replies, open reports of each target type, one banned user, one blocked host. Rebuild `content_index` after seeding.
- Guide/path save limit 120/min. Review every new endpoint against NFR-SEC-01/02 (who may call it on whose data).
- Update `README.md` (new env var `SOORES_BOOTSTRAP_ADMINS`), `docs/AiUse` log for the release.
- Final `pnpm api:gen`; ai-sync note for any late contract change.

## Not in this release (don't build)

Reputation, vote weights, manipulation detection, CAPTCHA, eligibility rules, link-health jobs, notifications,
appeals, strikes, change proposals, forks, comment upvotes, admin stats, file uploads, Google sign-in.
