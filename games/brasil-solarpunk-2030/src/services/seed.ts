import { createSeededRng } from '../data/dailyCities';

/**
 * `?seed=<n>`: replayable runs for balance testing and refactor baselines.
 *
 * Gameplay code draws from `rand()` / `randInt()` / `randFloat()` instead of Math.random. Without the
 * parameter they are plain Math.random. With it, they use a Mulberry32 stream that is re-seeded at the
 * start of every run. Math.random itself is never replaced: Phaser builds texture ids from it.
 * Runs are still real-time, so frame timing adds some drift, but spawns, drops and card offers start
 * from the same sequence.
 */
const raw = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('seed') : null;

export const RUN_SEED: number | null = raw !== null && /^\d{1,10}$/.test(raw) ? Number(raw) : null;

let source: () => number = Math.random;

export function reseedRandom(overrideSeed?: number | null) {
  const seed = overrideSeed ?? RUN_SEED;
  source = seed === null ? Math.random : createSeededRng(seed);
}

/** Float in [0, 1). */
export const rand = () => source();
/** Integer in [min, max], same formula as Phaser.Math.Between. */
export const randInt = (min: number, max: number) => Math.floor(source() * (max - min + 1)) + min;
/** Float in [min, max), same formula as Phaser.Math.FloatBetween. */
export const randFloat = (min: number, max: number) => source() * (max - min) + min;
