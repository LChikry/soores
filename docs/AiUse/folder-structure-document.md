# AI Use: MVP Folder Structure

## 1. Our First Draft

```text
soores/
  README.md
  docs/
  server/
    build.gradle.kts
    src/main/java/com/soores/
      SooresApplication.java
      user/          sign up, sign in, sign out
      resource/      add, browse and view resources
      subject/       list and add subjects
      config/        security settings
    src/main/resources/
      application.yaml
      db/migration/  SQL files for the tables
    src/test/java/com/soores/
  web/
    src/pages/       home, search, resource page, add resource, sign in, sign up
    src/components/  resource card, search bar, forms
```

## 2. The Prompt

Act as a senior enterprise application architect. Our team of two is building SOORES, a community curated platform for free online learning resources.

Using the attached release_1.md, our product specification, and our requirements and architecture report, design the folder structure for our first MVP: only what Release 1 needs to launch.

Our stack is Spring Boot with Spring Modulith, Gradle, PostgreSQL with Flyway, Spring Security with Spring Session JDBC, and an Astro web client rendered on the server.

Here is our own first draft. Start from it, keep what works, and explain every change you make:

soores/
  README.md
  docs/
  server/
    build.gradle.kts
    src/main/java/com/soores/
      SooresApplication.java
      user/          sign up, sign in, sign out
      resource/      add, browse and view resources
      subject/       list and add subjects
      config/        security settings
    src/main/resources/
      application.yaml
      db/migration/  SQL files for the tables
    src/test/java/com/soores/
  web/
    src/pages/       home, search, resource page, add resource, sign in, sign up
    src/components/  resource card, search bar, forms

Follow these rules:
1. Search online for current enterprise practices and official documentation, and cite a source for every convention you reuse.
2. Organize the server by business module, not by technical layer. Each module keeps its internals hidden and dependencies go one way only.
3. Every folder must exist for a specific requirement. Tag each one with its requirement ID.
4. Every feature, endpoint, table and enum in release_1.md must have exactly one place in the structure.
5. Leave out anything Release 1 does not need.

Give us the folder tree, a table proving every Release 1 item is covered, the module dependency diagram, the advantages and drawbacks of the main choices, and your sources.

## 3. Claude Opus 5.5 Output

### SOORES MVP folder structure (Release 1)

Your draft is a good start. Splitting by feature (`user`, `resource`, `subject`) is the right instinct. I kept that idea and made 6 changes, each explained below.

### Folder tree

```text
soores/
├── README.md                          # how to run the project
├── compose.yaml                       # local PostgreSQL for development          [NFR-MNT-02]
├── .gitignore                         # keeps secrets and .env out of git         [NFR-SEC-06]
├── .github/workflows/                 # build and test on every push              [NFR-MNT-02]
├── docs/                              # specs and release_1.md
├── server/
│   ├── build.gradle.kts               # Gradle Kotlin DSL
│   └── src/
│       ├── main/java/com/soores/
│       │   ├── SooresApplication.java
│       │   ├── shared/                # security, errors, ULID ids, paging        [NFR-SEC-01]
│       │   ├── iam/                   # IAM: sign up, sign in, sign out           [FR-OTH-02]
│       │   │   └── internal/          # controllers, service, User entity
│       │   ├── resources/             # browse, view, add resources               [FR-RES-01]
│       │   │   ├── ResourceSearch.java  # the only class other modules may call
│       │   │   └── internal/          # controllers, drafts, entities, metadata/
│       │   └── catalog/               # content search and subjects               [FR-BRS-05]
│       │       └── internal/          # controllers, service, Subject entity
│       ├── main/resources/
│       │   ├── application.yaml       # settings, secrets come from env           [NFR-SEC-06]
│       │   └── db/migration/          # V1__catalog.sql, V2__iam.sql ...          [NFR-MNT-02]
│       └── test/java/com/soores/
│           └── ModularityTests.java   # fails the build if modules break rules    [NFR-MNT-02]
├── infra/nginx.conf                   # one address: pages to web, /api to server [NFR-SEC-04]
└── web/                               # Astro, rendered on the server             [NFR-INT-05]
    └── src/
        ├── middleware.ts              # reads session cookie, protects pages      [NFR-SEC-01]
        ├── pages/                     # home, search, resource, add, sign in/up   [FR-BRS-03]
        ├── components/                # resource card, search bar
        │   └── islands/               # interactive parts: add resource, forms    [FR-RES-01]
        └── lib/api.ts                 # calls /api/v1 with cookie and CSRF header [NFR-SEC-04]
```

