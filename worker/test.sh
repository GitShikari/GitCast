#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
tmp=$(mktemp -d)
export GITCAST_TOKEN=local-test-only
origin=http://127.0.0.1:18787
node_modules/.bin/wrangler dev --local --port 18787 --persist-to "$tmp/state" --var "GITCAST_TOKEN:$GITCAST_TOKEN" --show-interactive-dev-session=false &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; rm -rf "$tmp"' EXIT
for i in {1..40}; do
  curl -s "$origin/live.m3u8" >/dev/null && break
  sleep .5
done
test "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$origin/publish")" = 401
git init -q --bare "$tmp/repo"
for run in 1 2; do
  ../gitcast --remote "$tmp/repo" --worker "$origin" --seconds 1 --output "$tmp/$run"
  sha=$(git --git-dir="$tmp/repo" rev-parse gitcast-live)
  curl -fsS -D "$tmp/headers" "$origin/live.m3u8" > "$tmp/result"
  grep -i 'cache-control: no-store' "$tmp/headers"
  grep -F "/$sha/" "$tmp/result"
done
