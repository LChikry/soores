# AI Use: Slice 5, adding a resource (draft, then publish)

- **Tool:** Claude Code (desktop app), model Claude Opus 5.5.
- **LC's decisions:** one page per draft (`/resources/new/{draftId}`) plus a "my drafts" list to resume; subjects
  chosen from existing ones only; a prerequisite search picker; links that can't be reached are allowed, with a
  warning and a required title.

## What the AI generated

| Area | Files |
|---|---|
| Drafts belong to their creator; pasting the same link again resumes the draft | `V7__draft_owner.sql`, `ResourceDraft*.java` |
| `GET /resources-drafts` (mine), `GET`/`DELETE /resources-drafts/{id}` (owner only, 404 otherwise), publish checks the owner | `ResourceDraftController.java`, `ResourceDraftService.java`, `ResourceService.java` |
| 409 for a link that is already a resource, with its `resourceId` | `AlreadyAResourceException.java` |
| Public lists the form needs: `GET /resource-types`, `GET /languages` | `ReferenceDataController.java` |
| Web: sign-in guard, step 1 (link + my drafts), step 2 (form + prerequisite picker) | `RequireSignIn.tsx`, `components/create/*`, `resources/new/**` |

## How it was validated

- `./gradlew test`: 52 tests. The new `DraftsTests` cover: only the owner can read, list, publish or discard a
  draft (others get 404); the same link resumes the draft; a duplicate link gives 409 with the existing id; a
  published draft is gone; visitors get 401 for drafts but can read the reference lists.
- Live in the browser, as the seeded user `amina.k`:
  - A visitor opening `/resources/new` is sent to sign in and comes back afterwards.
  - The seeded link written differently (`www.` plus `utm_source`) gives "already on Soores" with a link to it.
  - A new link (MDN JavaScript Guide) is fetched for real: title and description filled in.
  - The empty form shows "Required." on every choice; exit below entry and "1h30" are refused with their messages.
  - The prerequisite search finds "Learn JavaScript", which becomes a chip with an accessible remove button.
  - Publishing opens the new resource page with every value entered.
  - The "my drafts" list in French shows, resumes and discards a draft; a discarded draft's URL shows "no longer
    exists"; a link that answers 403 still gives a draft with the warning and a required title.
- Checked in psql after publishing: contributor `amina.k`, the existing "Mozilla" provider reused (no duplicate
  row), French subtitles saved, the draft deleted. Search finds the new resource.
- `pnpm build`: `/resources/new` prerendered as static HTML in the three languages.

## Code review of all five slices

Two AI reviewers ran in parallel against `main`: one checked the code against the repository's conventions
(`web/BUILD_NOTES.md`, the existing code) and common code smells, the other against `release_1.md`, the product
specification and LC's recorded decisions. Fixed after the review, each with a test or a live check:

| Finding | Fix | Checked by |
|---|---|---|
| Re-pasting a link whose draft had expired, before the hourly cleanup, hit the unique index (Hibernate inserts before it deletes) | `flush()` after the delete | `DraftsTests.pastingALinkWhoseDraftExpiredStartsANewDraft` |
| Parallel wrong passwords could all pass the per-account check before any failure was counted | count the attempt first, give it back on success | `AuthFlowTests` burst test; live, 8 parallel requests → 5 × 401, 3 × 429 |
| `?next=` allowed `/\t/evil.example` (browsers drop the tab) | refuse backslashes and control characters, then require the same origin | `next-path.test.ts` |
| A fetched description couldn't be removed, and instructors and language couldn't be corrected (FR-RES-01 "confirming metadata") | `""` removes, `null` keeps; `instructors` and `languageCode` added to the request and the form | `DraftsTests`; live in the browser |
| The 10-prerequisite limit existed only in the browser | `@Size(max = 10)` on the server | `DraftsTests` |
| The sign-in guard showed a skeleton forever when the API was down | error message with a retry button | live, with the API stopped |
| Draft lifetime written in two places; expiry logic outside the draft | `ResourceDraft.getExpiresAt()` / `isExpired()`, one `LIFETIME` | tests |
| Missing "why" comments on `'use client'` files, repeated level and language labels, outdated rules table | comments, `levelLabel`, `languageNamer`, `BUILD_NOTES.md` refreshed | lint, typecheck |

**Left as decisions for LC:**
1. Sign-up says when an email is already registered, which tells anyone that the email has an account. This is
   the usual tradeoff, slowed down by the sign-up rate limit.
2. The per-address limits rely on the proxy in front of the site setting `X-Forwarded-For` itself.
3. The server's reasons for refusing a link are in English.
