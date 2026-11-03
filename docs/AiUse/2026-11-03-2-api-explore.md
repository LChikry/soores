# AI Use: Slice 2, content cards from the API, search, generated client, infinite virtualized feed

- **Tool:** Claude Code (desktop app), model Claude Opus 5.5.
- **LC's decisions (interview before coding):** browser calls go through a same-origin `/api` rewrite; public pages
  are Server Components with caching; types, client and zod schemas are generated from Spring's OpenAPI spec with
  `@hey-api/openapi-ts`; cards keep the full design with ranking and review counts at 0; search matches every word,
  ignoring accents; infinite scroll is virtualized with TanStack Virtual.

## What the AI generated

| Area | Files |
|---|---|
| Card DTO with subject and contributor names (Modulith-safe: catalog → resources, catalog → iam) | `ContentController.java`, `ResourceSearch.java`, `iam/UserDirectory.java`, levels moved to `resources/` |
| Search: every word, any order, case- and accent-insensitive, trigram index | `V6__search.sql`, `ResourceSpecifications.java`, `ResourceService.list` |
| OpenAPI spec kept in sync, stable ids and server URL, nulls left out of JSON | `OpenApiSpecTests.java`, `OpenApiConfig.java`, `@Operation(operationId)`, `application.yaml` |
| Faster tests sharing one database | `TestDatabase.java`, `TestBrowser.java` |
| Generated client and frontend data layer | `web/openapi.json`, `openapi-ts.config.ts`, `src/lib/api/*`, `next.config.ts` rewrite |
| Feed, cards, thumbnails | `ContentFeed.tsx`, `ContentGrid.tsx`, `ThumbnailImage.tsx`, `CardThumbnail.tsx`, `Providers.tsx` |
| Tests and CI | `ContentsTests.java`, `chunk.test.ts`, `level.test.ts`, `duration.test.ts`, `web.yaml` |

## How it was validated

- `./gradlew test`: 44 tests pass, including 4 new search and card tests and the Modulith boundary check.
  Tests now share one database and take about 14 s instead of about a minute.
- Checked against the real `/v3/api-docs`: springdoc carries `@Size`, `@Pattern`, `@Email`, `@NotBlank` into the
  spec. That check found two mismatches, fixed in slice 3: `minLength: 0` when `@Size` has no `min`, and
  unanchored patterns, which zod treats as "contains".
- `EXPLAIN` in psql: the trigram index is used for title search when the planner prefers it.
- Live checks in the browser found and fixed four problems tests didn't:
  1. `proxy.ts` redirected `/api/*` to `/en/api/*`, so the rewrite never ran.
  2. TanStack Query read `Date.now()` during prerendering. The live feed now starts after hydration.
  3. The search page returned a 500: a Server Component imported client icons through `gridClassName`.
  4. Placeholder art needed real thumbnails.
- Then confirmed in the browser: 53 cards over 3 pages with only about 24 in the DOM, the correct `aria-setsize`,
  Back restoring the exact scroll position, search in en/fr/ar (RTL), and no horizontal scroll at 375 px.
- `pnpm build`: `/en`, `/fr`, `/ar` prerendered as static HTML from the live API (revalidated every 60 s).
