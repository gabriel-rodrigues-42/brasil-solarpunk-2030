import { afterEach, describe, expect, test, vi } from 'vitest';
import { RUN_SEED, rand, randFloat, randInt, reseedRandom } from '../src/services/seed';

const take = (n: number) => Array.from({ length: n }, () => rand());

afterEach(() => reseedRandom(null));

describe('seeded randomness', () => {
  test('no ?seed= in Node → RUN_SEED is null', () => {
    expect(RUN_SEED).toBeNull();
  });

  test('same seed → identical sequence', () => {
    reseedRandom(1234);
    const a = take(50);
    reseedRandom(1234);
    expect(take(50)).toEqual(a);
  });

  test('different seeds → different sequences', () => {
    reseedRandom(1);
    const a = take(10);
    reseedRandom(2);
    expect(take(10)).not.toEqual(a);
  });

  test('values stay in range', () => {
    reseedRandom(99);
    for (let i = 0; i < 2000; i++) {
      const r = rand();
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(1);
      const n = randInt(3, 7);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
      const f = randFloat(-2, 2);
      expect(f).toBeGreaterThanOrEqual(-2);
      expect(f).toBeLessThan(2);
    }
  });

  test('randInt covers both bounds', () => {
    reseedRandom(7);
    const seen = new Set(Array.from({ length: 500 }, () => randInt(1, 4)));
    expect([...seen].sort()).toEqual([1, 2, 3, 4]);
  });

  test('seed 0 is a valid seed (not treated as "unseeded")', () => {
    const spy = vi.spyOn(Math, 'random');
    reseedRandom(0);
    const a = take(5);
    reseedRandom(0);
    expect(take(5)).toEqual(a);
    expect(spy).not.toHaveBeenCalled();
  });

  test('null seed falls back to Math.random', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.25);
    reseedRandom(null);
    expect(rand()).toBe(0.25);
    expect(randInt(0, 3)).toBe(1);
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
