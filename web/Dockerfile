# The site's image. Built from the repository root (the pnpm workspace and its lockfile live there):
#   docker build -f web/Dockerfile --build-arg API_ORIGIN=… .     (server/deploy/stack.yml builds it)
# `next build` prerenders pages from the API, so API_ORIGIN must answer during the build, at the address the running
# containers use too: Next writes the /api rewrite into the build.

# Build: install the web package only, then build the standalone server (next.config.ts: output 'standalone').
FROM node:22-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY web/package.json web/
RUN pnpm install --frozen-lockfile --filter web
COPY web web
ARG API_ORIGIN
ENV API_ORIGIN=${API_ORIGIN} NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter web build

# Run: Node, the traced server and its files, and the static assets it serves.
FROM node:22-alpine
WORKDIR /app
# HOSTNAME: Docker sets it to the container id, and Next would listen on that address only.
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000 NEXT_TELEMETRY_DISABLED=1
COPY --from=build --chown=node /repo/web/.next/standalone ./
COPY --from=build --chown=node /repo/web/.next/static ./web/.next/static
COPY --from=build --chown=node /repo/web/public ./web/public
USER node
EXPOSE 3000
# busybox wget follows the redirect from / to the visitor's language. Swarm waits for "healthy" before it moves on.
HEALTHCHECK --interval=10s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/ || exit 1
CMD ["node", "web/server.js"]
