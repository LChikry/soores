# Release 2: Frontend plan (`web/`)

Read [release_2.md](release_2.md) first: it holds the decisions and the API contract this plan uses.
Before every work session, read new notes in [`docs/ai-sync/`](../ai-sync/README.md); after any change the backend
must know about (a field you need, a contract you'd like changed), write one.

The deliverable is `web/`. Keep its Release 1 rules (see `web/BUILD_NOTES.md`): Next.js only renders (no Route
Handlers or Server Actions), public pages read no cookies, Server Components by default, logical directions only,
strings in en/fr/ar, shadcn/ui + Phosphor icons, generated API client only.

**How to work before the backend is real.** After backend task B0 (mid day 2) `web/openapi.json` has every endpoint
answering 501. Run `pnpm api:gen` (or `pnpm --filter web api:ts` if only the JSON changed), then mock what isn't real
yet with **MSW** in the browser (`msw` dev dependency, handlers in `src/mocks/`, enabled by
`NEXT_PUBLIC_API_MOCKS=1`). Mocks return the generated types, so the compiler catches drift. Delete a handler as soon
as its endpoint is real: the "Needs real" column says when.

| Task | Days | Needs real (backend) |
|---|---|---|
| F0 Foundations | 1–2 | B0 (contract) |
| F1 Search filters and sorts | 2–4 | B2 (day 5) |
| F2 Content page layout + resource page | 3–6 | B3 (day 6), B4 for "used in" |
| F3 Guide builder and page | 5–7 | B4 (day 8) |
| F4 Path builder and page | 6–8 | B4 (day 8) |
| F5 Ranking page | 6 | B2, B3 |
| F6 Profile, settings, My stuff | 7–8 | B1 (day 3), B2, B4 |
| F7 Moderation and admin | 8–9 | B1, B5 (day 9) |
| F8 Polish and end-to-end pass | 9–10 | everything + B6 seed |

---

## F0. Foundations (days 1–2)

- MSW setup as above, with fixtures for every new endpoint (realistic: Arabic and French titles, long titles,
  removed items, zero votes).
- `useMe()` already exists: add `useRole()` / `canModerate` / `isAdmin` helpers from `me.role`.
- **ContentCard** handles `guide` and `path` (item count, total duration, hosts) and shows `netVotes` and
  `commentCount`. Contributor name links to `/{lang}/u/{username}`.
- **Shared widgets** (built once, used on resource, guide and path pages):
  - `VoteControl`: up/down/withdraw, optimistic update with rollback, disabled on own content, sign-in prompt for
    visitors (FR-OTH-01), `own_content` / `banned` errors translated.
  - `ShareMenu`: `navigator.share` when available, else copy link (reuse `CopyLinkButton`) + X, LinkedIn, Facebook,
    WhatsApp, email links.
  - `ReportDialog`: reasons depend on the target type (release_2.md), optional details, `already_reported` handled.
  - `CommentThread`: list, compose, reply (one level), edit/delete own, vote badge, "deleted"/"removed" states,
    load more.
  - `ModeratorToolbar`: shown only for moderators/admins; Remove/Restore, Ban author, Edit metadata (resources), each
    opening a dialog that requires a reason.
  - `AnnotationEditor` + `AnnotationView`: the typed annotation (kind picker limited by resource type, time inputs
    accepting `1:02:03`, item range, section list, note). Used by both builders and both pages.
- Update the Create menu: Resource, Guide, Path all enabled.

## F1. Search filters and sorts (days 2–4)

- Turn on the Filters button in `SearchBox` (it's `aria-disabled` today). Filter panel: content type, subject, entry and
  exit level, language, resource type, host and provider (async combobox on `/hosts`, `/providers`), material purpose,
  duration range (< 1 h, 1–5 h, 5–20 h, 20 h +). On phones a bottom sheet, on desktop a side panel.
- Sort control: relevance (only with a query), newest, top, longest, shortest.
- State lives in the URL (`?q=&type=path&subject=…&sort=score`), so results are shareable and Back works; active
  filters shown as removable chips; "Clear all".
- Keep the search page's static shell + streamed results; the infinite feed passes the filters to its query key.
- Explore keeps "newest" with no filters (still fully static).

## F2. Content page layout and resource page redesign (days 3–6)

One layout for resource, guide and path pages, so F3/F4 reuse it:

- **Header:** thumbnail, type badge, title, subject, contributor (linked), created/updated dates, a facts row
  (duration, levels "Beginner → Competent", purpose, language, subtitles, host/provider).
- **Action bar:** VoteControl, comment count (jumps to comments), ShareMenu, Report, "Open on {host}" (resources),
  ModeratorToolbar.
- **Body** (resources): description, instructors, prerequisites (as cards), link status, "last updated on host".
- **Used in guides & paths:** `GET /resources/{id}/used-in`, as compact cards; hidden when empty.
- **Related resources:** `GET /contents?type=resource&subjectId=…&sort=score&limit=6`, excluding itself.
- **Comments** at the bottom.
- **Removed state:** the author or a moderator sees the page with a banner giving the reason; everyone else gets
  the 404 page.
- Server-render the public part (cacheable); vote state, `myVote`, comments composer and moderator tools load in the
  browser. Keep Open Graph metadata.
- A design pass first (use the `impeccable` or `frontend-design` skill on the existing resource page), then build.

## F3. Guide builder and guide page (days 5–7)

- Routes: `/{lang}/guides/new` (calls `POST /guides`, then redirects to edit), `/{lang}/guides/{id}/edit`,
  `/{lang}/guides/{id}`.
- **Builder:** details form (title, description, subject, levels, purpose, prerequisites via the existing
  `PrerequisitePicker` extended to all content types), main resource slot, Markdown editor with preview tab,
  supplementary list (add, reorder with keyboard-accessible up/down + drag, remove), annotation per resource,
  thumbnail choice.
- **Add box** (shared with F4): paste a URL or type to search (`GET /contents?q=`). Known link → attach.
  New link → `POST /resources-drafts` → inline card to confirm title and type, subject/levels/purpose prefilled from
  the guide → `POST /resources` → attach. A `409` from the draft endpoint carries the existing `resourceId`: attach it.
  `422 blocked` → explain.
- **Autosave:** debounce ~1.5 s, `PUT` the whole document with `version`; status line "Saving… / Saved / Offline";
  on `409 stale_version` offer "Reload latest". Publish button shows the 422 field errors inline.
- **Guide page:** content layout from F2; main resource card with its annotation ("Watch 12:30 → 41:00",
  "Lessons 3–7", "Read: Introduction, Chapter 2"), Markdown body (no raw HTML), supplementary list, aggregates.
  Removed main resource → greyed placeholder. Author sees Edit / Delete.

## F4. Path builder and path page (days 6–8)

- Routes: `/{lang}/paths/new`, `/{lang}/paths/{id}/edit`, `/{lang}/paths/{id}`.
- **Builder:** same details form; sections (add, rename, describe, reorder, delete); items per section via the shared
  add box (resources and guides, never paths); reorder within and across sections; annotation (resources) or note
  (guides) per item; same autosave/publish behavior as F3.
- **Path page:** F2 layout; numbered sections with items as rows (thumbnail, title, type, duration, annotation),
  total duration and item count in the facts row, removed items greyed without a link.

## F5. Ranking page (day 6)

- Replace the `ranking` placeholder: tabs All / Resources / Guides / Paths, subject select, period (week, month,
  all time). Numbered list (rank #, card, net votes, comments) from `GET /contents?sort=score&period=…`, infinite
  scroll, empty state ("No votes yet this week").
- State in the URL. The page shell can be static; results stream like search.

## F6. Profile, settings, My stuff (days 7–8)

- `/{lang}/u/{username}`: header (avatar or initials, display name, username, bio, links, joined date, counts), tabs
  Resources / Guides / Paths from `GET /contents?contributorId=…`. Public and cacheable.
- `/{lang}/settings`: profile form (`PATCH /users/me`), username clash error, avatar URL preview; sign out stays in
  the account menu.
- `/{lang}/me`: "Drafts" (resource drafts from `GET /resources-drafts`, guide/path drafts from `GET /me/drafts`,
  each with Continue / Discard) and "Published" (from `/contents?contributorId={me.id}`, with Edit / Delete for
  guides and paths). Linked from the account menu.

## F7. Moderation and admin (days 8–9)

Only visible to moderators/admins (account menu entries + route guard; the backend enforces it anyway).

- `/{lang}/moderation`: the queue (grouped target, report count, reasons, reporters, author, link to the content),
  actions per target: Dismiss, Remove, Edit metadata (resources), Ban author/user (with "also remove all their
  content"), Blocklist URL/host. Every action dialog requires a reason.
- `/{lang}/moderation/blocklist`: list, add (URL or host), remove.
- `/{lang}/moderation/audit`: audit log, newest first.
- `/{lang}/admin/users` (admins): search, role badge, Promote to moderator / Demote, ban status.
- `/{lang}/admin/subjects` (admins): list, add, rename.
- Banned users: sign-in shows the `banned` error with the reason.

## F8. Polish and end-to-end pass (days 9–10)

- Remove all MSW handlers; run against the real API with the B6 seed.
- All new strings in en/fr/ar; check RTL on builders, filters and the queue.
- Keyboard and screen-reader pass on VoteControl, menus, dialogs, builders' reorder (WCAG 2.2 AA).
- Lighthouse on Explore, search, a guide and a path page (≥ 80 performance, mobile and desktop).
- Demo script for the class: visitor searches with filters → signs in → builds and publishes a path with a new link
  quick-added → votes, comments, reports → moderator removes and bans → admin promotes a moderator → ranking page.
- Update `web/BUILD_NOTES.md` and the `docs/AiUse` log.

## Not in this release (don't build)

Embedded player, forks, comment upvotes, notifications/appeals, reputation display, avatar upload, Google sign-in,
admin stats dashboard.
