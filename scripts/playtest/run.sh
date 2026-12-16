#!/bin/bash
# Silent headless playtest. Needs `npm run dev` on :5173 (dev build exposes window.__game) and google-chrome.
# Usage: scripts/playtest/run.sh <bot|kite|idle> [maxSeconds=480] [outDir=playtest-out]
set -euo pipefail
mode=${1:-kite}; max=${2:-480}; out=${3:-playtest-out}
port=$((9400 + RANDOM % 500)); prof=$(mktemp -d)
mkdir -p "$out"
flags=(--headless=new --mute-audio --remote-debugging-port=$port --user-data-dir="$prof")
# Enable software WebGL in headless Chrome unless CANVAS=1 is requested explicitly.
[ -z "${CANVAS:-}" ] && flags+=(--use-angle=swiftshader --enable-unsafe-swiftshader)
# CI runners (Ubuntu 24.04 AppArmor) block Chrome's user-namespace sandbox.
[ -n "${CI:-}" ] && flags+=(--no-sandbox --disable-dev-shm-usage)
"${CHROME:-google-chrome}" "${flags[@]}" about:blank >"$out/chrome.log" 2>&1 &
CP=$!; trap 'kill $CP 2>/dev/null; wait $CP 2>/dev/null; rm -rf "$prof" 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do
  curl -sf "http://127.0.0.1:$port/json/version" >/dev/null && break
  kill -0 $CP 2>/dev/null || { echo "Chrome exited early:"; cat "$out/chrome.log"; exit 1; }
  sleep 0.5
done
node "$(dirname "$0")/bot.mjs" $port "$out" "$mode" "$max"
