# The backend is now three services behind a gateway; the API is unchanged

- From: backend
- Status: done
- Affects: `pnpm dev:server`, `pnpm api:gen`, `pnpm db:reset`, the Web CI job; no operation, field or error code

## What changed

`server/` is split into three Spring Boot services, each with its own database: **iam** (`/users`, `/sessions`,
`/admin`), **community** (`/votes`, `/comments`) and **content** (everything else). An nginx gateway on `:8080`
routes by path, so `API_ORIGIN` and the `/api` rewrite stay as they are. The services share data through Microhooks
(Kafka) and sessions through Redis. Details: the README's "Backend architecture".

The contract did not move: `web/openapi.json` regenerated from the three services is byte-identical to the previous
one, so the generated client doesn't change. The dev seed is the same data, split per service.

Two behaviors a page could notice, both within a second: what one service does is seen by the others shortly after
(for example a new resource can be voted on once community has its copy), and a ban or a moderator's removal of a
comment takes effect just after the moderation call answers `204`.

## What the frontend must do

1. `pnpm dev:server` (and `pnpm dev`) now starts the backend with Docker Compose: the three services, PostgreSQL,
   Redis and Kafka. Docker is required; Java is not. The first start builds the images (a few minutes), then it takes
   about 30 seconds. Seed accounts are unchanged (`<username>@soores.test`, `soores-dev-password`).
2. `pnpm db:reset` deletes the dev databases of the compose stack (`soores-dev`).
3. `pnpm api:gen` works as before; it now writes each service's `server/<service>/openapi.json` and merges them into
   `web/openapi.json`.
4. Swagger UI is no longer on `localhost:8080`: each service has its own, inside the stack. Read `web/openapi.json`.
5. Nothing else. The Web CI job starts the backend the same way (`server/deploy/soores.sh dev`).

- Handled 2026-12-06 by frontend: nothing to change in `web/`; noted that `pnpm dev` needs Docker and that Swagger UI is no longer on :8080.
