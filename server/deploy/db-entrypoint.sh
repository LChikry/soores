#!/usr/bin/env bash
# Starts one node of a primary/standby database pair (stack.yml: content-db and content-db-replica), around the official
# image's own docker-entrypoint.sh. A node's role is kept in its data directory, not in the stack file, so promoting the
# standby needs no change here (README: "Database replica").
#   PEER   the other node's host name
#   NODE   this node's name: its replication slot on the peer, and its name in the peer's pg_stat_replication
#   ROLE   primary | standby: what an EMPTY volume becomes when the peer isn't a primary (a fresh install)
# On an empty volume, a node whose peer is a primary clones it (pg_basebackup) and runs as its hot standby. A node that
# was a primary refuses to start while its peer is a primary too (after a promote): two primaries would split the data.
set -euo pipefail
: "${PEER:?}" "${NODE:?}" "${ROLE:?}" "${POSTGRES_USER:?}" "${POSTGRES_DB:?}"
PGDATA=${PGDATA:-/var/lib/postgresql/18/docker}
PEER_WAIT=${PEER_WAIT:-30} # seconds a fresh primary waits for a peer that might already be the primary
owner_password=${POSTGRES_PASSWORD:-$(cat "${POSTGRES_PASSWORD_FILE:?}")}
replication_password=${REPLICATION_PASSWORD:-$(cat "${REPLICATION_PASSWORD_FILE:?}")}

# Passwords for libpq (this script, and the standby's connection to its primary) come from the secrets at every start: a
# new secret takes effect, and no password is written into the volume.
mkdir -p /run/soores
printf '*:*:*:%s:%s\n*:*:*:replicator:%s\n' "$POSTGRES_USER" "$owner_password" "$replication_password" \
    > /run/soores/pgpass
chown postgres:postgres /run/soores/pgpass
chmod 600 /run/soores/pgpass
export PGPASSFILE=/run/soores/pgpass PGCONNECT_TIMEOUT=3

# The peer's role: primary, standby or down.
peer_role() {
    local recovery
    recovery=$(gosu postgres psql -h "$PEER" -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAXc 'SELECT pg_is_in_recovery()' \
        2> /dev/null) || { echo down; return; }
    if [ "$recovery" = f ]; then echo primary; else echo standby; fi
}

# This node becomes the standby of its peer: the replication role and this node's slot on the peer (both kept in step
# with the secret), then a copy of the peer's data that streams from that slot.
clone_peer() {
    echo "db-entrypoint: $NODE clones $PEER and runs as its standby"
    gosu postgres psql -h "$PEER" -U "$POSTGRES_USER" -d "$POSTGRES_DB" -qX -v ON_ERROR_STOP=1 \
        -v password="$replication_password" -v slot="$NODE" <<'SQL'
SELECT 'CREATE ROLE replicator' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'replicator') \gexec
SELECT format('ALTER ROLE replicator WITH REPLICATION LOGIN PASSWORD %L', :'password') \gexec
SELECT pg_create_physical_replication_slot(:'slot')
WHERE NOT EXISTS (SELECT FROM pg_replication_slots WHERE slot_name = :'slot');
SQL
    mkdir -p "$PGDATA"
    chown postgres:postgres "$PGDATA"
    chmod 700 "$PGDATA"
    gosu postgres pg_basebackup -h "$PEER" -U replicator -D "$PGDATA" -X stream -S "$NODE" -R --checkpoint=fast -w
    # -R wrote standby.signal and a primary_conninfo; this one (last wins) names the node and reads the password file.
    printf "primary_conninfo = 'host=%s user=replicator passfile=/run/soores/pgpass application_name=%s'\n" \
        "$PEER" "$NODE" >> "$PGDATA/postgresql.auto.conf"
}

if [ ! -s "$PGDATA/PG_VERSION" ]; then # an empty volume
    waited=0
    while :; do
        case "$(peer_role)" in
            primary) clone_peer; break ;;
            standby) echo "db-entrypoint: $PEER is a standby; waiting for a primary to clone" ;;
            down)
                # No peer at all (`soores.sh dev` runs no replica), or a fresh install: the primary initializes.
                if [ "$ROLE" = primary ] && { ! getent hosts "$PEER" > /dev/null || [ "$waited" -ge "$PEER_WAIT" ]; }; then
                    break # docker-entrypoint.sh runs initdb
                fi
                echo "db-entrypoint: waiting for $PEER" ;;
        esac
        sleep 2
        waited=$((waited + 2))
    done
elif [ ! -f "$PGDATA/standby.signal" ] && [ "$(peer_role)" = primary ]; then
    echo "db-entrypoint: FENCED. $NODE was a primary, but $PEER is the primary now (promoted). Remove this node's volume" \
        "and it rejoins as $PEER's standby (README: \"Database replica\")." >&2
    exit 1
fi

[ "${1:-}" = postgres ] || set -- postgres "$@" # an entrypoint override drops the image's CMD
# hot_standby_feedback: a standby's long search isn't cancelled by the primary's vacuum (it may delay that vacuum).
# max_slot_wal_keep_size: a standby that is down for long can't fill the primary's disk with kept WAL; past 1 GB its
# slot is invalidated and the standby must be cloned again.
exec docker-entrypoint.sh "$@" -c hba_file=/etc/soores/pg_hba.conf -c hot_standby_feedback=on \
    -c max_slot_wal_keep_size=1GB