### What I changed from your draft, and why

| Your draft | Changed to | Why |
| --- | --- | --- |
| `user/` | `iam/` | Matches the module name in release_1.md |
| `resource/`, `subject/` | `resources/`, `catalog/` | release_1.md puts subjects and content search in Catalog |
| Classes directly in each module | Added `internal/` | Spring Modulith hides `internal/` from other modules, so modules can’t reach into each other |
| `config/` | `shared/` | Holds everything all modules use: security, errors, IDs, paging |
| Empty `test/` | `ModularityTests.java` | One small test that checks module boundaries on every build |
| No routing file | `infra/nginx.conf` | Puts web pages and the API under one address, so session cookies work without CORS |

### release_1.md coverage

| release_1.md item | Where it lives |
| --- | --- |
| Sign up, sign in, sign out, current user (4 endpoints) | `iam/internal/` |
| Browse, search, view, add resources and drafts (5 endpoints) | `resources/internal/` |
| Content search, list and add subjects (3 endpoints) | `catalog/internal/` |
| Tables: users | `iam` + `db/migration` |
| Tables: resources, drafts, hosts, providers, languages, types, subtitles, prerequisites | `resources` + `db/migration` |
| Tables: subjects | `catalog` + `db/migration` |
| Enums: entry level, exit level, material purpose | `resources/internal/` |
| Fetch metadata from a URL | `resources/internal/metadata/` |

**Result: 4 of 4 features, 12 of 12 endpoints, 10 of 10 tables, 3 of 3 enums.**

### Module dependencies

```text
catalog ──── uses ────▶ resources (ResourceSearch only)

iam ─────────────────▶ shared
catalog ─────────────▶ shared
resources ───────────▶ shared
```

- Dependencies go one way only. `ModularityTests` fails the build if a module imports another module’s `internal/` folder, or if two modules depend on each other.
- A resource points to its subject with a database foreign key, not a Java call, so there’s no loop between `resources` and `catalog`.

### Advantages and drawbacks

| Choice | Advantage | Drawback |
| --- | --- | --- |
| Module first (`iam/`, `resources/`) instead of layer first (`controllers/`, `services/`) | A change to one feature stays in one folder. A module can later become its own service | More folders, and the rules need a test to enforce them |
| `internal/` in every module | Mistakes are caught automatically | Classes must be public to work in Java, so only the test protects them |
| Sessions in PostgreSQL (Spring Session JDBC) | Any server copy can answer any user, which is ready for scaling out | One extra database read per request until Redis is added |

## 4. ChatGPT GPT-6.1 Sol Output

### SOORES — Release 1 architecture

Recommendation: Keep your modular monolith with three business modules: `iam`, `catalog`, and `resources`. This is sufficient for a two-person team.

- 11 API routes
- 10 product tables
- 3 value enums
- 3 business modules

### 1. Recommended structure

Condensed view — every directory is individually tagged in the downloadable file.

```text
soores/
├── docs/                      [R1-OPS-01]
├── server/                    [R1-OPS-01]
│   ├── build.gradle.kts
│   ├── src/main/java/com/soores/
│   │   ├── SooresApplication.java
│   │   ├── iam/                [FR-OTH-02]
│   │   │   └── internal/
│   │   ├── catalog/            [R1-CAT-02]
│   │   │   └── internal/
│   │   └── resources/          [FR-RES-01]
│   │       └── internal/
│   │           └── metadata/
│   ├── src/main/resources/
│   │   └── db/migration/      [R1-DB-01]
│   └── src/test/java/com/soores/
└── web/                       [R1-WEB-01]
    ├── astro.config.mjs
    └── src/
        ├── pages/
        ├── components/
        └── lib/
```

### 2. Release 1 coverage

| Module | API endpoints | Data ownership |
| --- | --- | --- |
| IAM | Signup, login, current user, logout | users |
| Resources | Browse, search, details, drafts, publish, content lookup | 8 resource-related tables |
| Catalog | List and create subjects | subjects |

