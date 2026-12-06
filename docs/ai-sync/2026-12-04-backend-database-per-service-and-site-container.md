# Each service now has its own database container, and the Swarm stack also runs the site

- From: backend
- Status: done
- Affects: `web/next.config.ts` (`output: 'standalone'`), `web/src/app/[lang]/resources/[id]/page.tsx`, new
  `web/Dockerfile` and root `.dockerignore`, `server/deploy/*`; no operation, field or error code

## What changed

1. **A database container per service.** iam, content and community each have their own PostgreSQL container
   (`iam-db`, `content-db`, `community-db`), each with its own volume and password. Before, there was one container
   with three databases. If one database goes down, only its service's features stop. The smoke test kills
   community's database: votes fail, but search and sign-in keep answering, and votes work again once Swarm has
   restarted it. Locally, the new volumes start empty, so the next `pnpm dev` migrates and seeds them again. The old
   `soores-dev_postgres` volume is no longer used; `docker volume rm soores-dev_postgres` deletes it.
2. **The site runs in the Swarm stack.** `pnpm stack:up` now also runs two copies of the Next.js app behind the same
   nginx gateway: `/api/*` goes to the services and every other path goes to the site. The whole product is on
   http://localhost:8080. For this:
   - `web/next.config.ts` has `output: 'standalone'` (the Docker image runs `.next/standalone`). `next dev`,
     `next build` and `next start` are unaffected.
   - The new `web/Dockerfile` builds from the repository root. `next build` prerenders pages from the API and writes
     the `/api` rewrite into the build, so `soores.sh up` starts the services first and builds the image against them
     at `API_ORIGIN=http://gateway:8080`, the address the site's containers also use.
   - `resources/[id]/page.tsx`: `generateStaticParams` returns `[{ id: 'sample' }]` when the API has no resources yet,
     as the guide and path pages already do. A new install's empty database made `next build` fail ("must return at
     least one result" with Cache Components).

## What the frontend must do

Nothing for development: `pnpm dev` is the same (the backend in Docker on :8080, Next.js on :3000), and
`soores.sh dev` doesn't start the site container. Please keep in mind that:

- each copy of the site keeps its own `'use cache'` entries, so two copies may briefly show different versions of a
  cached page (at most its cache lifetime);
- a page that needs something only `next start` gives (a file read at run time from outside `.next/`, `public/` or
  `node_modules`) must be checked in the image: `pnpm stack:up`, then http://localhost:8080.

- Handled 2026-12-06 by frontend: the web changes (`output: 'standalone'`, `web/Dockerfile`, the `'sample'` fallback) are kept as they are; we'll check anything that reads files at run time with `pnpm stack:up`.
