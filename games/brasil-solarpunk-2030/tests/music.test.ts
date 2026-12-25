import { describe, expect, test } from 'vitest';
import type { MusicStyle } from '../src/services/audio';
import { MusicComposer, type MusicState } from '../src/services/music/composer';
import type { VoiceSink } from '../src/services/music/instruments';
import { MODES, SONGS } from '../src/services/music/songs';
import { createFakeAudioContext } from './helpers/fakeAudio';

const STYLES = [
  'baiao',
  'carimbo',
  'boi',
  'marcha',
  'xote',
  'guarania',
  'samba_funk',
  'milonga_epica',
] as const satisfies readonly MusicStyle[];
// Compile-time: STYLES must list every MusicStyle (fails typecheck if a style is added without a song test).
type MissingStyle = Exclude<MusicStyle, (typeof STYLES)[number]>;
const _exhaustive: [MissingStyle] extends [never] ? true : false = true;
void _exhaustive;

const VALID_MODES = Object.values(MODES).map((m) => JSON.stringify(m));
const inRange = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min && v <= max;

describe('songs', () => {
  test('every MusicStyle has exactly one song', () => {
    expect(Object.keys(SONGS).sort()).toEqual([...STYLES].sort());
  });

  describe.each(STYLES)('%s', (style) => {
    const song = SONGS[style];

    test('header: key, mode, tempo, level', () => {
      expect(song.title.length).toBeGreaterThan(0);
      expect(inRange(song.key, 36, 72)).toBe(true);
      expect(VALID_MODES).toContain(JSON.stringify(song.mode));
      // 0.08 s/step ≈ 188 BPM, 0.25 s/step = 60 BPM.
      expect(inRange(song.stepSec, 0.08, 0.25)).toBe(true);
      if (song.level !== undefined) expect(inRange(song.level, 0.3, 2)).toBe(true);
    });

    test('progression: 8 bars of scale degrees (optional "s" = 7th)', () => {
      expect(song.prog).toHaveLength(8);
      for (const chord of song.prog) expect(String(chord)).toMatch(/^[0-6]s?$/);
    });

    test('melody phrases: 2 bars (steps 0–31), positive lengths, no duplicate onsets', () => {
      for (const phrase of [song.melodyA, song.melodyB]) {
        expect(phrase.length).toBeGreaterThan(0);
        for (const [step, degree, len] of phrase) {
          expect(Number.isInteger(step) && inRange(step, 0, 31)).toBe(true);
          expect(Number.isInteger(degree) && inRange(degree, -14, 21)).toBe(true);
          expect(inRange(len, 0.5, 32)).toBe(true);
        }
        expect(new Set(phrase.map(([s]) => s)).size).toBe(phrase.length);
      }
    });

    test('bass: steps 0–15, chord tone 0–3, sane velocity', () => {
      expect(song.bass.length).toBeGreaterThan(0);
      for (const [step, tone, len, vel] of song.bass) {
        expect(Number.isInteger(step) && inRange(step, 0, 15)).toBe(true);
        expect([0, 1, 2, 3]).toContain(tone);
        expect(inRange(len, 0.5, 16)).toBe(true);
        expect(inRange(vel, 0.05, 1.5)).toBe(true);
      }
    });

    test('comp, arpeggio and drums stay on the 16-step grid', () => {
      for (const [step, len, vel] of song.comp.hits) {
        expect(Number.isInteger(step) && inRange(step, 0, 15)).toBe(true);
        expect(inRange(len, 0.5, 16)).toBe(true);
        expect(inRange(vel, 0.05, 1.5)).toBe(true);
      }
      for (const [step, tone] of song.arp?.hits ?? []) {
        expect(Number.isInteger(step) && inRange(step, 0, 15)).toBe(true);
        expect([0, 1, 2, 3]).toContain(tone);
      }
      for (const [, steps, vel] of [...song.drums.base, ...song.drums.p2, ...song.drums.p3]) {
        for (const s of steps) expect(Number.isInteger(s) && inRange(s, 0, 15)).toBe(true);
        expect(inRange(vel, 0.05, 1.5)).toBe(true);
      }
      // Something has to carry the harmony when the melody rests.
      expect(song.comp.hits.length > 0 || (song.arp?.hits.length ?? 0) > 0).toBe(true);
    });
  });
});

