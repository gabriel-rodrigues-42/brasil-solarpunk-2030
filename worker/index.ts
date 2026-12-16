/**
 * Site Worker: serves the built game (static assets), run-history API, and Daily Challenge
 * leaderboard API backed by Cloudflare D1.
 *
 *   GET  /api/runs                  header x-player-key → that player's last 300 runs
 *   POST /api/runs                  header x-player-key, body {runs: RunLogEntry[]} (≤20) → stored
 *   GET  /api/daily?day=YYYY-MM-DD  optional header x-player-key → top 10 (+ caller rank & optional yesterday top 3)
 *   POST /api/daily                 header x-player-key (or body.playerKey) → submit first daily score (first wins)
 *
 * The player key is a random 128-bit hex string generated in the browser. Only its SHA-256 is
 * stored, so D1 never holds the sync code itself. Nicknames are derived deterministically from the
 * player key + numeric seed; NO free-text names or personal data are accepted.
 */

import {
  DAILY_DAY_RE,
  MAX_DAILY_SCORE,
  getDailyChallengeForDay,
  getDailyDayKey,
  getPreviousDayKey,
} from '../src/data/dailyChallenge';
import { generateDailyNickname, sanitizeNicknameSeed } from '../src/data/dailyNickname';
import { VALID_MAP_ID_SET } from '../src/data/mapIds';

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
const MAX_DAILY_BODY = 4 * 1024;
const MAX_WORLD_BODY = 2 * 1024;
const VALID_MAPS = VALID_MAP_ID_SET;
const VALID_RARITIES = new Set(['common', 'rare', 'epic', 'solar']);
const VALID_COSMETICS = new Set(['default', 'ipe_cape', 'cerrado_visor', 'solar_aura', 'mandato_dourado']);
const WORLD_PRESENCE_WINDOW_MS = 24 * 60 * 60 * 1000;
const WORLD_PLAYER_GAP_MS = 8_000;
const worldPlayerLastPost = new Map<string, number>();
const MAX_BATCH = 20;
const MIN_POST_GAP_MS = 10_000;
const MAX_ROWS_PER_PLAYER = 2000;

// In-memory per-isolate rate limiter for POST /api/daily (bounded map)
const DAILY_IP_WINDOW_MS = 60_000;
const DAILY_IP_MAX_POSTS = 25;
const DAILY_PLAYER_GAP_MS = 2_000;
const dailyIpHits = new Map<string, number[]>();
const dailyPlayerLastPost = new Map<string, number>();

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
  `CREATE TABLE IF NOT EXISTS daily_scores (
    day TEXT NOT NULL,
    player TEXT NOT NULL,
    nickname TEXT NOT NULL,
    score INTEGER NOT NULL,
    time_sec INTEGER NOT NULL,
    pct INTEGER NOT NULL,
    problems INTEGER NOT NULL,
    defeated INTEGER NOT NULL,
    laws INTEGER NOT NULL,
    completed INTEGER NOT NULL,
    map TEXT NOT NULL,
    received_at INTEGER NOT NULL,
    PRIMARY KEY (day, player)
  )`,
  'CREATE INDEX IF NOT EXISTS daily_scores_day_rank ON daily_scores (day, score DESC, received_at ASC)',
  `CREATE TABLE IF NOT EXISTS world_presence (
    map TEXT NOT NULL,
    player TEXT NOT NULL,
    nickname TEXT NOT NULL,
    tier INTEGER NOT NULL,
    gear_rarity TEXT NOT NULL,
    cosmetic TEXT NOT NULL,
    emote_id INTEGER NOT NULL,
    x INTEGER NOT NULL,
    y INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (map, player)
  )`,
  'CREATE INDEX IF NOT EXISTS world_presence_map_recent ON world_presence (map, updated_at DESC)',
  `CREATE TABLE IF NOT EXISTS world_stats (
    map TEXT PRIMARY KEY,
    expeditions_cleared INTEGER NOT NULL DEFAULT 0,
    nodes_gathered INTEGER NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL
  )`,
];

