import { createSeededRng } from '../data/dailyCities';

/**
 * `?seed=<n>`: replayable runs for balance testing and refactor baselines.
 *
 * When present, Math.random (which Phaser.Math.Between/FloatBetween also use) is replaced by a
 * seeded Mulberry32 and re-seeded at the start of every run. Runs are still real-time, so frame
 * timing adds some drift, but spawns, drops and card offers start from the same sequence.
 * Without the parameter nothing changes.
 */
const raw = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('seed') : null;
const parsed = raw !== null && /^\d{1,10}$/.test(raw) ? Number(raw) : null;

export const RUN_SEED: number | null = parsed;

export function reseedRandom() {
  if (RUN_SEED === null) return;
  Math.random = createSeededRng(RUN_SEED);
}

reseedRandom();
