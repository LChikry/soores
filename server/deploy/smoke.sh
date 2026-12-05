#!/usr/bin/env bash
# End-to-end check of the running Swarm stack, through the gateway, the way a browser uses it: every Microhooks stream,
# then Swarm itself (a rolling update, scaling, a crashed replica, a crashed database), then content's database standby
# (visitors' reads, lag, a crashed standby). Usage: smoke.sh [gateway, default localhost:8080]
set -euo pipefail
SITE="${1:-http://localhost:8080}"
API="$SITE/api/v1"
JARS=$(mktemp -d)
trap 'rm -rf "$JARS"' EXIT
RUN=$(date +%s)
PASSWORD=correct-horse

step() { printf '\n== %s\n' "$*"; }
ok() { printf '   ok  %s\n' "$*"; }
fail() { printf '   FAILED  %s\n' "$*"; exit 1; }

# One browser per person: a cookie jar, and the CSRF cookie echoed in a header. Sets STATUS and BODY.
call() {
    local who=$1 method=$2 path=$3 data=${4:-}
    local token
    token=$(awk '$6 == "XSRF-TOKEN" { print $7 }' "$JARS/$who" 2>/dev/null || true)
    BODY=$(curl -s -w '\n%{http_code}' -b "$JARS/$who" -c "$JARS/$who" -X "$method" \
        -H 'Content-Type: application/json' -H "X-XSRF-TOKEN: $token" ${data:+--data "$data"} "$API$path")
    STATUS=${BODY##*$'\n'}
    BODY=${BODY%$'\n'*}
}

# The streams are asynchronous: retry a check for up to 30 s.
eventually() {
    local what=$1
    shift
    for _ in $(seq 60); do
        if "$@"; then ok "$what"; return; fi
        sleep 0.5
    done
    fail "$what (last answer: $STATUS $BODY)"
}

expect() { [ "$STATUS" = "$1" ] || fail "$2: expected $1, got $STATUS $BODY"; ok "$2"; }

# Docker's name filters match prefixes (soores_content also finds soores_content-db): compare whole names instead.
replicas() { docker service ls --format '{{.Name}} {{.Replicas}}' | awk -v name="soores_$1" '$1 == name { print $2 }'; }
container() { docker ps --format '{{.ID}} {{.Names}}' | awk -v task="soores_$1." 'index($2, task) == 1 { print $1; exit }'; }

sign_up() {
    local who=$1 first=$2
    call "$who" GET /users/me # hands out the CSRF cookie
    call "$who" POST /users "{\"username\":\"$who$RUN\",\"firstName\":\"$first\",\"lastName\":\"Smoke\",\"email\":\"$who$RUN@smoke.test\",\"password\":\"$PASSWORD\"}"
    expect 201 "$first signs up (iam)"
    eval "${who}_id=$(jq -r .id <<< "$BODY")"
}

# A page of the site through the gateway: sets STATUS, and the page in $JARS/page.html.
page() { STATUS=$(curl -s -L -o "$JARS/page.html" -w '%{http_code}' "$SITE$1"); }

step "One entrance: the gateway routes by path"
page /; expect 200 "GET / -> web (the site, redirected to a language)"
grep -qi soores "$JARS/page.html" || fail "the page doesn't look like SOORES"; ok "Explore is rendered by Next.js"
call visitor GET /subjects; expect 200 "GET /subjects -> content"
call visitor GET /users/me; expect 204 "GET /users/me -> iam (a visitor)"

step "iam-users: content and community keep a copy of every user"
sign_up admin Adam
sign_up sara Sara
sign_up omar Omar
profile_ready() { call visitor GET "/profiles/sara$RUN"; [ "$STATUS" = 200 ]; }
eventually "Sara's profile page is served by content, from its copy" profile_ready

step "content-contents: community learns about new content"
call sara POST /resources-drafts "{\"url\":\"https://example.com/soores-smoke-$RUN\"}"; expect 201 "Sara pastes a link (content fetches its metadata)"
draft=$(jq -r .id <<< "$BODY")
call sara POST /resources "{\"draftId\":\"$draft\",\"title\":\"Smoke test $RUN\",\"subjectId\":\"01M0WCN9G00SKHS01HFYHV2YCX\",\"entryLevel\":\"NEWCOMER\",\"exitLevel\":\"BEGINNER\",\"materialPurpose\":\"BREADTH\",\"resourceType\":\"article\"}"
expect 201 "Sara publishes it"
resource=$(jq -r .id <<< "$BODY")
shown() { page "/en/resources/$resource"; [ "$STATUS" = 200 ] && grep -q "Smoke test $RUN" "$JARS/page.html"; }
eventually "the site shows its page (web reads content through the gateway)" shown
votable() { call omar PUT "/votes/resource/$resource" '{"value":"UP"}'; [ "$STATUS" = 200 ]; }
eventually "Omar upvotes it (community checks its copy)" votable
call omar POST /comments "{\"targetType\":\"RESOURCE\",\"targetId\":\"$resource\",\"body\":\"Smoke test comment\"}"; expect 201 "Omar comments (community)"

step "notify: Subscribe, and its copies of content and comments (no push without a browser token)"
call omar PUT /notifications/subscriptions/01M0WCN9G00SKHS01HFYHV2YCX; expect 204 "Omar subscribes to the subject (notify)"
call omar GET /notifications/subscriptions
[ "$(jq -r '.subjectIds[0]' <<< "$BODY")" = 01M0WCN9G00SKHS01HFYHV2YCX ] || fail "Omar's subscriptions: $BODY"; ok "notify lists it"
notify_sql() { docker exec "$(container notify-db)" psql -U notify -d notify -tAXc "$1"; }
announced() { [ "$(notify_sql "SELECT announced FROM content_views WHERE content_id = '$resource'")" = t ]; }
eventually "notify copied Sara's resource and announced it" announced
remembered() { [ "$(notify_sql "SELECT author_id FROM comment_views WHERE target_id = '$resource'")" = "$omar_id" ]; }
eventually "notify remembers who wrote Omar's comment" remembered

step "community-scores: search shows the vote and the comment"
counted() { call visitor GET "/contents?contributorId=$sara_id"; [ "$(jq '.items[0] | "\(.netVotes)/\(.commentCount)"' <<< "$BODY")" = '"1/1"' ]; }
eventually "content's search index: 1 vote, 1 comment" counted

step "A database per service: community's database crashes, the rest of the site keeps working"
docker kill "$(container community-db)" > /dev/null
call omar PUT "/votes/resource/$resource" '{"value":"UP"}'
[ "$STATUS" != 200 ] || fail "a vote was saved with community's database down"; ok "votes fail ($STATUS): community has no database"
call visitor GET "/contents?contributorId=$sara_id"; expect 200 "search still answers (content's own database)"
call sara GET /users/me; expect 200 "Sara is still signed in (iam's own database)"
eventually "Swarm restarted the database and votes work again" votable

step "Rolling update: Adam becomes administrator (iam restarts with SOORES_BOOTSTRAP_ADMINS, one copy at a time)"
failures=0 requests=0
(while true; do curl -s -o /dev/null -w '%{http_code}\n' "$API/users/me"; sleep 0.2; done) > "$JARS/during-update" &
traffic=$!
docker service update --detach=false --quiet --env-add "SOORES_BOOTSTRAP_ADMINS=admin$RUN@smoke.test" soores_iam > /dev/null
{ kill $traffic && wait $traffic; } 2> /dev/null || true
requests=$(wc -l < "$JARS/during-update" | tr -d ' ')
failures=$(grep -vc '^204$' "$JARS/during-update" || true)
[ "$failures" = 0 ] || fail "$failures of $requests requests failed during the update"
ok "$requests requests during the update, none failed"
call admin POST /sessions "{\"email\":\"admin$RUN@smoke.test\",\"password\":\"$PASSWORD\"}"; expect 201 "Adam signs in again (a role change ends sessions)"
call admin GET /users/me
[ "$(jq -r .role <<< "$BODY")" = ADMINISTRATOR ] || fail "Adam is $(jq -r .role <<< "$BODY")"; ok "Adam is ADMINISTRATOR"

step "content-moderation: a ban decided in content is applied by iam and community"
banned() { call admin POST "/moderation/users/$omar_id/ban" '{"reason":"smoke test","removeContent":true}'; [ "$STATUS" = 204 ]; }
eventually "Adam bans Omar and removes his content (content knows Adam's new role)" banned
signed_out() { call omar GET /users/me; [ "$STATUS" = 204 ]; }
eventually "iam ended Omar's session" signed_out
call omar POST /sessions "{\"email\":\"omar$RUN@smoke.test\",\"password\":\"$PASSWORD\"}"; expect 403 "Omar can't sign in again"
gone() { call visitor GET "/comments?targetType=RESOURCE&targetId=$resource"; [ "$(jq '.items | length' <<< "$BODY")" = 0 ]; }
eventually "community removed Omar's comment" gone
uncounted() { call visitor GET "/contents?contributorId=$sara_id"; [ "$(jq '.items[0].commentCount' <<< "$BODY")" = 0 ]; }
eventually "and search no longer counts it" uncounted

step "Replicas and self-healing: content scaled to 3, then one copy crashes"
docker service scale --detach=false soores_content=3 > /dev/null
ok "content runs 3 copies: $(replicas content)"
(for _ in $(seq 100); do curl -s -o /dev/null -w '%{http_code}\n' "$API/contents?limit=1"; sleep 0.05; done) > "$JARS/during-crash" &
traffic=$!
sleep 1
docker kill "$(container content)" > /dev/null
wait $traffic
failures=$(grep -vc '^200$' "$JARS/during-crash" || true)
ok "100 searches while a copy crashed: $failures failed"
healed() { [ "$(replicas content)" = 3/3 ]; }
eventually "Swarm replaced the crashed copy (3/3)" healed
docker service scale --detach=false soores_content=2 > /dev/null

step "Read replica: visitors read content's database standby"
if [ "$(replicas content-db-replica)" = 0/0 ]; then
    ok "skipped: the standby is off (SOORES_READ_REPLICA=off)"
else
    content_sql() { docker exec "$(container "$1")" psql -U content -d content -tAXc "$2"; }
    streaming() {
        [ "$(content_sql content-db "SELECT state FROM pg_stat_replication WHERE application_name = 'content_db_replica'")" = streaming ]
    }
    eventually "content-db streams to content-db-replica" streaming
    [ "$(content_sql content-db-replica 'SELECT pg_is_in_recovery()')" = t ] || fail "the standby isn't in recovery"
    ok "the standby is read-only (in recovery)"

    # Transactions the standby has committed: statistics, flushed within a few seconds.
    standby_commits() { content_sql content-db-replica "SELECT xact_commit FROM pg_stat_database WHERE datname = 'content'"; }
    # Visitors read the standby when SINCE (a commit count) has grown by at least N: an arbitrarily long wait, since
    # its pool can take 30 s to move back after the standby returns.
    standby_served() {
        local since=$1 n=$2
        for _ in $(seq 120); do
            [ $(( $(standby_commits) - since )) -ge "$n" ] && return
            curl -s -o /dev/null "$API/contents?limit=1"
            sleep 0.5
        done
        return 1
    }
    since=$(standby_commits)
    for _ in $(seq 50); do
        STATUS=$(curl -s -o /dev/null -w '%{http_code}' "$API/contents?limit=5")
        [ "$STATUS" = 200 ] || fail "a visitor's search answered $STATUS"
    done
    standby_served "$since" 50 || fail "the standby committed $(( $(standby_commits) - since )) transactions for 50 searches"
    ok "50 visitors' searches were served by the standby"

    now_ms() { perl -MTime::HiRes=time -e 'printf "%d\n", time * 1000'; }
    call sara POST /resources-drafts "{\"url\":\"https://example.com/soores-replica-$RUN\"}"; expect 201 "Sara pastes another link"
    draft=$(jq -r .id <<< "$BODY")
    call sara POST /resources "{\"draftId\":\"$draft\",\"title\":\"Replica $RUN\",\"subjectId\":\"01M0WCN9G00SKHS01HFYHV2YCX\",\"entryLevel\":\"NEWCOMER\",\"exitLevel\":\"BEGINNER\",\"materialPurpose\":\"BREADTH\",\"resourceType\":\"article\"}"
    expect 201 "Sara publishes it (on the primary)"
    published=$(now_ms) replicated=
    copied=$(jq -r .id <<< "$BODY")
    for _ in $(seq 500); do
        [ "$(content_sql content-db-replica "SELECT count(*) FROM resources WHERE resource_id = '$copied'")" = 1 ] \
            && { replicated=$(now_ms); break; }
    done
    [ -n "$replicated" ] || fail "the new resource didn't reach the standby"
    lag=$(( replicated - published ))
    [ "$lag" -le 5000 ] || fail "the standby got it after $lag ms"
    ok "the standby had it $lag ms later (an upper bound: this counts docker exec), replay_lag $(content_sql content-db \
        "SELECT coalesce(replay_lag::text, 'idle') FROM pg_stat_replication WHERE application_name = 'content_db_replica'")"

    (for _ in $(seq 100); do curl -s -o /dev/null -w '%{http_code}\n' "$API/contents?limit=1"; sleep 0.05; done) \
        > "$JARS/during-standby-crash" &
    traffic=$!
    sleep 1
    docker kill "$(container content-db-replica)" > /dev/null
    wait $traffic
    failures=$(grep -vc '^200$' "$JARS/during-standby-crash" || true)
    ok "100 searches while the standby crashed: $failures failed (only those already waiting on it can)"
    eventually "Swarm restarted the standby, and it streams again" streaming
    since=$(standby_commits)
    standby_served "$since" 20 || fail "visitors' reads didn't come back to the standby"
    ok "visitors read the standby again"
fi

printf '\nAll checks passed.\n'