let schemaReady: Promise<unknown> | null = null;
/** Creates tables lazily once per isolate (matches migrations/0001_daily_leaderboard.sql). */
function ensureSchema(db: D1Database) {
  schemaReady ??= db.batch(SCHEMA.map((sql) => db.prepare(sql))).catch((e) => {
    schemaReady = null;
    throw e;
  });
  return schemaReady;
}

const API_CORS_HEADERS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, x-player-key',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...API_CORS_HEADERS,
    },
  });

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const num = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

function isFiniteIntInRange(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && Math.round(v) >= min && Math.round(v) <= max;
}

function checkDailyRateLimit(req: Request, playerHash: string, now: number): boolean {
  const ip =
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'local';

  // Cap map growth in long-lived isolates
  if (dailyIpHits.size > 2000) dailyIpHits.clear();
  if (dailyPlayerLastPost.size > 2000) dailyPlayerLastPost.clear();

  const lastPlayer = dailyPlayerLastPost.get(playerHash) ?? 0;
  if (now - lastPlayer < DAILY_PLAYER_GAP_MS) return false;

  const recent = (dailyIpHits.get(ip) ?? []).filter((t) => now - t < DAILY_IP_WINDOW_MS);
  if (recent.length >= DAILY_IP_MAX_POSTS) return false;
  recent.push(now);
  dailyIpHits.set(ip, recent);
  dailyPlayerLastPost.set(playerHash, now);
  return true;
}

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

interface DailyRow {
  player: string;
  nickname: string;
  score: number;
  time_sec: number;
  pct: number;
  completed: number;
  received_at: number;
}

async function computeRankAndTotal(
  db: D1Database,
  day: string,
  score: number,
  receivedAt: number,
): Promise<{ rank: number; total: number }> {
  const [rankRow, totalRow] = await Promise.all([
    db
      .prepare(
        'SELECT COUNT(*) + 1 AS rank FROM daily_scores WHERE day = ? AND (score > ? OR (score = ? AND received_at < ?))',
      )
      .bind(day, score, score, receivedAt)
      .first<{ rank: number }>(),
    db.prepare('SELECT COUNT(*) AS total FROM daily_scores WHERE day = ?').bind(day).first<{ total: number }>(),
  ]);
  return {
    rank: Number(rankRow?.rank ?? 1),
    total: Number(totalRow?.total ?? 1),
  };
}

async function fetchDayTop(db: D1Database, day: string, limit: number, callerHash: string | null) {
  const { results } = await db
    .prepare(
      'SELECT player, nickname, score, time_sec, pct, completed, received_at FROM daily_scores WHERE day = ? ORDER BY score DESC, received_at ASC LIMIT ?',
    )
    .bind(day, limit)
    .all<DailyRow>();
  return results.map((r, i) => ({
    rank: i + 1,
    nickname: r.nickname,
    score: r.score,
    pct: r.pct,
    timeSec: r.time_sec,
    completed: r.completed === 1,
    isSelf: callerHash !== null && r.player === callerHash,
  }));
}

