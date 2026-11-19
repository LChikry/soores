# Soores

A community-driven open-source platform for structuring and curating the open online resources for learners.

For more information about what we trying to solve and our vision, [read the Problem Alignment Document](docs/1_problem_alignment_document.md)

## Development

Needs Docker (for PostgreSQL), Node.js 20.9+ with Corepack (`corepack enable`), and nothing else: Gradle downloads JDK 25 by itself.

```bash
pnpm install   # once, from the repository root
pnpm dev       # Spring Boot on :8080 (starts PostgreSQL in Docker) + Next.js on :3000
```

Open http://localhost:3000. The `dev` profile loads made-up users and real public links
([server/scripts/dev-seed](server/scripts/dev-seed/README.md)); every seeded user signs in with
`<username>@soores.test` and `soores-dev-password`.

| Command | What it does |
|---|---|
| `pnpm dev` | Both apps with prefixed logs. Ctrl-C stops both. |
| `pnpm dev:server` / `pnpm dev:web` | One of them (or run `SooresApplication` from IntelliJ with the `dev` profile). |
| `pnpm test` | Server tests (Testcontainers, needs Docker), then the web unit tests. |
| `pnpm db:reset` | Deletes the local database; the next start migrates and seeds it again. |

The seed also has an administrator (`admin@soores.test`) and a moderator (`mod@soores.test`). Outside the seed,
`ADMINISTRATOR` is granted only through `SOORES_BOOTSTRAP_ADMINS` (comma-separated emails), which promotes those
accounts at startup.

- API docs while the server runs: http://localhost:8080/swagger-ui.html
- Web app details: [web/README.md](web/README.md)

## Working in parallel (backend and frontend)

The backend (`server/`) and the frontend (`web/`) are built by two people in parallel, each with an AI agent.
The current plan is [Release 2](docs/4_product_launches_alignment/release_2.md), with a
[backend task list](docs/4_product_launches_alignment/release_2_backend.md) and a
[frontend task list](docs/4_product_launches_alignment/release_2_frontend.md).

**Rule for both people and their AI agents:**

- **Before starting any work**, read every note in [`docs/ai-sync/`](docs/ai-sync/README.md) whose `Status` is
  `open` and that comes from the other side, and take it into account. Mark it `done` once handled.
- **After any change the other side needs to know about** (API contract, error codes, access rules, seed data, env
  vars, a decision that changes the plan), write a note in `docs/ai-sync/` in the format its README gives.

Agents: if your instructions file (`AGENTS.md`, `CLAUDE.md`…) doesn't already say so, follow this rule anyway.