describe('MusicComposer', () => {
  const STATES: Record<string, MusicState> = {
    polluted: { phase: 1, solar: 0, boss: false },
    recovering: { phase: 2, solar: 0.4, boss: false },
    thriving: { phase: 3, solar: 1, boss: false },
    boss: { phase: 3, solar: 0.6, boss: true },
    outOfRange: { phase: 9, solar: 7, boss: false },
    negative: { phase: 0, solar: -1, boss: false },
  };

  function makeSink(budget = Infinity) {
    const audio = createFakeAudioContext();
    let reserved = 0;
    const sink: VoiceSink = {
      ctx: audio.ctx,
      out: audio.ctx.createGain(),
      send: audio.ctx.createGain(),
      noise: audio.ctx.createBuffer(1, 1024, audio.ctx.sampleRate),
      reserve: () => reserved++ < budget,
    };
    return { audio, sink };
  }

  /** Plays `bars` bars of the current song, like the real scheduler (step 0..15, monotonically rising time). */
  function play(composer: MusicComposer, st: MusicState, bars: number, t0 = 0.05) {
    let when = t0;
    for (let bar = 0; bar < bars; bar++) {
      for (let step = 0; step < 16; step++) {
        composer.step(step, when, st);
        when += composer.stepSec;
      }
    }
    return when;
  }

  test.each(STYLES.flatMap((style) => Object.keys(STATES).map((state) => [style, state] as const)))(
    '%s × %s: schedules notes for two full passes without throwing',
    (style, state) => {
      const { audio, sink } = makeSink();
      const composer = new MusicComposer(sink, SONGS[style]);
      expect(() => play(composer, STATES[state], 16)).not.toThrow();
      expect(audio.notes.length).toBeGreaterThan(16);
      const oscHz = audio.notes.flatMap((n) => (n.hz === undefined ? [] : [n.hz]));
      expect(oscHz.length).toBeGreaterThan(0);
      // Audible voices plus sub-audio LFOs (vibrato ≈ 5 Hz); NaN/0/ultrasonic means a broken pitch calculation.
      for (const hz of oscHz) expect(inRange(hz, 1, 12_000), `${hz} Hz`).toBe(true);
      // Notes are scheduled at or after the step they belong to.
      for (const n of audio.notes) expect(n.when).toBeGreaterThanOrEqual(0.05);
    },
  );

  test('a livelier city adds layers', () => {
    const count = (st: MusicState) => {
      const { audio, sink } = makeSink();
      play(new MusicComposer(sink, SONGS.baiao), st, 8);
      return audio.notes.length;
    };
    expect(count(STATES.thriving)).toBeGreaterThan(count(STATES.polluted));
  });

  test('respects the voice budget (reserve() === false skips the note)', () => {
    const { audio, sink } = makeSink(0);
    play(new MusicComposer(sink, SONGS.samba_funk), STATES.boss, 4);
    expect(audio.notes).toHaveLength(0);
  });

  test('setSong switches tempo and restarts the form', () => {
    const { audio, sink } = makeSink();
    const composer = new MusicComposer(sink, SONGS.baiao);
    play(composer, STATES.recovering, 3);
    composer.setSong(SONGS.guarania);
    expect(composer.stepSec).toBe(SONGS.guarania.stepSec);
    const before = audio.notes.length;
    expect(() => play(composer, STATES.recovering, 9)).not.toThrow();
    expect(audio.notes.length).toBeGreaterThan(before);
  });

  test('is deterministic: same song + state → same schedule', () => {
    const run = () => {
      const { audio, sink } = makeSink();
      play(new MusicComposer(sink, SONGS.marcha), STATES.recovering, 8);
      return audio.notes.map((n) => `${n.type}@${n.when.toFixed(4)}:${n.hz?.toFixed(2) ?? ''}`);
    };
    expect(run()).toEqual(run());
  });
});
