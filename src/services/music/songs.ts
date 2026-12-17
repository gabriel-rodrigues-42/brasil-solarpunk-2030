import type { DrumKind, LeadKind } from './instruments';

/**
 * Hand-written procedural songs, one per map, each rooted in a Brazilian rhythm.
 * Grid: 16 sixteenth-note steps per bar. Progressions are 8 bars (one chord per bar).
 * Melodies are 2-bar phrases written in scale degrees (0 = tonic) and are snapped to
 * chord tones on strong beats by the composer, so they always sit on the harmony.
 */

export const MODES = {
  ionian: [0, 2, 4, 5, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
} as const;

/** [step, degree, lengthInSteps] */
export type MelodyNote = readonly [number, number, number];
/** [step, chordTone (0 root, 1 third, 2 fifth, 3 octave), lengthInSteps, velocity] */
export type BassNote = readonly [number, number, number, number];
/** [step, lengthInSteps, velocity] */
export type CompHit = readonly [number, number, number];
/** [drum, steps, velocity] */
export type DrumLine = readonly [DrumKind, readonly number[], number];

export interface SongDef {
  title: string;
  /** Loudness trim so every map sits at the same level (1 = unchanged). */
  level?: number;
  /** Tonic as MIDI note in the bass register (e.g. 50 = D3). */
  key: number;
  mode: readonly number[];
  /** Seconds per sixteenth step. */
  stepSec: number;
  /** 8 chords as scale degrees; `s` suffix = add the 7th. */
  prog: readonly (number | `${number}s`)[];
  bass: readonly BassNote[];
  comp: { kind: LeadKind; hits: readonly CompHit[]; octave: number; strumSec?: number };
  arp?: { kind: LeadKind; hits: readonly (readonly [number, number])[]; octave: number };
  lead: { kind: LeadKind; octave: number };
  melodyA: readonly MelodyNote[];
  melodyB: readonly MelodyNote[];
  drums: { base: readonly DrumLine[]; p2: readonly DrumLine[]; p3: readonly DrumLine[] };
}

const EVEN = [0, 2, 4, 6, 8, 10, 12, 14];
const ODD = [1, 3, 5, 7, 9, 11, 13, 15];
const ALL = [...Array(16).keys()];

export const SONGS: Record<string, SongDef> = {
  /** Map 1 — Goiânia / Cerrado: forró baião, sanfona lead, zabumba + triângulo. */
  baiao: {
    title: 'Baião do Ipê',
    key: 50,
    mode: MODES.mixolydian,
    stepSec: 0.139,
    prog: [0, 0, 6, 3, 0, 3, 6, 0],
    bass: [
      [0, 0, 3, 1],
      [3, 2, 3, 0.8],
      [6, 3, 2, 0.7],
      [8, 0, 3, 0.95],
      [11, 2, 3, 0.8],
      [14, 1, 2, 0.7],
    ],
    comp: {
      kind: 'sanfona',
      octave: 12,
      hits: [
        [2, 2, 0.7],
        [6, 2, 0.55],
        [10, 2, 0.7],
        [14, 2, 0.55],
      ],
    },
    lead: { kind: 'sanfona', octave: 24 },
    melodyA: [
      [0, 4, 2],
      [2, 4, 1],
      [3, 5, 1],
      [4, 4, 2],
      [6, 2, 2],
      [8, 0, 3],
      [11, 1, 1],
      [12, 2, 2],
      [14, 4, 2],
      [16, 6, 2],
      [18, 5, 1],
      [19, 4, 1],
      [20, 5, 2],
      [22, 4, 2],
      [24, 2, 4],
      [28, 1, 2],
      [30, 0, 2],
    ],
    melodyB: [
      [0, 7, 3],
      [3, 6, 1],
      [4, 7, 2],
      [6, 9, 2],
      [8, 7, 4],
      [12, 6, 2],
      [14, 4, 2],
      [16, 5, 3],
      [19, 4, 1],
      [20, 3, 2],
      [22, 2, 2],
      [24, 1, 4],
      [28, 0, 4],
    ],
    drums: {
      base: [
        ['zabumba', [0, 8], 1],
        ['zabumbaOpen', [3, 11], 0.65],
        ['bacalhau', [4, 12], 0.8],
        ['bacalhau', [2, 6, 10, 14], 0.3],
        ['triClosed', [0, 4, 8, 12], 0.55],
        ['triClosed', ODD, 0.35],
        ['triOpen', [2, 6, 10, 14], 0.45],
      ],
      p2: [['shaker', ALL, 0.35]],
      p3: [
        ['surdo', [0, 8], 0.7],
        ['caixa', [4, 12], 0.5],
      ],
    },
  },

  /** Map 2 — river capital: carimbó, flute lead, curimbó drums + maracas. */
  carimbo: {
    title: 'Carimbó da Maré',
    key: 55,
    mode: MODES.ionian,
    stepSec: 0.126,
    prog: [0, 0, '4s', '4s', 0, 3, '4s', 0],
    bass: [
      [0, 0, 2, 1],
      [4, 2, 2, 0.8],
      [7, 0, 1, 0.6],
      [8, 3, 2, 0.9],
      [12, 2, 2, 0.8],
      [15, 1, 1, 0.6],
    ],
    comp: {
      kind: 'viola',
      octave: 12,
      strumSec: 0.01,
      hits: [
        [2, 1, 0.7],
        [6, 1, 0.6],
        [10, 1, 0.7],
        [14, 1, 0.6],
      ],
    },
    lead: { kind: 'flute', octave: 24 },
    melodyA: [
      [0, 4, 2],
      [2, 4, 1],
      [3, 4, 1],
      [4, 5, 2],
      [6, 4, 2],
      [8, 2, 2],
      [10, 0, 2],
      [12, 1, 2],
      [14, 2, 2],
      [16, 1, 2],
      [18, 1, 1],
      [19, 1, 1],
      [20, 2, 2],
      [22, 1, 2],
      [24, 4, 6],
      [30, 3, 2],
    ],
    melodyB: [
      [0, 7, 2],
      [2, 6, 2],
      [4, 5, 2],
      [6, 4, 2],
      [8, 5, 3],
      [11, 4, 1],
      [12, 2, 4],
      [16, 3, 2],
      [18, 4, 2],
      [20, 5, 2],
      [22, 6, 2],
      [24, 7, 6],
    ],
    drums: {
      base: [
        ['zabumba', [0, 8], 0.95],
        ['zabumbaOpen', [7, 11], 0.6],
        ['shaker', EVEN, 0.5],
        ['shaker', ODD, 0.25],
      ],
      p2: [['rim', [4, 12], 0.6]],
      p3: [['kick', [0, 4, 8, 12], 0.7]],
    },
  },

  /** Map 3 — Amazon: toada de boi-bumbá, brass lead, marcação drums + palminhas. */
  boi: {
    title: 'Toada da Floresta',
    key: 50,
    mode: MODES.aeolian,
    stepSec: 0.148,
    prog: [0, 6, 5, 6, 0, 6, 5, 4],
    bass: [
      [0, 0, 4, 1],
      [4, 2, 2, 0.8],
      [8, 0, 4, 0.95],
      [12, 3, 4, 0.8],
    ],
    comp: { kind: 'harp', octave: 12, hits: [] },
    arp: {
      kind: 'harp',
      octave: 12,
      hits: [
        [0, 0],
        [2, 1],
        [4, 2],
        [6, 3],
        [8, 2],
        [10, 1],
        [12, 2],
        [14, 3],
      ],
    },
    lead: { kind: 'brass', octave: 12 },
    melodyA: [
      [0, 4, 4],
      [4, 3, 2],
      [6, 2, 2],
      [8, 3, 4],
      [12, 4, 4],
      [16, 2, 6],
      [22, 1, 2],
      [24, 0, 8],
    ],
    melodyB: [
      [0, 7, 4],
      [4, 6, 2],
      [6, 5, 2],
      [8, 6, 4],
      [12, 4, 4],
      [16, 5, 4],
      [20, 4, 2],
      [22, 3, 2],
      [24, 4, 8],
    ],
    drums: {
      base: [
        ['surdo', [0], 1],
        ['surdo', [4, 8, 12], 0.75],
        ['clap', [2, 6, 10, 14], 0.45],
      ],
      p2: [['shaker', ODD, 0.4]],
      p3: [
        ['caixa', [4, 12], 0.55],
        ['tamborim', [3, 7, 11, 15], 0.5],
      ],
    },
  },

  /** Map 4 — Brasília: marching-band marcha, piccolo lead over oompah brass. */
  marcha: {
    title: 'Marcha da Esplanada',
    key: 46,
    mode: MODES.ionian,
    stepSec: 0.132,
    prog: [0, 3, 4, 0, 5, 1, '4s', 0],
    bass: [
      [0, 0, 2, 1],
      [4, 2, 2, 0.85],
      [8, 0, 2, 0.95],
      [12, 2, 2, 0.85],
      [14, 1, 2, 0.55],
    ],
    comp: {
      kind: 'brass',
      octave: 12,
      strumSec: 0,
      hits: [
        [2, 1, 0.6],
        [6, 1, 0.55],
        [10, 1, 0.6],
        [14, 1, 0.55],
      ],
    },
    lead: { kind: 'flute', octave: 36 },
    melodyA: [
      [0, 0, 2],
      [2, 2, 2],
      [4, 4, 4],
      [8, 7, 2],
      [10, 4, 2],
      [12, 2, 4],
      [16, 3, 2],
      [18, 5, 2],
      [20, 4, 4],
      [24, 2, 2],
      [26, 1, 2],
      [28, 0, 4],
    ],
    melodyB: [
      [0, 5, 3],
      [3, 4, 1],
      [4, 5, 2],
      [6, 7, 2],
      [8, 8, 4],
      [12, 7, 4],
      [16, 6, 3],
      [19, 5, 1],
      [20, 4, 2],
      [22, 1, 2],
      [24, 4, 8],
    ],
    drums: {
      base: [
        ['kick', [0, 8], 1],
        ['kick', [4, 12], 0.55],
        ['caixa', [4, 12], 0.55],
      ],
      p2: [['caixa', [2, 6, 10, 14, 15], 0.22]],
      p3: [
        ['clap', [4, 12], 0.5],
        ['triOpen', [0], 0.6],
      ],
    },
  },

  /** Map 5 — Caatinga: xote, sanfona lead, zabumba + triângulo, lazy swing. */
  xote: {
    title: 'Xote do Sertão Verde',
    key: 45,
    mode: MODES.ionian,
    stepSec: 0.152,
    prog: [0, 3, 4, 3, 0, 3, '4s', 0],
    bass: [
      [0, 0, 3, 1],
      [3, 0, 1, 0.55],
      [4, 2, 3, 0.85],
      [8, 0, 3, 0.95],
      [11, 0, 1, 0.55],
      [12, 2, 3, 0.85],
    ],
    comp: {
      kind: 'sanfona',
      octave: 12,
      hits: [
        [4, 2, 0.7],
        [6, 1, 0.4],
        [12, 2, 0.7],
        [14, 1, 0.4],
      ],
    },
    lead: { kind: 'sanfona', octave: 24 },
    melodyA: [
      [0, 2, 2],
      [2, 4, 2],
      [4, 7, 3],
      [7, 6, 1],
      [8, 4, 4],
      [12, 2, 2],
      [14, 3, 2],
      [16, 4, 3],
      [19, 3, 1],
      [20, 2, 2],
      [22, 1, 2],
      [24, 0, 6],
    ],
    melodyB: [
      [0, 4, 2],
      [2, 5, 2],
      [4, 7, 2],
      [6, 9, 2],
      [8, 8, 4],
      [12, 7, 2],
      [14, 5, 2],
      [16, 6, 3],
      [19, 5, 1],
      [20, 4, 4],
      [24, 6, 2],
      [26, 5, 2],
      [28, 4, 4],
    ],
    drums: {
      base: [
        ['zabumba', [0, 6, 8], 0.95],
        ['bacalhau', [4, 12], 0.8],
        ['triClosed', EVEN, 0.45],
        ['triOpen', [2, 10], 0.4],
      ],
      p2: [['shaker', ODD, 0.3]],
      p3: [['surdo', [0, 8], 0.65]],
    },
  },

  /** Map 6 — Pantanal: guarânia, flute over harp arpeggios in a 3-3-2 sway. */
  guarania: {
    title: 'Guarânia das Águas',
    level: 0.8,
    key: 52,
    mode: MODES.aeolian,
    stepSec: 0.164,
    prog: [0, 3, 6, 2, 5, 3, 4, 0],
    bass: [
      [0, 0, 6, 1],
      [6, 2, 2, 0.7],
      [8, 0, 6, 0.9],
      [14, 2, 2, 0.7],
    ],
    comp: { kind: 'harp', octave: 12, hits: [] },
    arp: {
      kind: 'harp',
      octave: 12,
      hits: [
        [0, 0],
        [3, 1],
        [6, 2],
        [8, 3],
        [11, 2],
        [14, 1],
      ],
    },
    lead: { kind: 'flute', octave: 24 },
    melodyA: [
      [0, 4, 6],
      [6, 3, 2],
      [8, 2, 4],
      [12, 0, 4],
      [16, 3, 6],
      [22, 2, 2],
      [24, 1, 8],
    ],
    melodyB: [
      [0, 7, 6],
      [6, 6, 2],
      [8, 5, 4],
      [12, 4, 4],
      [16, 2, 6],
      [22, 3, 2],
      [24, 4, 8],
    ],
    drums: {
      base: [
        ['rim', [6, 14], 0.45],
        ['shaker', [0, 3, 8, 11], 0.3],
      ],
      p2: [['zabumba', [0, 8], 0.6]],
      p3: [
        ['kick', [0, 8], 0.65],
        ['caixa', [4, 12], 0.35],
      ],
    },
  },

  /** Map 7 — Mata Atlântica: samba-funk, horn lead, Rhodes comping, agogô. */
  samba_funk: {
    title: 'Samba-Funk do Porto Verde',
    level: 1.35,
    key: 52,
    mode: MODES.dorian,
    stepSec: 0.122,
    prog: ['0s', '3s', '0s', '3s', '0s', '3s', 6, '4s'],
    bass: [
      [0, 0, 2, 1],
      [3, 3, 1, 0.7],
      [6, 0, 1, 0.8],
      [7, 2, 1, 0.7],
      [10, 0, 2, 0.9],
      [13, 3, 1, 0.7],
      [14, 1, 2, 0.8],
    ],
    comp: {
      kind: 'epiano',
      octave: 12,
      strumSec: 0.006,
      hits: [
        [2, 2, 0.7],
        [7, 1, 0.5],
        [10, 2, 0.7],
        [15, 1, 0.5],
      ],
    },
    lead: { kind: 'brass', octave: 24 },
    melodyA: [
      [0, 4, 1],
      [2, 3, 1],
      [3, 4, 2],
      [6, 6, 1],
      [7, 7, 3],
      [12, 6, 1],
      [14, 4, 2],
      [16, 3, 1],
      [18, 2, 1],
      [19, 3, 2],
      [22, 4, 2],
      [24, 0, 4],
      [30, 2, 2],
    ],
    melodyB: [
      [0, 7, 2],
      [2, 7, 1],
      [3, 9, 2],
      [6, 7, 2],
      [8, 10, 4],
      [14, 9, 2],
      [16, 7, 2],
      [18, 6, 2],
      [20, 4, 2],
      [22, 6, 2],
      [24, 4, 8],
    ],
    drums: {
      base: [
        ['kick', [0, 6, 10], 0.9],
        ['clap', [4, 12], 0.6],
        ['shaker', EVEN, 0.55],
        ['shaker', ODD, 0.3],
      ],
      p2: [
        ['agogoHi', [2, 10], 0.7],
        ['agogoLo', [6, 14], 0.7],
        ['tamborim', [3, 6, 9, 12, 14], 0.45],
      ],
      p3: [['surdo', [0, 8], 0.75]],
    },
  },

  /** Map 8 — Serra Geral summit: milonga épica, brass anthem over strummed viola, 3-3-2 bombo. */
  milonga_epica: {
    title: 'Milonga da Cúpula',
    key: 45,
    mode: MODES.aeolian,
    stepSec: 0.136,
    prog: [0, 5, 2, 6, 0, 3, 5, 4],
    bass: [
      [0, 0, 3, 1],
      [3, 2, 3, 0.85],
      [6, 3, 2, 0.8],
      [8, 0, 3, 0.95],
      [11, 2, 3, 0.85],
      [14, 1, 2, 0.8],
    ],
    comp: {
      kind: 'viola',
      octave: 12,
      strumSec: 0.014,
      hits: [
        [0, 2, 0.7],
        [3, 2, 0.55],
        [6, 2, 0.55],
        [8, 2, 0.7],
        [11, 2, 0.55],
        [14, 2, 0.55],
      ],
    },
    lead: { kind: 'brass', octave: 24 },
    melodyA: [
      [0, 0, 3],
      [3, 2, 3],
      [6, 4, 2],
      [8, 7, 6],
      [14, 6, 2],
      [16, 5, 4],
      [20, 4, 4],
      [24, 2, 8],
    ],
    melodyB: [
      [0, 4, 3],
      [3, 5, 3],
      [6, 7, 2],
      [8, 9, 8],
      [16, 8, 3],
      [19, 7, 3],
      [22, 6, 2],
      [24, 7, 8],
    ],
    drums: {
      base: [
        ['kick', [0, 8], 1],
        ['kick', [3, 6, 11, 14], 0.6],
      ],
      p2: [['caixa', [4, 12], 0.5]],
      p3: [
        ['surdo', [0, 8], 0.7],
        ['triOpen', [0], 0.5],
      ],
    },
  },
};
