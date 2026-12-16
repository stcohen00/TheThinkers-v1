#!/usr/bin/env bash
set -euo pipefail
url=${1:?Missing app URL}
key=${API_KEYS%%,*}
curl -fsS --retry 12 --retry-all-errors --retry-delay 5 --max-time 10 "$url/healthz" | jq -e '.ok == true' >/dev/null
curl -fsS "$url/" | grep -q 'id="root"'
[[ $(curl -sS -o /dev/null -w '%{http_code}' "$url/api/thinkers") == 401 ]]
auth="Authorization: Bearer $key"
curl -fsS -H "$auth" "$url/api/thinkers" | jq -e 'map(.id) | unique | length >= 17' >/dev/null
curl -fsS --max-time 200 -H "$auth" -H 'Content-Type: application/json' \
  -d '{"topic":"Should a team try a four-day workweek?"}' "$url/api/convene" |
  jq -e --arg mode "${2:-stub}" '
    (.turns | length == 4) and
    (.turns | map(.thinkerId) | unique | length == 2) and
    (all(.turns[]; .content | length > 0)) and
    (.synthesis | length > 0) and
    ((.synthesis | startswith("Offline example")) == ($mode == "stub"))
  ' >/dev/null
echo 'Verified web, health, API access, catalog, debate and final answer.'
