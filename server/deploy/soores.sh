#!/usr/bin/env bash
# The SOORES backend on Docker. Usage: soores.sh up | down | dev
#   up    Docker Swarm (a one-node swarm is created if this machine has none): prod profile, two replicas each
#   down  removes the Swarm stack (its volumes stay)
#   dev   docker compose for local development: dev profile (seed data), one replica each, logs here
set -euo pipefail
cd "$(dirname "$0")"
[ -f db_password ] || (umask 077 && openssl rand -hex 24 > db_password) # the database password, a Docker secret
GATEWAY_VERSION=$(shasum nginx.conf | cut -c1-8) POSTGRES_INIT_VERSION=$(shasum postgres-init.sh | cut -c1-8)
export GATEWAY_VERSION POSTGRES_INIT_VERSION # a Swarm config's name changes with its contents

case "${1:-}" in
    up)
        [ "$(docker info --format '{{.Swarm.LocalNodeState}}')" = active ] || docker swarm init > /dev/null
        docker compose -f stack.yml build
        redeploy=$(docker service ls -q --filter label=com.docker.stack.namespace=soores)
        docker stack deploy --detach=false -c stack.yml soores
        if [ -n "$redeploy" ]; then # the stack was running: roll each service onto its new image, one copy at a time
            for service in iam content community; do
                docker service update --detach=false --quiet --force "soores_$service"
            done
        fi
        ;;
    down)
        docker stack rm soores
        ;;
    dev)
        SOORES_PROFILE=dev SOORES_REPLICAS=1 docker compose -p soores-dev -f stack.yml up --build
        ;;
    *)
        echo "usage: $0 up | down | dev" >&2
        exit 2
        ;;
esac
