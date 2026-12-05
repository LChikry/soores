# Product Launches Alignment: Release 2 (feature complete)

Agreed on 2026-11-18. Timebox: 2 weeks (10 working days), ending around 2026-12-02.
After this release the product is "feature complete" for the class project, and the next milestone
(microservices, replicas, load balancers) starts from this codebase.

Companion task lists:

- [release_2_backend.md](release_2_backend.md): what the backend owner builds in `server/`
- [release_2_frontend.md](release_2_frontend.md): what the frontend owner builds in `web/`

Cross-team changes after the contract is frozen go to [`docs/ai-sync/`](../ai-sync/README.md).

## Ground rules

- **Frontend deliverable is `web/`.** `web_exp/` is a personal learning sandbox and is not part of this release.
- **Nothing is deployed, so there is no data migration.** Rewrite the existing `V*.sql` files and the module layout
  freely; `pnpm db:reset` gives everyone a fresh database.
- **Contract first.** By the end of day 2 every new endpoint exists with its final request/response records and
  `operationId`, answering `501 Not Implemented`, and `web/openapi.json` is regenerated (`pnpm api:gen`). After that,
  any contract change gets a note in `docs/ai-sync/` before it is merged.
- **Every new UI string ships in en, fr and ar.** Logical directions only (RTL), as in Release 1.
- **Modularity test stays green** (`ModularityTests`): modules talk through public APIs, the shared SPI, or events.

## Scope

### In

1. Email + password sign-in only (unchanged; Google sign-in is out).
2. Search filters and sorts across resources, guides and paths.
3. Guides and paths: builders with server-side drafts, publish, edit and delete.
4. Up/down votes, comments with one level of replies, reports and sharing on resources, guides and paths.
5. Redesigned resource page; new guide and path pages built on the same layout.
6. Ranking page.
7. Moderator and administrator roles.
8. Public profile page, profile settings, and a "My stuff" page.

### Deferred (not in this release)

Google sign-in, forking guides/paths, comment upvotes ("helpful"), embedded video player, reputation and
reputation-weighted votes, vote-manipulation detection and CAPTCHA, voting eligibility rules (email verification,
account age), link-health and metadata-refresh jobs, notifications and appeals, strikes, change proposals and the
24-hour edit rule, admin statistics dashboard, avatar upload (avatar is a URL), subject proposals by users.

Update 2026-12-05: notifications (push, with Subscribe) are done in
[release_3_notifications.md](release_3_notifications.md). Appeals are still deferred.

## Decisions

### Guides

A guide is **one main resource made into a lesson**:

- own fields: title, description, subject, entry level, exit level, material purpose, prerequisites;
- **one main resource** with a typed annotation (see below);
- a **Markdown body** for notes and exercises (rendered with raw HTML disabled);
- an optional ordered list of **supplementary resources**, each with a typed annotation and a short note.

Aggregated fields (duration, hosts, providers, languages, resource types, oldest/newest `lastUpdateAt`) are computed
by the backend from the resources, never typed by the author.

### Paths

A path is **ordered sections of ordered items**. An item is a resource or a guide, never a path.
Own fields are the same as a guide's (minus the body and main resource). Each section has a title and an optional
description. Each item has a typed annotation (resources) or a note only (guides).

### Typed annotations (creator-added metadata on an item)

Every annotation has an optional `note` (max 500 chars) and at most one typed part:

| Kind | Fields | Allowed for resource type |
|---|---|---|
| `TIME_RANGE` | `startSeconds`, `endSeconds` (either may be empty, start < end) | podcast, panel talk, tutorial, exercise |
| `ITEM_RANGE` | `fromItem`, `toItem` (1-based, from ≤ to) — playlist videos, course lessons | playlist, course |
| `SECTIONS` | `sections`: 1–20 strings (chapter names, headings, "pages 10–24") | article, tutorial, exercise |

The backend rejects a kind not allowed for the resource's type (`422`). Guide items inside a path take a `note` only.
When a `TIME_RANGE` has both ends, the item's effective duration is `end − start`; otherwise it is the resource's.

### Builders and lifecycle

