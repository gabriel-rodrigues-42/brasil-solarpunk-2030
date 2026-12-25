import { describe, expect, test } from 'vitest';
import {
  DAILY_DURATION_SEC,
  DAILY_MAP_IDS,
  DAILY_STARTER_IDS,
  DAILY_TWISTS_BY_ID,
  formatCountdown,
  formatDayLabel,
  getDailyChallengeForDay,
  getDailyDayKey,
  getPreviousDayKey,
  getSecondsUntilNextDaily,
  getTodayDailyChallenge,
} from '../src/data/dailyChallenge';
import { isValidMapId } from '../src/data/mapIds';

/** YYYY-MM-DD keys for `count` consecutive days starting at `start`. */
function dayKeys(start: string, count: number): string[] {
  const base = Date.parse(`${start}T12:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(base + i * 86_400_000).toISOString().slice(0, 10));
}

describe('day key (America/Sao_Paulo, UTC-3, no DST)', () => {
  test('rolls over at 03:00 UTC', () => {
    expect(getDailyDayKey(new Date('2026-12-17T02:59:59Z'))).toBe('2026-12-16');
    expect(getDailyDayKey(new Date('2026-12-17T03:00:00Z'))).toBe('2026-12-17');
  });

  test('year boundary', () => {
    expect(getDailyDayKey(new Date('2027-01-01T01:00:00Z'))).toBe('2026-12-31');
    expect(getDailyDayKey(new Date('2027-01-01T03:00:00Z'))).toBe('2027-01-01');
  });

  test('seconds until the next daily', () => {
    expect(getSecondsUntilNextDaily(new Date('2026-12-17T02:59:59Z'))).toBe(1);
    expect(getSecondsUntilNextDaily(new Date('2026-12-17T03:00:00Z'))).toBe(86_400);
    expect(getSecondsUntilNextDaily(new Date('2026-12-17T15:00:00Z'))).toBe(12 * 3600);
  });

  test('previous day key handles month/year/leap boundaries and bad input', () => {
    expect(getPreviousDayKey('2026-03-01')).toBe('2026-02-28');
    expect(getPreviousDayKey('2028-03-01')).toBe('2028-02-29');
    expect(getPreviousDayKey('2027-01-01')).toBe('2026-12-31');
    // Invalid keys fall back to "yesterday relative to today", which is still a valid key.
    expect(getPreviousDayKey('not-a-day')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('formatting helpers', () => {
    expect(formatCountdown(3661)).toBe('01:01:01');
    expect(formatCountdown(-5)).toBe('00:00:00');
    expect(formatDayLabel('2026-12-17', 'pt')).toBe('17/12/2026');
    expect(formatDayLabel('2026-12-17', 'en')).toBe('2026-12-17');
    expect(formatDayLabel('garbage', 'pt')).toBe('garbage');
  });
});

describe('getDailyChallengeForDay', () => {
  test('same day → same challenge (deterministic)', () => {
    expect(getDailyChallengeForDay('2026-12-17')).toEqual(getDailyChallengeForDay('2026-12-17'));
  });

  test('everyone in São Paulo on the same day gets the same challenge, regardless of UTC date', () => {
    const lateEvening = getTodayDailyChallenge(new Date('2026-12-18T02:30:00Z')); // 23:30 on the 17th in SP
    const morning = getTodayDailyChallenge(new Date('2026-12-17T10:00:00Z'));
    expect(lateEvening).toEqual(morning);
    expect(morning.dayKey).toBe('2026-12-17');
  });

  test('consecutive days rotate through every daily map', () => {
    const maps = dayKeys('2026-12-01', DAILY_MAP_IDS.length).map((d) => getDailyChallengeForDay(d).mapId);
    expect(new Set(maps).size).toBe(DAILY_MAP_IDS.length);
  });

  test('a full year of challenges is always valid', () => {
    for (const day of dayKeys('2026-01-01', 400)) {
      const c = getDailyChallengeForDay(day);
      expect(c.dayKey).toBe(day);
      expect(c.durationSec).toBe(DAILY_DURATION_SEC);
      expect(isValidMapId(c.mapId), `${day}: ${c.mapId}`).toBe(true);
      expect(DAILY_STARTER_IDS).toContain(c.startingWeapon);
      expect(c.twists.length).toBeGreaterThanOrEqual(1);
      expect(c.twists.length).toBeLessThanOrEqual(2);
      expect(new Set(c.twists).size).toBe(c.twists.length);
      for (const id of c.twists) {
        const tw = DAILY_TWISTS_BY_ID[id];
        expect(tw, `${day}: unknown twist ${id}`).toBeDefined();
        if (tw.onlyMaps) expect(tw.onlyMaps).toContain(c.mapId);
        if (tw.onlyStarters) expect(tw.onlyStarters).toContain(c.startingWeapon);
        for (const other of c.twists) {
          if (other !== id) expect(tw.incompatibleWith ?? []).not.toContain(other);
        }
      }
      expect(Number.isInteger(c.seed) && c.seed >= 0 && c.seed < 2 ** 32).toBe(true);
    }
  });
});
