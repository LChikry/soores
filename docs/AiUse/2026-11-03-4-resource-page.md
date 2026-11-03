# AI Use: Slice 4, resource detail page

- **Tool:** Claude Code (desktop app), model Claude Opus 5.5.
- **LC's decisions:** a large thumbnail plus a link out to the source, no embedded player. The page streams in
  behind a skeleton so navigation is instant, rather than blocking the response to send a real 404 to every
  visitor; the AI first recommended blocking, LC questioned the UX cost, and they settled on streaming.

## What the AI generated

| Area | Files |
|---|---|
| `GET /resources/{id}` returns prerequisite summaries (id, title, thumbnail) and marks required fields | `ResourceController.java` |
| Public `GET /subjects/{id}` and `GET /users/{id}` (public profile: no email, no role); `/users/me` stays private | `SubjectController.java`, `UserController.java`, `UserDirectory.java`, `SecurityConfig.java` |
| Cached data functions (per resource, subject, user; tags for refreshing on demand later) | `web/src/lib/api/resources.ts` |
| The page: shell prerendered, resource streamed, metadata and Open Graph tags, the newest 24 prerendered at build | `resources/[id]/page.tsx`, `components/resource/*` |

## How it was validated

- `./gradlew test`: 48 tests. The new one checks prerequisite summaries, the public subject and profile (no email
  or role in the body), `/users/me` still answering 401, 404 for unknown ids, and the subject list staying private.
- Live with curl on the **production build** (`next start`): an unknown id gives 200 + `noindex` to browsers and a
  real **404 to Googlebot, facebookexternalhit and Twitterbot**, because Next.js resolves metadata first for bots and
  `generateMetadata` calls `notFound()`. The dev server answered 200 to bots too, so only the production build shows
  the real behavior. A known id gives 200 with `Cache-Control: s-maxage=60, stale-while-revalidate`.
- Live in the browser: the page in en/fr/ar (RTL mirrors the panel and the level arrow); from a search result to a
  resource, then to its prerequisite, with client navigation; no horizontal scroll at 375 px.
- Bugs found and fixed through live testing and the build:
  1. Duplicate `id="prerequisites"`: Next.js keeps the previous page hidden in the DOM. Ids are now unique per
     resource.
  2. `next build` failed because the rail's Suspense fallback called `usePathname()`. Fixed on the slice 3 branch,
     so that PR builds on its own.
  3. French language names were lowercase.
