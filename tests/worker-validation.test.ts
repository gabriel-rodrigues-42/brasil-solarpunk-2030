import { describe, expect, test } from 'vitest';
import { KEY_RE, cleanRun, isFiniteIntInRange, maxPlausibleDailyScore, num, str } from '../worker/validation';

describe('primitive coercion', () => {
  test('num clamps, rounds and rejects non-numbers', () => {
    expect(num(5.6, 10)).toBe(6);
    expect(num(50, 10)).toBe(10);
    expect(num(-3, 10)).toBe(0);
    expect(num(Number.NaN, 10)).toBe(0);
    expect(num(Infinity, 10)).toBe(0);
    expect(num('7', 10)).toBe(0);
    expect(num(null, 10)).toBe(0);
  });

  test('str truncates and rejects non-strings', () => {
    expect(str('abcdef', 3)).toBe('abc');
    expect(str(123, 3)).toBe('');
    expect(str(undefined, 3)).toBe('');
  });

  test('isFiniteIntInRange checks the rounded value', () => {
    expect(isFiniteIntInRange(4.6, 0, 5)).toBe(true);
    expect(isFiniteIntInRange(5.4, 0, 5)).toBe(true);
    expect(isFiniteIntInRange(5.6, 0, 5)).toBe(false);
    expect(isFiniteIntInRange(-0.6, 0, 5)).toBe(false);
    expect(isFiniteIntInRange(Number.NaN, 0, 5)).toBe(false);
    expect(isFiniteIntInRange('3', 0, 5)).toBe(false);
  });

  test('player key: exactly 32 lowercase hex chars', () => {
    expect(KEY_RE.test('0123456789abcdef0123456789abcdef')).toBe(true);
    expect(KEY_RE.test('0123456789ABCDEF0123456789ABCDEF')).toBe(false);
    expect(KEY_RE.test('0123456789abcdef0123456789abcde')).toBe(false);
    expect(KEY_RE.test('0123456789abcdef0123456789abcdef0')).toBe(false);
  });
});

describe('cleanRun', () => {
  const valid = {
    id: 'run-abc123',
    at: '2026-12-17T10:00:00.000Z',
    map: 'river',
    victory: true,
    overtime: false,
    causePt: 'Vitória',
    causeEn: 'Victory',
    timeSec: 600,
    score: 12345,
    pct: 100,
    laws: 12,
    problems: 30,
    defeated: 900,
    gratitude: 4000,
    arsenal: [{ id: 'solar_pulse', pct: 55.4, level: 8, evolved: true }],
  };

  test('keeps a well-formed run intact', () => {
    expect(cleanRun(valid)).toEqual({ ...valid, arsenal: [{ id: 'solar_pulse', pct: 55, level: 8, evolved: true }] });
  });

  test.each([
    ['short id', { id: 'abc' }],
    ['id with uppercase', { id: 'RUN-ABC123' }],
    ['id with spaces', { id: 'run abc 123' }],
    ['missing date', { at: undefined }],
    ['unparseable date', { at: 'yesterday-ish' }],
  ])('rejects %s', (_label, patch) => {
    expect(cleanRun({ ...valid, ...patch })).toBeNull();
  });

  test('drops unknown fields and coerces/clamps everything else', () => {
    const out = cleanRun({
      ...valid,
      playerName: 'Robert"); DROP TABLE runs;--',
      victory: 'yes',
      map: 'Goi<script>ania',
      score: 1e12,
      pct: 250,
      causePt: 'x'.repeat(500),
      arsenal: Array.from({ length: 20 }, () => ({ id: 'a'.repeat(100), pct: -5, level: 99, evolved: 'true' })),
    });
    expect(out).not.toBeNull();
    expect(out).not.toHaveProperty('playerName');
    expect(out!.victory).toBe(false);
    expect(out!.map).toBe('oiscriptania');
    expect(out!.score).toBe(1e9);
    expect(out!.pct).toBe(100);
    expect(out!.causePt).toHaveLength(80);
    expect(out!.arsenal).toHaveLength(8);
    expect(out!.arsenal[0]).toEqual({ id: 'a'.repeat(32), pct: 0, level: 20, evolved: false });
  });

  test('normalises the timestamp and defaults an empty map to goiania', () => {
    const out = cleanRun({ ...valid, at: '2026-12-17T07:00:00-03:00', map: '***' });
    expect(out!.at).toBe('2026-12-17T10:00:00.000Z');
    expect(out!.map).toBe('goiania');
  });

  test('non-array arsenal becomes empty', () => {
    expect(cleanRun({ ...valid, arsenal: 'lots' })!.arsenal).toEqual([]);
  });
});

describe('maxPlausibleDailyScore', () => {
  test('a near-instant run is capped by the 25k base (the 6k floor never binds)', () => {
    expect(maxPlausibleDailyScore(0, 0, 0, 0)).toBe(25_000);
    expect(maxPlausibleDailyScore(10, 0, 0, 0)).toBe(33_500);
  });

  test('grows with every stat', () => {
    const base = maxPlausibleDailyScore(100, 10, 5, 200);
    expect(maxPlausibleDailyScore(101, 10, 5, 200)).toBe(base + 850);
    expect(maxPlausibleDailyScore(100, 11, 5, 200)).toBe(base + 1800);
    expect(maxPlausibleDailyScore(100, 10, 6, 200)).toBe(base + 2000);
    expect(maxPlausibleDailyScore(100, 10, 5, 201)).toBe(base + 60);
  });

  test('formula holds at the upper bounds the endpoint accepts', () => {
    // 315 s, 80 problems, 32 laws, 4000 defeated: the upper bounds the endpoint accepts.
    expect(maxPlausibleDailyScore(315, 80, 32, 4000)).toBe(315 * 850 + 80 * 1800 + 32 * 2000 + 4000 * 60 + 25_000);
  });
});