- One input in both builders: **paste a URL or type to search**.
  - Known link or search hit → added immediately.
  - New link → the existing draft flow fetches metadata (`POST /resources-drafts`) and the builder shows a compact
    inline card to confirm title and type; subject, levels and purpose default from the guide/path and stay editable;
    the resource is created (`POST /resources`) and attached without leaving the builder.
- Guides and paths are **saved on the server as `DRAFT`** (autosave, only the author sees it), then **published**.
- Publish validation: guide = main resource + non-empty body; path = ≥ 1 section, no empty section, ≥ 2 items in total.
  Every referenced item must be visible.
- After publishing, the author (and moderators) can **edit or delete at any time**. Delete is a soft delete.
- Saves send the whole document with a `version` number; a stale version answers `409` (two tabs can't overwrite each
  other silently).
- Thumbnail = the guide's main resource / the path's first item; the author may pick another item's thumbnail.

### Votes, comments, score

- **Vote:** `UP` or `DOWN`, one per user per item, changeable and withdrawable. Not on your own content. Signed-in,
  not banned.
- **Comments:** independent from votes, plain text (max 2,000 chars), one level of replies. Anyone signed in may
  comment, including on their own content. Authors edit or delete their own comments. A comment shows the
  commenter's current vote on that item as a badge.
- **Score:** Wilson lower bound (95%) of `up / (up + down)`; 0 when there are no votes. The vote is written and
  acknowledged at once; counts and score are updated asynchronously (Modulith event). Cards show **net votes**
  (`up − down`), sorting uses the score.

### Search, filters, ranking

- One endpoint, `GET /api/v1/contents`, serves Explore, search, ranking and profile lists.
- Text search matches **title and description**, every word, as a prefix, ignoring case and accents
  (PostgreSQL full text, `simple` config + `unaccent`, title weighted above description).
- Filters: content type, subject, entry level, exit level, content language, resource type, host, provider, material
  purpose, duration range, contributor.
- Sorts: `relevance` (default when there is a query), `newest` (default otherwise), `score`, `longest`, `shortest`.
- Duration ranges offered by the UI: < 1 h, 1–5 h, 5–20 h, 20 h + (sent as `durationMin`/`durationMax` in minutes).
- **Ranking page:** tabs All / Resources / Guides / Paths, a subject filter, and a period filter (week, month, all time,
  by creation date). It is `GET /contents?sort=score&period=…`.

### Reports and moderation

- **Report** resources, guides, paths, comments and users. One open report per reporter per target. Optional details
  (max 1,000 chars). Reasons:
  - resource: inappropriate content, no longer free, misleading or incorrect, malicious or phishing link, broken link
  - guide, path: inappropriate content, misleading or incorrect
  - comment: inappropriate language, bot or inhuman
  - user: bot or inhuman, malicious actor, low-quality contributions, inappropriate behavior, misleading or malicious
    contributions
- **Queue:** open reports grouped by target, oldest first, with report count, reasons, reporters, and the author.
- **Moderator actions** (each requires a reason and is written to the audit log; acting on a target resolves its open
  reports):
  - dismiss the reports on a target;
  - remove / restore content (resource, guide, path, comment);
  - edit a resource's metadata;
  - ban / unban a user (ban ends all their sessions and blocks sign-in; optional "also remove all their content");
  - blocklist / unblock a URL or a whole host (new drafts are rejected; matching existing resources are removed).
- **Cascades (hide in place):** a removed resource stays inside guides and paths as a greyed "Removed by moderators"
  item without a link. A guide whose main resource is removed is hidden from search until its author swaps it. A ban
  leaves content up unless the moderator ticked "also remove all their content".
- Authors see their own removed content with a banner giving the reason; everyone else gets `404`.
- **Moderator toolbar** on every content page (edit metadata for resources, remove/restore, ban author).

### Administrators

- Everything moderators do, plus: search users, promote a user to `MODERATOR` or demote back to `USER`, create and
  rename subjects.
- `ADMINISTRATOR` is granted only through config: `soores.bootstrap-admins` (comma-separated emails) promotes those
  accounts at startup. Admins can't change their own role. A role change ends the user's sessions so it takes effect.
- Subjects are no longer created by users: `POST /subjects` becomes admin-only and the base subject list moves from the
  dev seed into a real migration.

### Profiles and "My stuff"

