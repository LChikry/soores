# AI Use: Release 2 frontend (F0 to F8)

- **Tool:** Claude Code (desktop app), model Claude Opus 5.5, writing the code itself (no sub-agent), with the app's
  built-in browser to try every page and Lighthouse for performance.
- **Why:** to implement [release_2_frontend.md](../4_product_launches_alignment/release_2_frontend.md) against the real
  Release 2 API in one change, after the backend landed B0 to B6 together (so there was no mocked phase).
- **Scope rule given by the frontend owner:** write only in `web/`, never touch `web_exp/` (the owner's hand-coded
  learning app) or `server/`; keep the Release 1 rules of `web/BUILD_NOTES.md`; build what the plan says and only
  that.

## What the AI generated

| Task | Main files |
|---|---|
| F0 regenerated client, `q`, cards for guides and paths (net votes, comments, hosts, profile link), problem codes in en/fr/ar, role helpers, shared widgets, Create menu | `lib/api/problem.ts`, `lib/auth/roles.ts`, `lib/curation/annotations.ts`, `components/community/*`, `components/moderation/*`, `components/curation/*`, `components/content/*`, `components/shell/CreateButton.tsx`, `i18n/messages.test.ts` |
| F1 search filters and sorts in the URL | `lib/search/filters.ts`, `components/search/*`, `components/shell/SearchBox.tsx`, `app/[lang]/search/page.tsx` |
| F2 design pass, one content-page layout, redesigned resource page, removed-content fallback | `components/content-page/*`, `components/resource/ResourceView.tsx`, `app/[lang]/resources/[id]/*` |
| F3 guide builder and page; F4 path builder and page | `lib/curation/{documents,fieldErrors,useAutosave}.ts`, `components/builder/*`, `components/guide/*`, `components/path/*`, `components/common/Markdown.tsx`, `app/[lang]/{guides,paths}/**` |
| F5 ranking page | `app/[lang]/ranking/page.tsx`, `lib/search/filters.ts` (ranking) |
| F6 profile, settings, My stuff, account menu | `app/[lang]/{u/[username],settings,me}/*`, `components/profile/*`, `components/content/{ContributorAvatar,AvatarPhoto}.tsx`, `components/shell/AccountItem.tsx` |
| F7 moderation queue, blocklist, audit log, admin users and subjects, banned sign-in | `components/staff/*`, `app/[lang]/{moderation,admin}/**`, `components/auth/submit.ts` |
| F8 polish, docs | `web/BUILD_NOTES.md`, this file, `docs/ai-sync/2026-11-19-frontend-release-2-done.md` |

## Decisions the plan left open

- Removed content and drafts are shown to their author and moderators from each content route's `not-found.tsx`,
  which asks the API again from the browser: public pages keep reading no cookies.
- Guide and path pages cache 30 seconds (resources a minute) so authors see their edits soon.
- The ranking page opens on "all time".
- The design pass kept the existing system (neutral shadcn tokens, IBM Plex, subject-hue tints) and put the one
  distinctive element in the level span, Soores' five-level ladder with the covered stretch in the subject's hue.

## Bugs found on the way

- Single-column CSS grids sized their track to the content, so the builders scrolled sideways at phone width;
  fixed with `grid-cols-1` (`minmax(0, 1fr)`) and `min-w-0` on fieldsets.
- Vote and comment widgets read the cached user during hydration, so the server HTML and the first browser render
  differed; `useRole()` now reports "unknown" until the page has hydrated.
- The first row of card thumbnails was lazy-loaded, which made it the slow Largest Contentful Paint on phones; it now
  loads eagerly with high priority.
- Tailwind dropped a hand-written `@layer components` block for Markdown, so the styles moved onto the component.
- A dropdown menu unmounted the report dialog it opened; the comment menu now opens a dialog rendered outside it.

## How it was validated

- `pnpm --filter web lint`, `typecheck`, `test` (59 Vitest tests, new ones for annotations, filters and ranking
  URLs, builder documents and reordering, 422 field errors, problem codes, and en/fr/ar key and placeholder parity)
  and `pnpm build` all pass.
- Every task was tried in the real app with the built-in browser, as visitor, user, moderator and administrator, in
  English and Arabic (RTL), on desktop and at 375 px. Phone-width overflow was checked with `scrollWidth`.
- The full F8 demo script ran on the production build: a visitor's filtered search; building and publishing a path
  with a link new to Soores quick-added; vote, comment and report; a moderator removing the content and banning its
  author (audit log, banned sign-in message, visitor 404, greyed item in the path, banner for the moderator); an
  administrator promoting a moderator; the ranking page.
- Lighthouse 13.6 (mobile): Explore 89, search 81, guide 84, path 85 performance, accessibility 100 on all four;
  desktop 95 to 100. Details and what stays below 100 are in `web/BUILD_NOTES.md`.
- Not verified by hand: a two-tab `stale_version` conflict, and screen readers beyond the accessibility tree.
