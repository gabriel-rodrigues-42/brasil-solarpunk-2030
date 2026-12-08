#!/bin/bash
# Silent headless playtest. Needs `npm run dev` on :5173 (dev build exposes window.__game) and google-chrome.
# Usage: scripts/playtest/run.sh <bot|kite|idle> [maxSeconds=480] [outDir=playtest-out]
set -euo pipefail
mode=${1:-kite}; max=${2:-480}; out=${3:-playtest-out}
port=$((9400 + RANDOM % 500)); prof=$(mktemp -d)
mkdir -p "$out"
"${CHROME:-google-chrome}" --headless=new --mute-audio --remote-debugging-port=$port --user-data-dir="$prof" about:blank >/dev/null 2>&1 &
CP=$!; trap 'kill $CP 2>/dev/null; wait $CP 2>/dev/null; rm -rf "$prof" 2>/dev/null || true' EXIT
sleep 2
node "$(dirname "$0")/bot.mjs" $port "$out" "$mode" "$max"
