#!/bin/bash
# CI smoke test: a 60 s `kite` run must survive to 0:30 with zero console errors.
# Needs a dev server (window.__game is dev-only) at $PLAYTEST_URL (default http://localhost:5173).
set -euo pipefail
out=${1:-playtest-out}
mkdir -p "$out"
"$(dirname "$0")/run.sh" kite 60 "$out" | tee "$out/smoke.txt"
node -e '
const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const fails = [];
if (r.errors.length) fails.push(`console errors: ${r.errors.slice(0, 3).join(" | ")}`);
if (r.deadAt === null || r.deadAt < 30) fails.push(`died at ${r.deadAt}s (need >= 30s)`);
if (fails.length) { console.error("SMOKE FAIL:\n- " + fails.join("\n- ")); process.exit(1); }
console.log(`SMOKE OK: survived ${r.deadAt}s, 0 errors`);
' "$out/kite_log.json"