- Public profile `/{lang}/u/{username}`: display name, avatar, username, bio, links, join date, and their published
  resources, guides and paths. Contributor names on cards and pages link to it.
- Settings page: edit first/last name, username, bio (max 300), avatar URL, up to 5 links. Display name stays
  "First L.".
- "My stuff": the signed-in user's resource drafts, guide/path drafts, and published content, with edit/delete.

### Sharing

Frontend only: the native share sheet (Web Share API) where available, otherwise a menu with copy link, X, LinkedIn,
Facebook, WhatsApp and email. Guide and path pages get Open Graph / Twitter metadata like resource pages already do.

### Abuse limits (per user, Bucket4j, configurable)

Votes 60/min, comments 10/min, reports 20/hour, guide/path saves 120/min.

## Architecture

Six Spring Modulith modules. Each is a candidate service for the next milestone.

| Module | Owns | Public API (Java) | Publishes |
|---|---|---|---|
| `iam` | users, roles, ban status, profiles, sessions | `UserDirectory` (summaries), `UserAdmin` (ban, unban, set role) | `UserBanned`, `UserUnbanned` |
| `catalog` | subjects, `content_index` (search/filter/ranking read model) | `SubjectDirectory` | — |
| `resources` | drafts, metadata fetchers, resources, URL/host blocklist | `ResourceLookup`, `ResourceAdmin`, implements `ContentProvider` | `ContentUpserted`, `ContentVisibilityChanged` |
| `curation` | guides, paths, sections, items, annotations | implements `ContentProvider` | `ContentUpserted`, `ContentVisibilityChanged`, `ContentDeleted` |
| `community` | votes, comments, scores | implements `ContentProvider` for comments | `ScoreChanged`, `CommentCountChanged` |
| `moderation` | reports, moderation actions, audit log | — | — |

**Shared contract** (`com.soores.shared.content`, the only shared code besides infrastructure):

- `ContentType` (`RESOURCE`, `GUIDE`, `PATH`, `COMMENT`), `ContentRef(type, id)`;
- `ContentSnapshot`: everything `content_index` stores for one item;
- events `ContentUpserted(snapshot)`, `ContentVisibilityChanged(ref, visible)`, `ContentDeleted(ref)`;
- SPI `ContentProvider` with `supports(type)`, `find(id) → ContentInfo(ref, title, authorId, visible)`,
  `remove(id, reason)`, `restore(id)`, `removeAllBy(userId)`. Community and moderation use it, so they never import
  `resources` or `curation`.

**Read path:** owners publish events → `catalog` updates `content_index` asynchronously (`@ApplicationModuleListener`,
the existing `event_publication` table is the outbox). New content shows up in search within seconds; detail pages read
from the owning module, so they are always current.

```mermaid
flowchart LR
  R[resources] -- ContentUpserted / VisibilityChanged --> C[(catalog: content_index)]
  G[curation] -- ContentUpserted / VisibilityChanged / Deleted --> C
  V[community] -- ScoreChanged / CommentCountChanged --> C
  R -- ContentVisibilityChanged --> G
  M[moderation] -- ContentProvider / UserAdmin / ResourceAdmin --> R & G & V & I[iam]
  V -- ContentProvider.find --> R & G
```

## Data model (new and changed)

All ids are ULIDs (`VARCHAR(26)`), all timestamps `TIMESTAMPTZ`.

**iam**

- `users` + `bio VARCHAR(300)`, `avatar_url VARCHAR(2048)`, `links TEXT[]` (≤ 5), `status` (`ACTIVE`|`BANNED`),
  `banned_at`, `ban_reason`.

**catalog**

- `subjects` (unchanged columns; base rows now in a migration).
- `content_index`: `content_type`, `content_id` (PK together), `title`, `description`, `search TSVECTOR` (generated),
  `url` (resources), `thumbnail_url`, `subject_id`, `entry_level`, `exit_level`, `material_purpose`,
  `language_codes TEXT[]`, `resource_types TEXT[]`, `host_names TEXT[]`, `provider_names TEXT[]`,
  `duration_minutes`, `item_count`, `upvotes`, `downvotes`, `score DOUBLE PRECISION`, `comment_count`,
  `contributor_id`, `visible BOOLEAN`, `created_at`, `updated_at`. GIN on `search` and the arrays, B-tree on
  `(visible, score, content_id)`, `(visible, created_at, content_id)`, `(visible, duration_minutes, content_id)`.

