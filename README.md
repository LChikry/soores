<div align="center">
  <img src="web/public/icons/icon-192.png" width="72" height="72" alt="">
  <h1>Soores</h1>
  <p><strong>Turn free courses, videos, and articles into learning paths anyone can follow.</strong></p>
  <p>
    <a href="#quickstart">Run locally</a> ·
    <a href="#how-soores-works">Product tour</a> ·
    <a href="server/README.md">Architecture</a> ·
    <a href="#contributing">Contribute</a> ·
    <a href="https://github.com/LChikry/soores/issues">Issues</a>
  </p>
</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/library-dark.webp">
  <img alt="Soores search results filtered to English resources and sorted by community votes, with difficulty levels and estimated study time." src="docs/images/library-light.webp" width="100%">
</picture>

## How Soores works

Say you want to learn how neural networks work. Which Python lessons do you need first?
When should you start learning linear algebra? On Soores, someone who has worked through
the material can share the sequence that helped them.

- **Find a resource.** Filter by subject, language, level, or time available. Compare community votes and read the discussion before you start.
- **Write a guide.** Pick one resource, add notes and exercises, and point readers to a particular chapter, lesson, or timestamp.
- **Build a path.** Arrange resources and guides into sections. For example, start with lessons 1–8 of a Python course, introduce vectors, then work through a visual guide to neural networks. Soores saves your draft as you edit.

You can browse without an account. Sign in to publish, vote, reply to other learners, or subscribe to a subject.

![Mobile views of Soores showing guide rankings in French, a learning path in English, and a right-to-left guide in Arabic](docs/images/mobile.webp)

The interface supports **English, French, and Arabic**, including right-to-left layouts.
In a production build, you can install Soores and revisit recently opened pages offline.
External videos and courses still need a connection to their original sites.

## Quickstart

Use **Node.js 22.13+**, **pnpm 11.9.0** (pinned in [package.json](package.json)), and a running
**Docker** installation with Compose. The scripts use Bash. If you already have pnpm, skip the Corepack step.

```sh
git clone https://github.com/LChikry/soores.git
cd soores
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). The first start builds the API containers,
runs migrations, and loads [sample accounts and real resource links](server/scripts/dev-seed/README.md).
The web app may be ready before the [API](http://localhost:8080/api/v1/subjects).

**Try the example above.** Open [From zero to deep learning](http://localhost:3000/en/paths/01M64TTMR0WM93JA9D4BH5BB6B)
in your local instance. Sign in as `amina.k@soores.test` with `soores-dev-password` to try
**Create → Path**. The screenshots use this demo dataset.

<details>
<summary>Development accounts and troubleshooting</summary>

- The development profile also includes `mod@soores.test` and `admin@soores.test` with the same password. Keep the seeded environment local.
- If Corepack is unavailable, install the pinned pnpm version directly with `npm install --global pnpm@11.9.0`.
- On Linux, see [Compose file permissions](server/README.md#linux-development-troubleshooting) if the API cannot read `spring.datasource.password`.
- Press Ctrl+C to stop the stack. To start over, `pnpm db:reset` **deletes the local development volumes**. The next `pnpm dev` reloads the seed.

</details>

## Development

The [Next.js frontend](web/README.md) talks to four Spring Boot services through nginx.
Each service owns its PostgreSQL database. Kafka carries events between services, and Redis stores sessions.

| Command from the repository root | What it does |
| --- | --- |
| `pnpm dev:web` | Start Next.js on port 3000 against an already running API. |
| `pnpm dev:server` | Start the four services and their dependencies on Docker Compose, with the gateway on port 8080. |
| `pnpm test:web` | Run the web unit tests with Vitest. |
| `pnpm test` | Run all four service test suites, then the web tests. Requires Docker and a JDK to launch Gradle. |
| `pnpm api:gen` | Regenerate the service specifications, [merged OpenAPI contract](web/openapi.json), and TypeScript client. |

For backend work, Gradle can provision JDK 25. See the [service diagram](server/README.md#services-and-events),
[Docker Swarm deployment guide](server/README.md#deployment), [push notification setup](server/README.md#push-notifications),
and [database replica guide](server/README.md#database-replica).

## Contributing

Found a bug? [Open an issue](https://github.com/LChikry/soores/issues/new) with steps to reproduce it,
what you expected, and what happened. For larger changes, start with the [project goals](docs/1_problem_alignment_document.md)
and [release plan](docs/4_product_launches_alignment/release_2.md). Open a focused pull request with the tests you ran
and screenshots for visible changes.

Before coding, check the [team sync notes](docs/ai-sync/README.md) for open requests from the other team.
Mark them done once handled. Leave a note for changes to the API, access rules, seed data, configuration,
or shared plan. For API changes, run `pnpm api:gen` and commit the generated files with the change.

## License

Soores is licensed under the [Apache License, Version 2.0](LICENSE).
The bundled Microhooks framework includes its own [license](server/microhooks/LICENSE.txt)
and [copyright notice](server/microhooks/NOTICE.txt).
