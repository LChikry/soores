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

- API docs while the server runs: http://localhost:8080/swagger-ui.html
- Web app details: [web/README.md](web/README.md)