async function handleDaily(req: Request, url: URL, db: D1Database): Promise<Response> {
  await ensureSchema(db);

  if (req.method === 'GET') {
    const today = getDailyDayKey();
    const dayParam = url.searchParams.get('day') ?? today;
    if (!DAILY_DAY_RE.test(dayParam)) return json({ error: 'invalid day' }, 400);

    const limitParam = Number(url.searchParams.get('limit') ?? 10);
    const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(20, Math.floor(limitParam))) : 10;

    const rawKey = (req.headers.get('x-player-key') ?? '').toLowerCase();
    const callerHash = KEY_RE.test(rawKey) ? await sha256(rawKey) : null;

    const [top, totalRow, selfRow] = await Promise.all([
      fetchDayTop(db, dayParam, limit, callerHash),
      db.prepare('SELECT COUNT(*) AS total FROM daily_scores WHERE day = ?').bind(dayParam).first<{ total: number }>(),
      callerHash
        ? db
            .prepare(
              'SELECT player, nickname, score, time_sec, pct, completed, received_at FROM daily_scores WHERE day = ? AND player = ?',
            )
            .bind(dayParam, callerHash)
            .first<DailyRow>()
        : Promise.resolve(null),
    ]);

    let self: {
      rank: number;
      nickname: string;
      score: number;
      pct: number;
      timeSec: number;
      completed: boolean;
    } | null = null;
    if (selfRow) {
      const { rank } = await computeRankAndTotal(db, dayParam, selfRow.score, selfRow.received_at);
      self = {
        rank,
        nickname: selfRow.nickname,
        score: selfRow.score,
        pct: selfRow.pct,
        timeSec: selfRow.time_sec,
        completed: selfRow.completed === 1,
      };
    }

    const payload: Record<string, unknown> = {
      day: dayParam,
      top,
      total: Number(totalRow?.total ?? 0),
      self,
    };

    if (url.searchParams.get('includeYesterday') === '1') {
      const yDay = getPreviousDayKey(dayParam);
      payload.yesterday = {
        day: yDay,
        top: await fetchDayTop(db, yDay, 3, callerHash),
      };
    }

    return json(payload);
  }

  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_DAILY_BODY) return json({ error: 'too large' }, 413);
  const text = await req.text();
  if (text.length > MAX_DAILY_BODY) return json({ error: 'too large' }, 413);

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return json({ error: 'bad json' }, 400);
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: 'bad json' }, 400);
  }

  const key = (req.headers.get('x-player-key') ?? str(body.playerKey, 40)).toLowerCase();
  if (!KEY_RE.test(key)) return json({ error: 'bad key' }, 400);

  const player = await sha256(key);
  const now = Date.now();
  if (!checkDailyRateLimit(req, player, now)) {
    return json({ error: 'rate limited' }, 429);
  }

  // Day validation: only today or yesterday in America/Sao_Paulo (UTC-3)
  const day = str(body.day, 16);
  const today = getDailyDayKey();
  const yesterday = getPreviousDayKey(today);
  if (!DAILY_DAY_RE.test(day) || (day !== today && day !== yesterday)) {
    return json({ error: 'invalid day' }, 400);
  }

  // Map must match the deterministic daily challenge for that day
  const expected = getDailyChallengeForDay(day);
  const map = str(body.map, 24);
  if (map !== expected.mapId) {
    return json({ error: 'invalid map' }, 400);
  }

  // Sanity-check score & run summary fields
  if (!isFiniteIntInRange(body.score, 0, MAX_DAILY_SCORE)) {
    return json({ error: 'score out of range' }, 400);
  }
  if (!isFiniteIntInRange(body.timeSec, 1, 315)) {
    return json({ error: 'invalid time' }, 400);
  }
  if (!isFiniteIntInRange(body.pct, 0, 100)) {
    return json({ error: 'invalid pct' }, 400);
  }
  if (!isFiniteIntInRange(body.problems, 0, 80)) {
    return json({ error: 'invalid problems' }, 400);
  }
  if (!isFiniteIntInRange(body.defeated, 0, 4000)) {
    return json({ error: 'invalid defeated' }, 400);
  }
  if (!isFiniteIntInRange(body.laws, 0, 32)) {
    return json({ error: 'invalid laws' }, 400);
  }
  if (typeof body.completed !== 'boolean') {
    return json({ error: 'invalid completed' }, 400);
  }

  const score = Math.round(body.score);
  const timeSec = Math.round(body.timeSec);
  const pct = Math.round(body.pct);
  const problems = Math.round(body.problems);
  const defeated = Math.round(body.defeated);
  const laws = Math.round(body.laws);
  const completed = body.completed;

  if (completed && timeSec < 290) {
    return json({ error: 'invalid completion time' }, 400);
  }

  // Proportional cross-field anti-cheat check so a 10 s run cannot post a 5-min god-run score.
  const maxPlausible = Math.max(
    6_000,
    Math.round(timeSec * 850 + problems * 1800 + laws * 2000 + defeated * 60 + 25_000),
  );
  if (score > maxPlausible) {
    return json({ error: 'implausible score' }, 400);
  }

  // Enforce one submission per player per day (first wins).
  const existing = await db
    .prepare(
      'SELECT player, nickname, score, time_sec, pct, completed, received_at FROM daily_scores WHERE day = ? AND player = ?',
    )
    .bind(day, player)
    .first<DailyRow>();
  if (existing) {
    const { rank, total } = await computeRankAndTotal(db, day, existing.score, existing.received_at);
    return json(
      {
        error: 'already submitted',
        duplicate: true,
        day,
        nickname: existing.nickname,
        score: existing.score,
        rank,
        total,
      },
      409,
    );
  }

  // Deterministic generated nickname (server-enforced; no free text ever accepted).
  const nicknameSeed = sanitizeNicknameSeed(body.nicknameSeed ?? 0);
  const nickname = generateDailyNickname(key, nicknameSeed);

  await db
    .prepare(
      `INSERT OR IGNORE INTO daily_scores
        (day, player, nickname, score, time_sec, pct, problems, defeated, laws, completed, map, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(day, player, nickname, score, timeSec, pct, problems, defeated, laws, completed ? 1 : 0, map, now)
    .run();

  const stored = await db
    .prepare(
      'SELECT player, nickname, score, time_sec, pct, completed, received_at FROM daily_scores WHERE day = ? AND player = ?',
    )
    .bind(day, player)
    .first<DailyRow>();
  if (!stored) return json({ error: 'insert failed' }, 500);

  const { rank, total } = await computeRankAndTotal(db, day, stored.score, stored.received_at);
  if (stored.received_at !== now) {
    return json(
      {
        error: 'already submitted',
        duplicate: true,
        day,
        nickname: stored.nickname,
        score: stored.score,
        rank,
        total,
      },
      409,
    );
  }

  return json({ ok: true, day, nickname: stored.nickname, score: stored.score, rank, total }, 201);
}

interface WorldPresenceRow {
  nickname: string;
  tier: number;
  gear_rarity: string;
  cosmetic: string;
  emote_id: number;
  x: number;
  y: number;
}

async function handleWorldState(req: Request, url: URL, db: D1Database): Promise<Response> {
  if (req.method !== 'GET') return json({ error: 'method' }, 405);
  await ensureSchema(db);
  const map = url.searchParams.get('map') ?? 'goiania';
  if (!VALID_MAPS.has(map)) return json({ error: 'invalid map' }, 400);

  const since = Date.now() - WORLD_PRESENCE_WINDOW_MS;
  const [statsRow, ghostsRes, activeRow] = await Promise.all([
    db
      .prepare('SELECT expeditions_cleared, nodes_gathered FROM world_stats WHERE map = ?')
      .bind(map)
      .first<{ expeditions_cleared: number; nodes_gathered: number }>(),
    db
      .prepare(
        'SELECT nickname, tier, gear_rarity, cosmetic, emote_id, x, y FROM world_presence WHERE map = ? AND updated_at >= ? ORDER BY updated_at DESC LIMIT 6',
      )
      .bind(map, since)
      .all<WorldPresenceRow>(),
    db
      .prepare('SELECT COUNT(*) AS n FROM world_presence WHERE map = ? AND updated_at >= ?')
      .bind(map, since)
      .first<{ n: number }>(),
  ]);

  const totalCleared = Number(statsRow?.expeditions_cleared ?? 0);
  const totalNodes = Number(statsRow?.nodes_gathered ?? 0);
  const activeBuilders = Math.max(1, Number(activeRow?.n ?? 0));
  const restorationPct = Math.min(100, Math.max(12, Math.round(18 + Math.log10(1 + totalCleared * 4 + totalNodes) * 26)));

  return json({
    mapId: map,
    totalCleared,
    totalNodes,
    restorationPct,
    activeBuilders,
    ghosts: ghostsRes.results.map((r) => ({
      nickname: r.nickname,
      tier: Math.max(1, Math.min(4, Math.round(r.tier))),
      gearRarity: VALID_RARITIES.has(r.gear_rarity) ? r.gear_rarity : 'common',
      cosmetic: VALID_COSMETICS.has(r.cosmetic) ? r.cosmetic : 'default',
      emoteId: Math.max(0, Math.min(12, Math.round(r.emote_id))),
      x: Math.max(90, Math.min(2190, Math.round(r.x))),
      y: Math.max(140, Math.min(5880, Math.round(r.y))),
    })),
  });
}

async function handleWorldPresence(req: Request, db: D1Database): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const key = (req.headers.get('x-player-key') ?? '').toLowerCase();
  if (!KEY_RE.test(key)) return json({ error: 'bad key' }, 400);

  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_WORLD_BODY) return json({ error: 'too large' }, 413);
  const text = await req.text();
  if (text.length > MAX_WORLD_BODY) return json({ error: 'too large' }, 413);

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return json({ error: 'bad json' }, 400);
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: 'bad json' }, 400);
  }

  const map = str(body.map, 24);
  if (!VALID_MAPS.has(map)) return json({ error: 'invalid map' }, 400);

  const player = await sha256(key);
  const now = Date.now();
  if (worldPlayerLastPost.size > 2000) worldPlayerLastPost.clear();
  const prev = worldPlayerLastPost.get(player) ?? 0;
  const cleared = body.cleared === true;
  if (!cleared && now - prev < WORLD_PLAYER_GAP_MS) return json({ error: 'rate limited' }, 429);
  worldPlayerLastPost.set(player, now);

  await ensureSchema(db);

  const nicknameSeed = sanitizeNicknameSeed(body.nicknameSeed ?? 0);
  const nickname = generateDailyNickname(key, nicknameSeed);
  const tier = isFiniteIntInRange(body.tier, 1, 4) ? Math.round(body.tier) : 1;
  const gearRarity = VALID_RARITIES.has(str(body.gearRarity, 16)) ? str(body.gearRarity, 16) : 'common';
  const cosmetic = VALID_COSMETICS.has(str(body.cosmetic, 24)) ? str(body.cosmetic, 24) : 'default';
  const emoteId = isFiniteIntInRange(body.emoteId, 0, 12) ? Math.round(body.emoteId) : 0;
  const x = isFiniteIntInRange(body.x, 80, 2200) ? Math.round(body.x) : 1140;
  const y = isFiniteIntInRange(body.y, 120, 5900) ? Math.round(body.y) : 5660;
  const nodesDelta = isFiniteIntInRange(body.nodesDelta, 0, 12) ? Math.round(body.nodesDelta) : 0;

  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO world_presence (map, player, nickname, tier, gear_rarity, cosmetic, emote_id, x, y, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(map, player) DO UPDATE SET
           nickname = excluded.nickname,
           tier = excluded.tier,
           gear_rarity = excluded.gear_rarity,
           cosmetic = excluded.cosmetic,
           emote_id = excluded.emote_id,
           x = excluded.x,
           y = excluded.y,
           updated_at = excluded.updated_at`,
      )
      .bind(map, player, nickname, tier, gearRarity, cosmetic, emoteId, x, y, now),
  ];

  if (cleared || nodesDelta > 0) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO world_stats (map, expeditions_cleared, nodes_gathered, updated_at)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(map) DO UPDATE SET
             expeditions_cleared = expeditions_cleared + excluded.expeditions_cleared,
             nodes_gathered = nodes_gathered + excluded.nodes_gathered,
             updated_at = excluded.updated_at`,
        )
        .bind(map, cleared ? 1 : 0, nodesDelta, now),
    );
  }

  await db.batch(stmts);
  return json({ ok: true, nickname });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: API_CORS_HEADERS });
    }
    if (url.pathname === '/api/runs') {
      if (!env.DB) return json({ error: 'history storage not configured' }, 503);
      try {
        return await handleRuns(req, env.DB);
      } catch {
        return json({ error: 'server error' }, 500);
      }
    }
    if (url.pathname === '/api/daily') {
      if (!env.DB) return json({ error: 'leaderboard storage not configured' }, 503);
      try {
        return await handleDaily(req, url, env.DB);
      } catch {
        return json({ error: 'server error' }, 500);
      }
    }
    if (url.pathname === '/api/world/state') {
      if (!env.DB) return json({ error: 'world storage not configured' }, 503);
      try {
        return await handleWorldState(req, url, env.DB);
      } catch {
        return json({ error: 'server error' }, 500);
      }
    }
    if (url.pathname === '/api/world/presence') {
      if (!env.DB) return json({ error: 'world storage not configured' }, 503);
      try {
        return await handleWorldPresence(req, env.DB);
      } catch {
        return json({ error: 'server error' }, 500);
      }
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);
    return env.ASSETS.fetch(req);
  },
};