**resources**

- `resources` + `status` (`VISIBLE`|`REMOVED`), `removed_reason`, `removed_at`.
- `blocked_urls(normalized_url PK, reason, created_by, created_at)`,
  `blocked_hosts(host_name PK, reason, created_by, created_at)`.

**curation**

- `guides(guide_id, author_id, status DRAFT|PUBLISHED|REMOVED|DELETED, version, title, description, body_md,
  subject_id, entry_level, exit_level, material_purpose, main_resource_id, main_annotation JSONB,
  thumbnail_ref, removed_reason, created_at, updated_at, published_at)`
- `guide_supplements(guide_id, position, resource_id, annotation JSONB)`
- `paths(path_id, author_id, status, version, title, description, subject_id, entry_level, exit_level,
  material_purpose, thumbnail_ref, removed_reason, created_at, updated_at, published_at)`
- `path_sections(section_id, path_id, position, title, description)`
- `path_items(item_id, section_id, position, item_type RESOURCE|GUIDE, ref_id, annotation JSONB)`
- `curation_prerequisites(owner_type, owner_id, prereq_type, prereq_id)`

Drafts may be incomplete, so content columns are nullable and completeness is checked at publish.

**community**

- `votes(user_id, target_type, target_id, value UP|DOWN, created_at, updated_at)`, PK `(user_id, target_type, target_id)`
- `content_scores(target_type, target_id, upvotes, downvotes, score, comment_count)`
- `comments(comment_id, target_type, target_id, parent_id NULL, author_id, body, status VISIBLE|REMOVED|DELETED,
  removed_reason, created_at, updated_at)`

**moderation**

- `reports(report_id, target_type RESOURCE|GUIDE|PATH|COMMENT|USER, target_id, reporter_id, reason, details,
  status OPEN|RESOLVED|DISMISSED, resolved_by_action_id, created_at)`, unique open report per `(reporter_id,
  target_type, target_id)`.
- `moderation_actions(action_id, actor_id, action, target_type, target_id, reason, payload JSONB, created_at,
  prev_hash, hash)`: append-only audit log; `hash = sha256(prev_hash + row)` makes edits detectable (NFR-SEC-11).

## API contract (prefix `/api/v1`)

Unchanged Release 1 endpoints keep working. Access: **P** public, **U** signed-in, **M** moderator or admin,
**A** admin. Public endpoints still read the session when present (for `myVote`, drafts the author owns, removed
content the author or a moderator may see).

### iam

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/users/me` | U | now also returns `bio`, `avatarUrl`, `links`, `status` (role was already there) |
| PATCH | `/users/me` | U | `firstName`, `lastName`, `username`, `bio`, `avatarUrl`, `links`; 409 on taken username |
| GET | `/profiles/{username}` | P | `ProfileResponse`: summary + bio, links, joinedAt, contribution counts |
| GET | `/users/{id}` | P | unchanged summary; `avatarUrl` now filled |
| GET | `/admin/users?q=&role=&status=&cursor=` | A | search by username/email |
| PUT | `/admin/users/{id}/role` | A | `{ role: USER \| MODERATOR }` |

### catalog

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/contents` | P | `q, type[], subjectId, entryLevel, exitLevel, language[], resourceType[], host[], provider[], purpose, durationMin, durationMax, contributorId, sort, period, cursor, limit` → `ContentPage` (cards now also carry `netVotes`, `commentCount`, `itemCount`, `hosts`) |
| GET | `/subjects` | P | was protected; Explore filters need it |
| POST | `/subjects` | A | was any user |
| PATCH | `/subjects/{id}` | A | rename |

Cursor is opaque (encodes the sort value + id), so every sort pages correctly.

