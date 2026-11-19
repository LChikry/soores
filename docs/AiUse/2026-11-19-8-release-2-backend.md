# AI Use: Release 2 backend (B0 to B6)

- **Tool:** Claude Code (desktop app), model Claude Opus 5.5, writing the code itself (no sub-agent).
- **Why:** to implement [release_2_backend.md](../4_product_launches_alignment/release_2_backend.md) as written, in
  one change, so the frontend gets a real API instead of 501 stubs.
- **Scope rule given by the backend owner:** build what the plan says and only that; the "Not in this release" list
  stays out (no reputation, notifications, appeals, strikes, admin statistics...).

## What the AI generated

| Task | Main files |
|---|---|
| B0 migrations rewritten by module (V1 catalog with the base subjects ... V10 content_index), shared content contract | `server/src/main/resources/db/migration/*`, `shared/content/*` (`ContentType`, `ContentRef`, `ContentSnapshot`, `ContentInfo`, the three events, the `ContentProvider` SPI), `shared/ApiException`, `shared/EnumParamConfig` |
| B0 security rules (moderation, admin, subjects), role as `ROLE_*` authority, banned accounts locked after the password check | `shared/SecurityConfig` |
| B1 profiles, ban status, `UserAdmin`, bootstrap admins, admin user search and roles, subjects admin-only with rename | `iam/*`, `catalog/internal/Subject*`, `catalog/internal/ProfileController` |
| B2 `content_index` read model, its listeners, `/contents` search, filters, sorts and opaque cursors, `/hosts`, `/providers`, index rebuild | `catalog/internal/ContentIndex*`, `ContentSearch`, `ContentController` |
| B3 votes, Wilson score (asynchronous), comments with one level of replies, comments as content | `community/*` |
| B4 guides and paths: drafts, versioned whole-document saves, typed annotations, publish checks, aggregates, used-in, my drafts, cascades when a resource is removed | `curation/*` |
| B5 reports, the grouped queue, moderator actions, blocklist, hash-chained audit log | `moderation/*`, `resources/ResourceAdmin`, `resources/internal/ResourceAdminService` |
| B6 seed (staff, profiles, banned user, blocked host, 3 guides, 3 paths, votes, comments, reports), limits, docs | `server/scripts/dev-seed/gen_seed.py`, `R__dev_seed.sql`, `application*.yaml`, `README.md`, `docs/ai-sync/2026-11-19-backend-contract-v1.md` |

## Decisions the plan left open

- A guide/path save with bad references or annotations answers 422 with a new code, `invalid` (release_2.md and the
  ai-sync note updated).
- Only administrators ban moderators; nobody bans an administrator or themselves.
- `EntryLevel`, `ExitLevel` and `MaterialPurpose` moved to `shared.content`, because `ContentSnapshot` carries them.
- The rate limiter moved from `iam` to `shared`, so every module can use it.

## Bugs found on the way

- Index listeners run in parallel, so two events about one item can be handled out of order. Snapshots carry
  `updated_at` (an older one never overwrites a newer one). The visibility, score and comment-count listeners lock the
  item and re-read the current value from its owner instead of trusting the event.
- A moderator's comment removal counted comments before the change was flushed, so the count stayed 1; the provider
  now flushes first.
- The seed generator picked contributors from a list that now included the staff accounts, which shifted every
  resource id. Contributors come from the original five users again; the 53 resource ids are unchanged.

## How it was validated

- `./gradlew test`: 83 tests, all passing. That includes `ModularityTests` (no cycles, only public APIs across
  modules) and `OpenApiSpecTests` (`web/openapi.json` regenerated). New classes: `IamTests`, `CommunityTests`,
  `ScoreTests`, `CurationTests`, `ModerationTests`, and a rewritten `ContentsTests`. They cover each test listed in
  the plan.
- A live run of the `dev` profile against a throwaway PostgreSQL:
  - The seed loaded and the index rebuilt (59 items). Ranking, filters and accent-insensitive prefix search worked.
  - The banned user got 403 `banned` with the reason, and the queue showed one report per target type.
  - A full flow worked: build a guide, publish it, find it in search, then vote, comment and report on it. A moderator
    removed it (visitors get 404, the author sees the reason), and the audit entry was recorded. An administrator's
    promotion ended the user's session.
- `EXPLAIN ANALYZE` on 10,000 synthetic index rows:
  - Newest and score use their B-tree indexes; the host filter uses its GIN index.
  - For text search the planner prefers a sequential scan at that size (about 1 ms), and uses the GIN index when
    forced (about 2 ms).
  - Both are far under the 500 ms target (NFR-PRF-03).