All three value enums—EntryLevel, ExitLevel, and MaterialPurpose—belong to resources.

### 3. Module dependencies

Only resources depends on other business modules, through their public interfaces. Internal types are hidden and dependency cycles are checked through Spring Modulith.

### 4. Main architectural tradeoffs

| Decision | Advantage | Drawback |
| --- | --- | --- |
| Three business modules | Simple ownership and independent testing | Requires boundary discipline |
| Internal packages | Strong encapsulation | Small amount of interface boilerplate |
| Flyway migrations | Reproducible database evolution | Schema changes need careful versioning |
| Astro SSR | Simple server-rendered pages | Requires server runtime and session integration |

The proposed database and SSR layouts follow the official Flyway, Spring Session and Astro documentation.

Important implementation detail: Move ContentController into resources so /contents can reuse resource searching without creating a circular dependency. Also retain CSRF protection for cookie-based authentication and SSRF protection when fetching submitted URLs.

The existing Java classes are mostly empty placeholders, so the deliverable is an architecture blueprint, not a completed application.

## 5. Comparison

We kept Claude’s structure because it follows the modules in `release_1.md`, uses our real requirement IDs, explains every change from our draft, and shows where each Release 1 item belongs. We added SSRF protection to the metadata fetcher based on ChatGPT’s suggestion, which Claude had missed. We rejected ChatGPT’s invented requirement IDs and its suggestion to move content search, since the one-way dependencies already avoid the loop. We also corrected an overstatement in Claude’s drawbacks table.

## 6. What We Kept and Why

We used Claude’s structure as our starting point because it follows the modules in `release_1.md` (IAM, Resources, Catalog), uses requirement IDs from our specification, and explains the changes from our first draft. We kept content search in Catalog because the dependency already goes one way, from catalog to resources, so there was no need to move it as ChatGPT suggested. We did take ChatGPT’s warning about SSRF: users submit URLs that our server fetches, which creates a risk Claude hadn’t mentioned. We left out ChatGPT’s requirement IDs because they aren’t in our specification.

## 7. Final Decision

Our final MVP structure follows Claude’s proposal with two corrections. The metadata fetcher must block private and local addresses to protect against SSRF. We also corrected the claim that classes “must be public to work in Java”: only classes accessed from another package need to be public. We kept three business modules (`iam`, `resources`, and `catalog`), a shared module for security and utilities, and an Astro web client behind Nginx.

## 8. How We Validated

We went through `release_1.md` and checked each feature, endpoint, table, and enum against the final tree. All 4 features, 12 endpoints, 10 tables, and 3 enums have one place in the structure. We also opened each source link to check that it worked and supported the convention it was cited for. Comparing the outputs helped us spot ChatGPT’s invented requirement IDs and Claude’s overstatement about public classes. Our `ModularityTests` test uses Spring Modulith to check module boundaries on each build and catch violations as we add code.

## 9. AI Use Summary

We used Claude Opus 5.5 and ChatGPT GPT-6.1 Sol to get feedback on our first folder structure draft. We compared their suggestions with our Release 1 requirements, kept Claude’s structure as our base, and added ChatGPT’s warning about SSRF. We chose what to keep, rejected suggestions that didn’t fit, and corrected the issues we found.

## 10. Sources

Spring Modulith, fundamentals:

https://docs.spring.io/spring-modulith/reference/fundamentals.html

Spring Modulith, verification:

https://docs.spring.io/spring-modulith/reference/verification.html

Spring Boot, Spring Session:

https://docs.spring.io/spring-boot/reference/web/spring-session.html

Spring Boot, Docker Compose support:

https://docs.spring.io/spring-boot/reference/features/dev-services.html

Flyway migration file naming:

https://developer.harness.io/docs/database-devops/concepts/flyway-migrations-file-structure

Astro, project structure:

https://docs.astro.build/en/basics/project-structure/

Astro, on-demand rendering:

https://docs.astro.build/en/guides/on-demand-rendering/

Astro, middleware:

https://docs.astro.build/en/guides/middleware/

Gradle, version catalogs:

https://docs.gradle.org/current/userguide/version_catalogs.html
