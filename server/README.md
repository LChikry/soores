# Soores backend

[Run Soores locally](../README.md#quickstart) · [API contract](../web/openapi.json) · [Deployment](#deployment) · [Push notifications](#push-notifications) · [Database replica](#database-replica)

An nginx gateway routes requests to four Spring Boot services. Each owns a PostgreSQL database.
Services exchange events over Kafka using Omar Iraqi’s [Microhooks](microhooks/README.md).
Each service keeps local copies of the data it needs from other services, so it can handle requests
without calling them over HTTP. Within a service, modules use Spring Modulith APIs and events.

## Services and events

```mermaid
flowchart LR
    browser --> gw["gateway (nginx) :8080"]
    gw -- "pages" --> web["web (Next.js)"]
    web -- "/api, from Server Components" --> gw
    gw -- "/api: /users /sessions /admin" --> iam
    gw -- "/api: /votes /comments" --> community
    gw -- "/api: /notifications" --> notify
    gw -- "/api: everything else" --> content
    iam --- iamdb[("iam-db")]
    content --- contentdb[("content-db")]
    content -- "visitors' reads" --- contentreplica[("content-db-replica")]
    contentdb -. "streaming replication" .-> contentreplica
    community --- communitydb[("community-db")]
    iam -. "iam-users" .-> content
    iam -. "iam-users" .-> community
    content -. "content-contents" .-> community
    content -. "content-moderation" .-> iam
    content -. "content-moderation" .-> community
    community -. "community-comments, community-scores" .-> content
    notify --- notifydb[("notify-db")]
    iam -. "iam-users" .-> notify
    content -. "content-contents, content-moderation" .-> notify
    community -. "community-comments" .-> notify
    notify -- "pushes" --> fcm["Firebase Cloud Messaging"]
```

| Service | Owns | Publishes (Microhooks) | Consumes |
|---|---|---|---|
| iam | accounts, sign-in, roles, bans | `iam-users`: every user, as a `UserCard` (`@Source`, excludes email and password hash) | bans and unbans on `content-moderation` |
| content | resources, guides, paths, subjects, search, reports, moderation | `content-contents` (what community checks before a vote or a comment), `content-moderation` (moderators' decisions) | `iam-users`, `community-comments`, `community-scores` |
| community | votes, comments, scores | `community-comments` (`@Source`), `community-scores` (counts for search) | `iam-users`, `content-contents`, comment decisions on `content-moderation` |
| notify | browsers' push tokens, subject subscriptions and push notifications (Firebase Cloud Messaging) | nothing | `iam-users`, `content-contents`, `community-comments`, `content-moderation` |

## Deployment

Run these commands from the repository root with Docker running. Stop the development stack first,
since both configurations use port 8080.

| Command | Effect |
| --- | --- |
| `pnpm stack:up` | Initialize a one-node Swarm if needed, build the images and serve the site at [localhost:8080](http://localhost:8080). |
| `pnpm stack:test` | Exercise a running **test stack** through the gateway. This creates data, rolls services and deliberately stops replicas and databases. |
| `pnpm stack:down` | Remove the Swarm stack and keep its volumes. |

The [deployment script](deploy/soores.sh) starts the API before building the site. Next.js needs
`http://gateway:8080` to prerender pages during the build. The [Swarm stack](deploy/stack.yml) runs
two copies of the site and each API service. Rolling updates start a healthy replacement before
stopping an old replica. The gateway balances requests and retries failed GETs on another replica.

Each database has a separate volume and password. Docker Swarm mounts passwords as secrets.
Redis stores sessions. The gateway trusts forwarded client addresses from the stack’s
`10.20.0.0/24` subnet only, so run any public tunnel inside the stack alongside the gateway.

For an HTTPS deployment, set the public origin and enable secure session cookies.
For example, a deployment behind TLS at `https://soores.com` would use the following command.

```sh
SOORES_CORS_ALLOWED_ORIGINS=https://soores.com SOORES_COOKIE_SECURE=true pnpm stack:up
```

Set `SOORES_BOOTSTRAP_ADMINS` to a comma-separated list of email addresses to promote
existing accounts to administrator at startup.

### Linux development troubleshooting

If the API logs show `AccessDeniedException: /run/secrets/spring.datasource.password`,
check the host file permissions on the generated `server/deploy/*_db_password` files.
Compose mounts these files from the host. On native Linux the service’s `soores` user
may have a different numeric UID from the owner. Grant read access to the specific
container user and restart the affected services. Keep the files private.

## Push notifications

The `notify` service sends [web push notifications](../docs/4_product_launches_alignment/release_3_notifications.md)
through Firebase Cloud Messaging. You can run the rest of Soores without Firebase credentials.

1. For your own deployment, configure a Firebase web app and its allowed origins.
   Next.js reads the public browser settings in [web/.env.production](../web/.env.production) at build time.
   The included settings target the Soores project, with browser restrictions for soores.com and localhost ports 8080 and 3100.
2. Place the matching service account JSON in the ignored file `server/deploy/firebase_service_account.json`.
   The Soores account uses the `roles/firebasecloudmessaging.admin` role. Keep this key out of Git.
   The deployment script creates an empty `{}` placeholder if the file is missing, which disables delivery.
3. Run `pnpm stack:up` after adding or replacing the key. The secret name includes a hash of the file.
   Swarm mounts it at the path in `SOORES_FIREBASE_CREDENTIALS`.
4. Test from [Settings](http://localhost:8080/en/settings). Only production builds register the service worker.

## Database replica

In Swarm, `content-db-replica` is a hot standby that receives changes asynchronously from
`content-db` through PostgreSQL streaming replication. Search and public pages generate most
of the reads. The other three services each use one database.

### Read routing

The shared library’s `ReadReplica` sends a transaction to the standby only when all three conditions hold.

- The request uses GET or HEAD.
- The visitor is signed out.
- The transaction uses `@Transactional(readOnly = true)`.

Writes, signed-in requests, and background jobs use the primary. This lets authors read their
edits immediately. Hibernate releases each connection after the transaction, so a request can
read from the standby and later write to the primary.

A guard checks the standby every two seconds. If it is unreachable or more than ten seconds
behind (`soores.datasource.replica.max-lag`), reads move to the primary until it recovers.
The JDBC URL lists the primary as a fallback. In-flight requests can fail during the switch.
Swarm restarts the standby, which resumes from its replication slot.

The standby typically uses 100–250 MB and has a 512 MB limit. To run without it, use
`SOORES_READ_REPLICA=off server/deploy/soores.sh up`. Its volume stays available for the next
start. The development profile always uses the primary alone.

### Manual failover

Both nodes run [db-entrypoint.sh](deploy/db-entrypoint.sh). A node with an empty volume clones
its peer with `pg_basebackup`, a replication slot, and the `replicator` secret. The data directory
determines each node’s role. A former primary refuses to start when its peer is already primary
and logs `FENCED`.

If the original primary fails, the standby can still serve visitor reads. Writes require manual
promotion. The steps below assume the original service names and roles. Check which node holds
the latest data before proceeding. Asynchronous replication can lose recent commits, and the
standby replicates accidental deletions too. Maintain independent backups.

1. Confirm the failure with `docker service ps soores_content-db` and the service logs.
2. Fence the failed primary with `docker service scale soores_content-db=0`. Verify it has stopped.
3. Promote the standby on the host running its container.

   ```sh
   docker exec $(docker ps -qf name=soores_content-db-replica) psql -U content -d content -c "SELECT pg_promote(true, 60)"
   ```

4. Confirm the promotion succeeded and writes have resumed. The JDBC URL uses `targetServerType=primary`
   to find the new primary without restarting the content service.
5. Preserve any data needed for recovery from the old primary. **The following commands delete its old
   volume** and let the service clone the new primary as a standby.

   ```sh
   docker volume rm soores_content-db
   docker service scale soores_content-db=1
   ```

The nodes now have reversed roles. Verify replication before relying on the standby.

## Operational limits

- Microhooks publishes from JPA hooks before the transaction commits. A rollback can leave an event
  on Kafka because this step has no outbox.
- Data copies and moderation decisions propagate asynchronously between services.
- In a single-node deployment, Redis, Kafka, and the iam, community, and notify databases each have
  one instance. Each stream has one partition, so one replica consumes it while all replicas serve HTTP.
- Rate limits apply per replica. Each web replica has its own Next.js page cache.
