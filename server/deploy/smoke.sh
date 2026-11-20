#!/usr/bin/env bash
# End-to-end check of the running Swarm stack, through the gateway, the way a browser uses it: every Microhooks stream,
# then Swarm itself (a rolling update, scaling, a crashed replica). Usage: smoke.sh [gateway, default localhost:8080]
set -euo pipefail
API="${1:-http://localhost:8080}/api/v1"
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

sign_up() {
    local who=$1 first=$2
    call "$who" GET /users/me # hands out the CSRF cookie
    call "$who" POST /users "{\"username\":\"$who$RUN\",\"firstName\":\"$first\",\"lastName\":\"Smoke\",\"email\":\"$who$RUN@smoke.test\",\"password\":\"$PASSWORD\"}"
    expect 201 "$first signs up (iam)"
    eval "${who}_id=$(jq -r .id <<< "$BODY")"
}

step "One entrance: the gateway routes by path"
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
votable() { call omar PUT "/votes/resource/$resource" '{"value":"UP"}'; [ "$STATUS" = 200 ]; }
eventually "Omar upvotes it (community checks its copy)" votable
call omar POST /comments "{\"targetType\":\"RESOURCE\",\"targetId\":\"$resource\",\"body\":\"Smoke test comment\"}"; expect 201 "Omar comments (community)"

step "community-scores: search shows the vote and the comment"
counted() { call visitor GET "/contents?contributorId=$sara_id"; [ "$(jq '.items[0] | "\(.netVotes)/\(.commentCount)"' <<< "$BODY")" = '"1/1"' ]; }
eventually "content's search index: 1 vote, 1 comment" counted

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
ok "content runs 3 copies: $(docker service ls --filter name=soores_content --format '{{.Replicas}}')"
(for _ in $(seq 100); do curl -s -o /dev/null -w '%{http_code}\n' "$API/contents?limit=1"; sleep 0.05; done) > "$JARS/during-crash" &
traffic=$!
sleep 1
docker kill "$(docker ps -q --filter name=soores_content | head -1)" > /dev/null
wait $traffic
failures=$(grep -vc '^200$' "$JARS/during-crash" || true)
ok "100 searches while a copy crashed: $failures failed"
healed() { [ "$(docker service ls --filter name=soores_content --format '{{.Replicas}}')" = 3/3 ]; }
eventually "Swarm replaced the crashed copy (3/3)" healed
docker service scale --detach=false soores_content=2 > /dev/null

printf '\nAll checks passed.\n'
