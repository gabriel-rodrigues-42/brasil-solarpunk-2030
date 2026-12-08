/**
 * Site Worker: serves the built game (static assets) and a tiny run-history API backed by D1.
 *
 *   GET  /api/runs   header x-player-key → that player's last 300 runs
 *   POST /api/runs   header x-player-key, body {runs: RunLogEntry[]} (≤20) → stored (idempotent by id)
 *
 * The player key is a random 128-bit hex string generated in the browser. Only its SHA-256 is
 * stored, so the table never holds the sync code itself. No personal data is accepted.
 */

interface D1Result<T> {
  results: T[];
}
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<unknown>;
}
interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(stmts: D1PreparedStatement[]): Promise<unknown>;
}
interface Env {
  ASSETS: { fetch(req: Request): Promise<Response> };
  DB?: D1Database;
}

const KEY_RE = /^[a-f0-9]{32}$/;
const MAX_BODY = 32 * 1024;
const MAX_BATCH = 20;
const MIN_POST_GAP_MS = 10_000;
const MAX_ROWS_PER_PLAYER = 2000;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS runs (
    player TEXT NOT NULL,
    id TEXT NOT NULL,
    at TEXT NOT NULL,
    map TEXT NOT NULL,
    victory INTEGER NOT NULL,
    score INTEGER NOT NULL,
    data TEXT NOT NULL,
    received_at INTEGER NOT NULL,
    PRIMARY KEY (player, id)
  )`,
  'CREATE INDEX IF NOT EXISTS runs_player_at ON runs (player, at DESC)',
];

let schemaReady: Promise<unknown> | null = null;
/** Creates the table once per isolate, so no migration step is needed in the deploy. */
function ensureSchema(db: D1Database) {
  schemaReady ??= db.batch(SCHEMA.map((sql) => db.prepare(sql))).catch((e) => {
    schemaReady = null;
    throw e;
  });
  return schemaReady;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

/** Whitelists and clamps one run so the table only ever holds game stats. */
function cleanRun(r: Record<string, unknown>) {
  const id = str(r.id, 40);
  const at = str(r.at, 30);
  if (!/^[a-z0-9-]{6,40}$/.test(id) || Number.isNaN(Date.parse(at))) return null;
  const arsenal = Array.isArray(r.arsenal)
    ? r.arsenal.slice(0, 8).map((a: Record<string, unknown>) => ({
        id: str(a?.id, 32),
        pct: num(a?.pct, 100),
        level: num(a?.level, 20),
        evolved: a?.evolved === true,
      }))
    : [];
  return {
    id,
    at: new Date(at).toISOString(),
    map: str(r.map, 24).replace(/[^a-z0-9_-]/g, '') || 'goiania',
    victory: r.victory === true,
    overtime: r.overtime === true,
    causePt: str(r.causePt, 80),
    causeEn: str(r.causeEn, 80),
    timeSec: num(r.timeSec, 24 * 3600),
    score: num(r.score, 1e9),
    pct: num(r.pct, 100),
    laws: num(r.laws, 100),
    problems: num(r.problems, 1e5),
    defeated: num(r.defeated, 1e7),
    gratitude: num(r.gratitude, 1e7),
    arsenal,
  };
}

async function handleRuns(req: Request, db: D1Database): Promise<Response> {
  const key = (req.headers.get('x-player-key') ?? '').toLowerCase();
  if (!KEY_RE.test(key)) return json({ error: 'bad key' }, 400);
  await ensureSchema(db);
  const player = await sha256(key);

  if (req.method === 'GET') {
    const { results } = await db
      .prepare('SELECT data FROM runs WHERE player = ? ORDER BY at DESC LIMIT 300')
      .bind(player)
      .all<{ data: string }>();
    return json({ runs: results.map((r) => JSON.parse(r.data)) });
  }

  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_BODY) return json({ error: 'too large' }, 413);
  const text = await req.text();
  if (text.length > MAX_BODY) return json({ error: 'too large' }, 413);

  let body: { runs?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: 'bad json' }, 400);
  }
  if (!Array.isArray(body.runs) || body.runs.length === 0) return json({ error: 'no runs' }, 400);

  const now = Date.now();
  const stats = await db
    .prepare('SELECT MAX(received_at) AS last, COUNT(*) AS n FROM runs WHERE player = ?')
    .bind(player)
    .first<{ last: number | null; n: number }>();
  if (stats?.last && now - stats.last < MIN_POST_GAP_MS) return json({ error: 'slow down' }, 429);
  if ((stats?.n ?? 0) >= MAX_ROWS_PER_PLAYER) return json({ error: 'full' }, 507);

  const runs = body.runs
    .slice(0, MAX_BATCH)
    .map((r) => (r && typeof r === 'object' ? cleanRun(r as Record<string, unknown>) : null))
    .filter((r): r is NonNullable<typeof r> => r !== null);
  if (runs.length === 0) return json({ error: 'no valid runs' }, 400);

  const ins = db.prepare(
    'INSERT OR IGNORE INTO runs (player, id, at, map, victory, score, data, received_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  );
  await db.batch(runs.map((r) => ins.bind(player, r.id, r.at, r.map, r.victory ? 1 : 0, r.score, JSON.stringify(r), now)));
  return json({ stored: runs.length });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api/runs') {
      if (!env.DB) return json({ error: 'history storage not configured' }, 503);
      try {
        return await handleRuns(req, env.DB);
      } catch {
        return json({ error: 'server error' }, 500);
      }
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
    return env.ASSETS.fetch(req);
  },
};
