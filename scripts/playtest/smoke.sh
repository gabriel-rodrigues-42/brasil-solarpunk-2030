#!/bin/bash
# CI smoke test: a `kite` run must reach 0:30 of game time alive, with zero console errors.
# Game time is capped at 30 s; real time at PLAYTEST_WALL_SEC (default 300) for slow software-GL runners.
# Needs a dev server (window.__game is dev-only) at $PLAYTEST_URL (default http://localhost:5173).
set -euo pipefail
out=${1:-playtest-out}
mkdir -p "$out"
PLAYTEST_WALL_SEC=${PLAYTEST_WALL_SEC:-300} "$(dirname "$0")/run.sh" kite 30 "$out" | tee "$out/smoke.txt"
node -e '
const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const fails = [];
if (r.errors.length) fails.push(`console errors: ${r.errors.slice(0, 3).join(" | ")}`);
const reached = r.deadAt ?? r.reachedSec;
if (reached < 30) fails.push(`only reached ${reached}s of game time (need >= 30s)`);
if (fails.length) { console.error("SMOKE FAIL:\n- " + fails.join("\n- ")); process.exit(1); }
console.log(`SMOKE OK: reached ${reached}s, 0 errors`);
' "$out/kite_log.json"
