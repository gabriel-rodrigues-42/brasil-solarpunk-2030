/**
 * Pure request-validation helpers for the Worker API (no D1, no globals), split out of index.ts so
 * they can be unit-tested. Behaviour must stay identical to the inline versions they replaced.
 */

/** Browser-generated player key: 128-bit lowercase hex. */
export const KEY_RE = /^[a-f0-9]{32}$/;
export const VALID_RARITIES = new Set(['common', 'rare', 'epic', 'solar']);
export const VALID_COSMETICS = new Set(['default', 'ipe_cape', 'cerrado_visor', 'solar_aura', 'mandato_dourado']);

/** Finite number → rounded and clamped to [0, max]; anything else → 0. */
export const num = (v: unknown, max: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0;
/** String truncated to `max` chars; anything else → ''. */
export const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

export function isFiniteIntInRange(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && Math.round(v) >= min && Math.round(v) <= max;
}

/** Whitelists and clamps one run so the table only ever holds game stats. */
export function cleanRun(r: Record<string, unknown>) {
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

/**
 * Highest Daily Challenge score a run with these (already range-checked, rounded) stats can plausibly
 * post: a proportional cross-field anti-cheat check so a 10 s run cannot post a 5-min god-run score.
 */
export function maxPlausibleDailyScore(timeSec: number, problems: number, laws: number, defeated: number): number {
  return Math.max(6_000, Math.round(timeSec * 850 + problems * 1800 + laws * 2000 + defeated * 60 + 25_000));
}
