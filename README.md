# Soores

A community-driven open-source platform for structuring and curating the open online resources for learners.

For more information about what we trying to solve and our vision, [read the Problem Alignment Document](docs/1_problem_alignment_document.md)

## Development

Needs Docker (the backend runs in containers), Node.js 20.9+ with Corepack (`corepack enable`), and nothing else. For
backend work, Gradle downloads JDK 25 by itself.

```bash
pnpm install   # once, from the repository root
pnpm dev       # the backend in Docker on :8080 (three services, their databases, Redis, Kafka) + Next.js on :3000
```

Open http://localhost:3000. The `dev` profile loads made-up users and real public links
([server/scripts/dev-seed](server/scripts/dev-seed/README.md)); every seeded user signs in with
`<username>@soores.test` and `soores-dev-password`.

| Command | What it does |
|---|---|
| `pnpm dev` | Both apps with prefixed logs. Ctrl-C stops both. |
| `pnpm dev:server` / `pnpm dev:web` | One of them. The backend is `docker compose` with the `dev` profile, one copy of each service. |
| `pnpm test` | Each service's tests (Testcontainers, needs Docker), then the web unit tests. |
| `pnpm db:reset` | Deletes the local databases; the next start migrates and seeds them again. |
| `pnpm stack:up` / `pnpm stack:down` | Deploys the whole site on Docker Swarm, on http://localhost:8080 (a one-node swarm is created if needed) / removes it. |
| `pnpm stack:test` | Checks the running stack end to end through the gateway (the site, every stream, a rolling update, a crashed copy, a crashed database). |

The seed also has an administrator (`admin@soores.test`) and a moderator (`mod@soores.test`). Outside the seed,
`ADMINISTRATOR` is granted only through `SOORES_BOOTSTRAP_ADMINS` (comma-separated emails), which promotes those
accounts at startup.

- API contract: [web/openapi.json](web/openapi.json), the three services' parts (`server/<service>/openapi.json`)
  merged; `pnpm api:gen` regenerates them and the web client
- Web app details: [web/README.md](web/README.md)

## Backend architecture

The backend (`server/`) is three Spring Boot services behind one gateway, each with its own database container. They never call
each other: each keeps its own copy of what it needs from the others, kept up to date by
[Microhooks](server/microhooks/README.md), Omar Iraqi's framework, on Kafka. Inside a service, the modules still talk
through Spring Modulith (public APIs, events, the outbox).

```mermaid
flowchart LR
    browser --> gw["gateway (nginx) :8080"]
    gw -- "pages" --> web["web (Next.js)"]
    web -- "/api, from Server Components" --> gw
    gw -- "/api: /users /sessions /admin" --> iam
    gw -- "/api: /votes /comments" --> community
    gw -- "/api: everything else" --> content
    iam --- iamdb[("iam-db")]
    content --- contentdb[("content-db")]
    community --- communitydb[("community-db")]
    iam -. "iam-users" .-> content
    iam -. "iam-users" .-> community
    content -. "content-contents" .-> community
    content -. "content-moderation" .-> iam
    content -. "content-moderation" .-> community
    community -. "community-comments, community-scores" .-> content
```

| Service | Owns | Publishes (Microhooks) | Keeps a copy of, or takes |
|---|---|---|---|
| iam | accounts, sign-in, roles, bans | `iam-users`: every user, as a `UserCard` (`@Source`; never the email or the password hash) | bans and unbans on `content-moderation` |
| content | resources, guides, paths, subjects, search, reports, moderation | `content-contents` (what community checks before a vote or a comment), `content-moderation` (moderators' decisions) | `iam-users`, `community-comments`, `community-scores` |
| community | votes, comments, scores | `community-comments` (`@Source`), `community-scores` (counts for search) | `iam-users`, `content-contents`, comment decisions on `content-moderation` |

On Docker Swarm ([server/deploy/stack.yml](server/deploy/stack.yml)) the site (`web`, the Next.js app) and each
service run two copies: a rolling update starts a new copy and waits until it is healthy before it stops an old one,
and the gateway balances over the copies and retries a GET when one dies. Each service has its own PostgreSQL
container, volume and password (a Swarm secret), so one database can crash, restart or be upgraded while the other
services keep working. Redis (the sessions every service reads) and Kafka complete the stack. The stack's network has a
fixed subnet (10.20.0.0/24), the only place the gateway accepts a visitor's address in `X-Forwarded-For` from, so a
public tunnel (cloudflared, Tailscale) belongs in the stack, next to the gateway.

`next build` prerenders pages from the API, so `soores.sh up` starts the services first and then builds the site's
image against them, under the address the site's containers use (`http://gateway:8080`). In development the site runs
on its own (`pnpm dev`, :3000) and `soores.sh dev` starts the backend only. The services accept browser calls only
from the site's own addresses (`SOORES_CORS_ALLOWED_ORIGINS`, by default `http://localhost:8080` and the dev ports): a
public deployment names its address and marks the session cookie Secure, e.g.
`SOORES_CORS_ALLOWED_ORIGINS=https://soores.com SOORES_COOKIE_SECURE=true pnpm stack:up`.

What this setup does not do yet:

- Microhooks publishes from JPA's hooks before the transaction commits, and has no outbox: a rollback after publishing
  leaks one event.
- The copies, and a moderator's effect in another service, are eventually consistent (normally well under a second).
- One machine: each database, Redis and Kafka are single instances (no standby, no replication). A stream has one
  partition, so one copy of a service consumes it while every copy serves HTTP. Rate limits are counted per copy, and
  each copy of the site keeps its own page cache (`'use cache'`).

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
