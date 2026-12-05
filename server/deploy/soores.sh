#!/usr/bin/env bash
# SOORES on Docker. Usage: soores.sh up | down | dev
#   up    Docker Swarm (a one-node swarm is created if this machine has none): prod profile, two replicas each, the
#         site on :8080
#   down  removes the Swarm stack (its volumes stay)
#   dev   docker compose for local development: the backend only (dev profile, seed data, one replica each, no
#         database standby), logs here; the site runs on its own with `pnpm dev`
# SOORES_READ_REPLICA=off soores.sh up: no standby for content's database (a machine short of memory); content then
# reads and writes its primary only. Its volume stays, and the standby catches up when it's turned on again.
set -euo pipefail
cd "$(dirname "$0")"
# Each database's password, and the replication role's, as Docker secrets.
for secret in iam_db_password content_db_password community_db_password notify_db_password \
        content_db_replication_password; do
    [ -f "$secret" ] || (umask 077 && openssl rand -hex 24 > "$secret")
done
# notify's Firebase key: put the real one here (README: "Push notifications"). Without it, "{}": pushes are off.
[ -f firebase_service_account.json ] || (umask 077 && echo '{}' > firebase_service_account.json)
FIREBASE_KEY_VERSION=$(shasum firebase_service_account.json | cut -c1-8)
export FIREBASE_KEY_VERSION
# A Swarm config's name changes with its contents.
GATEWAY_VERSION=$(shasum nginx.conf | cut -c1-8)
DB_ENTRYPOINT_VERSION=$(shasum db-entrypoint.sh | cut -c1-8)
DB_HBA_VERSION=$(shasum pg_hba.conf | cut -c1-8)
export GATEWAY_VERSION DB_ENTRYPOINT_VERSION DB_HBA_VERSION
if [ "${SOORES_READ_REPLICA:-on}" = off ] || [ "${1:-}" = dev ]; then
    export SOORES_CONTENT_DB_REPLICAS=0 SOORES_CONTENT_REPLICA_URL= # content: one database, no read routing
fi

deploy() { docker stack deploy --prune --detach=false -c stack.yml soores; }
roll() { # each service onto its new image, one copy at a time
    for service in "$@"; do docker service update --detach=false --quiet --force "soores_$service"; done
}

case "${1:-}" in
    up)
        [ "$(docker info --format '{{.Swarm.LocalNodeState}}')" = active ] || docker swarm init > /dev/null
        docker compose -f stack.yml build iam content community notify
        if docker image inspect soores/web > /dev/null 2>&1; then # an update: the site keeps running meanwhile
            update=yes
            deploy
            roll iam content community notify
        else # the first start: the site waits, since its image is built from the running API
            update=
            SOORES_WEB_REPLICAS=0 deploy
        fi
        # `next build` prerenders pages from the API, through the gateway: wait until it answers.
        for _ in $(seq 120); do curl -sf -o /dev/null localhost:8080/api/v1/subjects && break; sleep 2; done
        curl -sf -o /dev/null localhost:8080/api/v1/subjects || { echo "the API did not answer on :8080" >&2; exit 1; }
        docker compose -f stack.yml build web
        deploy
        [ -z "$update" ] || roll web
        ;;
    down)
        docker stack rm soores
        ;;
    dev)
        SOORES_PROFILE=dev SOORES_REPLICAS=1 docker compose -p soores-dev -f stack.yml up --build \
            $(docker compose -f stack.yml config --services | grep -vx -e web -e content-db-replica)
        ;;
    *)
        echo "usage: $0 up | down | dev" >&2
        exit 2
        ;;
esac
