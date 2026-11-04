# Soores web

The Next.js web tier of [Soores](../README.md). It only renders; data comes from the Spring Boot API (`../server`).

From the repository root, `pnpm dev` runs it together with the API. On its own:

```bash
pnpm dev         # http://localhost:3000
pnpm lint
pnpm typecheck
pnpm test        # Vitest unit tests
pnpm build && pnpm start
```

See [BUILD_NOTES.md](BUILD_NOTES.md) for the structure, the rendering rules and how they are implemented.