### resources

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/hosts?q=` , `/providers?q=` | P | filter options |
| GET | `/resources/{id}` | P | adds `status`, `removedReason` (author/mod only) |
| GET | `/resources/{id}/used-in` | P | published guides and paths that include it (served by curation) |
| POST | `/resources-drafts` | U | now `422` with `code: "blocked"` for blocklisted URL/host |

### curation

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/guides` | U | creates an empty `DRAFT`, returns it |
| GET | `/guides/{id}` | P | published; drafts/removed only for author (and mods). Resolved items, annotations, aggregates |
| PUT | `/guides/{id}` | U (author) / M | whole document + `version`; 409 when stale |
| POST | `/guides/{id}/publish` | U (author) | 422 with field errors when incomplete |
| DELETE | `/guides/{id}` | U (author) / M | soft delete |
| GET | `/guides/{id}/used-in` | P | paths that include this guide |
| POST, GET, PUT, DELETE | `/paths`, `/paths/{id}`, `/paths/{id}/publish` | same as guides | sections + items |
| GET | `/me/drafts` | U | the user's guide and path drafts (resource drafts stay on `GET /resources-drafts`) |

### community

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | `/votes/{type}/{id}` | P | `{ upvotes, downvotes, netVotes, score, myVote }` |
| PUT | `/votes/{type}/{id}` | U | `{ value: UP \| DOWN }`; 403 on own content |
| DELETE | `/votes/{type}/{id}` | U | withdraw |
| GET | `/comments?targetType=&targetId=&cursor=` | P | top-level comments oldest first, each with all its replies and the commenter's vote badge |
| POST | `/comments` | U | `{ targetType, targetId, parentId?, body }`; a reply to a reply is rejected |
| PATCH / DELETE | `/comments/{id}` | U (author) | |

### moderation

| Method | Path | Access | Notes |
|---|---|---|---|
| POST | `/reports` | U | `{ targetType, targetId, reason, details? }`; 409 if already open |
| GET | `/moderation/queue?cursor=` | M | grouped by target |
| POST | `/moderation/targets/{type}/{id}/dismiss` | M | `{ reason }` |
| POST | `/moderation/content/{type}/{id}/remove` , `/restore` | M | `{ reason }` |
| PATCH | `/moderation/resources/{id}` | M | metadata edit + `reason` |
| POST | `/moderation/users/{id}/ban` , `/unban` | M | ban: `{ reason, removeContent }` |
| GET / POST / DELETE | `/moderation/blocklist` | M | `{ kind: URL \| HOST, value, reason }` |
| GET | `/moderation/audit?cursor=` | M | newest first |

Errors stay RFC 9457 problem details. Business errors carry a stable `code` (`blocked`, `own_content`,
`stale_version`, `already_reported`, `banned`, `incomplete`, and `invalid` for a guide/path save with bad
references or annotations) so the frontend can translate them.

## Timeline and cross-team dependencies

Days are working days from the start (day 1 ≈ 2026-11-19).

| Day | Backend | Frontend | Real endpoints frontend needs that day |
|---|---|---|---|
| 1–2 | B0 schema + contract stubs + security rules | F0 mocks (MSW), shared components on mocks | none (works on `openapi.json` after B0 lands, mid day 2) |
| 2–3 | B1 iam (profile, roles, ban status, admins) + subjects | F1 search filters UI (mocked) | — |
| 3–5 | B2 content index + `/contents` filters | F2 resource page redesign | B2 for real search/filter data (day 5) |
| 4–6 | B3 votes, comments, scores | F2 vote/comment wiring, F5 ranking | B3 (day 6) |
| 5–8 | B4 guides and paths | F3 guide builder + page, F4 path builder + page | B4 (day 8) — builders are the longest mocked stretch |
| 7–9 | B5 reports, moderation, blocklist, audit | F6 profile, settings, My stuff; F7 moderation + admin | B1 (day 3), B5 (day 9) |
| 9–10 | B6 seed data, rate limits, tests, docs | F8 i18n, a11y, end-to-end pass on real API | everything |

Hard dependencies (frontend can't **finish** without them, it can still build on mocks):

- Builders' quick-add uses existing endpoints (`POST /resources-drafts`, `POST /resources`), so it can be finished
  early, but attaching the new resource to a guide/path needs B4.
- Ban effects (signed out, can't sign in) and removed-content behavior are backend-only; the frontend only shows the
  `banned` error and the removed banner.
- The end-to-end demo needs B6's seed (admin, moderator, guides, paths, votes, comments, open reports).
