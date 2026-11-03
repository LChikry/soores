# AI Use: Slice 1, developer setup, dev seed data, Next.js error fixes

- **Tool:** Claude Code (desktop app), model Claude Opus 5.5.
- **Why this tool:** it can read the whole repository, run the server, the database and the web app, and check
  its own changes in a browser, which a chat assistant can't.
- **Who decided what:** before writing code, the AI interviewed LC about every design choice. LC decided:
  Gradle's foojay resolver plus Corepack for toolchains, a root `pnpm dev` for the whole stack, a hand-curated,
  dev-only Flyway seed, and stacked PRs. The AI proposed options and wrote the code.

## What the AI generated

| Area | Files |
|---|---|
| JDK 25 downloaded by Gradle when missing | `server/settings.gradle.kts` |
| PostgreSQL pinned to 18 (was `latest`) | `server/compose.yaml`, `AuthFlowTests.java` |
| `dev` profile + seed data | `application-dev.yaml`, `db/dev-seed/R__dev_seed.sql`, `server/scripts/dev-seed/*` |
| One package manager (pnpm workspace), root scripts | `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, removed `web/package-lock.json` |
| Next.js dev errors fixed | `i18n/params.ts` (`getRootLocale`), `[...rest]/page.tsx`, `ThemeProvider.tsx`, `NavRail.tsx`, `layout.tsx` |
| Unit tests + CI | `vitest.config.ts`, `duration.test.ts`, `.github/workflows/web.yaml` |

The seed's titles, links, descriptions and thumbnails are **real**: a script fetched them from each page
(`fetch_meta.py`). Levels, durations, contributors and dates are made up, and the SQL file says so.

## How it was validated

- `./gradlew test`: all existing server tests pass, now on PostgreSQL 18.
- `pnpm lint`, `pnpm typecheck`, `pnpm test` (3 Vitest tests) and `pnpm build` pass.
- Live check: `pnpm dev` started Spring, PostgreSQL and Next.js. The seed loaded (53 resources, 5 users, 10 subjects,
  9 prerequisites, counted in `psql`). The first try failed because `UNION ALL SELECT` types its literals as text;
  that was fixed by switching to `VALUES`.
- Live check in the browser: the three errors seen before (`instant-shell-url-data` on `/resources/[id]`,
  `[...rest]` instant validation, "Encountered a script tag") no longer appear when clicking through Explore →
  a card → Ranking → an unknown URL → a guide. Dark theme still applies before the first paint.
- `pnpm build` caught one problem the dev server didn't: once `[id]` pages stopped reading `params`, the rail's
  `usePathname()` needed a Suspense fallback.
