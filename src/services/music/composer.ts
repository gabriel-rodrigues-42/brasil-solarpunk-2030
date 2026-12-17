import { bass, drum, lead, pad, stab, type VoiceSink } from './instruments';
import type { MelodyNote, SongDef } from './songs';

export interface MusicState {
  /** Run phase 1–3 (each boss kill adds a layer). */
  phase: number;
  /** Solarpunk progress 0–1. */
  solar: number;
  boss: boolean;
}

/**
 * Arranges a SongDef in real time, one sixteenth step at a time.
 *
 * Form: the 8-bar progression loops; melody phrases run A A B A (2 bars each).
 * Every other pass the melody rests for the first half and the arpeggio/comp carries
 * the tune, so the loop breathes instead of repeating identically.
 *
 * Layers by state:
 *  - always: bass, base drums, a soft pad (fades as the city recovers)
 *  - solar ≥ 20% or phase ≥ 2: comping
 *  - phase ≥ 2 or solar ≥ 50%: extra percussion; phase 3: full kit
 *  - solar ≥ 70% / phase 3: harmony line a third above the melody in the B section
 *  - boss: bass doubled in octaves, melody plays only the driving B phrase
 */
export class MusicComposer {
  private bar = -1;
  private pass = 0;
  private levelSink: VoiceSink;
  private trim: GainNode;
  private song: SongDef;

  // Plain constructor params (no TS parameter properties) so Node's strip-types can load this file.
  constructor(sink: VoiceSink, song: SongDef) {
    this.song = song;
    // Per-song loudness trim sits between the instruments and the shared output.
    this.trim = sink.ctx.createGain();
    this.trim.gain.value = song.level ?? 1;
    this.trim.connect(sink.out);
    this.levelSink = { ...sink, out: this.trim };
  }

  setSong(song: SongDef) {
    this.song = song;
    this.trim.gain.value = song.level ?? 1;
    this.reset();
  }

  reset() {
    this.bar = -1;
    this.pass = 0;
  }

  get stepSec() {
    return this.song.stepSec;
  }

  /** Scale index → MIDI note (index may be negative or beyond one octave). */
  private deg(idx: number, base: number): number {
    const m = this.song.mode;
    const oct = Math.floor(idx / 7);
    const d = ((idx % 7) + 7) % 7;
    return base + oct * 12 + m[d];
  }

  private chordAt(bar: number) {
    const raw = this.song.prog[((bar % this.song.prog.length) + this.song.prog.length) % this.song.prog.length];
    const s = String(raw);
    const seventh = s.endsWith('s');
    const root = parseInt(s, 10);
    const tones = [root, root + 2, root + 4];
    if (seventh) tones.push(root + 6);
    return { root, tones, seventh };
  }

  /** Snap a melody degree to the nearest chord tone (used on strong beats). */
  private snap(degIdx: number, tones: number[]): number {
    const pc = ((degIdx % 7) + 7) % 7;
    if (tones.some((t) => ((t % 7) + 7) % 7 === pc)) return degIdx;
    for (const d of [-1, 1, -2, 2]) {
      const p = (((degIdx + d) % 7) + 7) % 7;
      if (tones.some((t) => ((t % 7) + 7) % 7 === p)) return degIdx + d;
    }
    return degIdx;
  }

  step(step: number, when: number, st: MusicState) {
    const s = this.levelSink;
    const song = this.song;
    if (step === 0) {
      this.bar++;
      if (this.bar > 0 && this.bar % song.prog.length === 0) this.pass++;
    }
    if (this.bar < 0) this.bar = 0;
    const barInProg = this.bar % song.prog.length;
    const chord = this.chordAt(this.bar);
    const sec = song.stepSec;
    const key = song.key;
    const solar = Math.max(0, Math.min(1, st.solar));
    const lively = st.phase >= 2 || solar >= 0.5;

    // ── Pad: whole bar, quieter as the comp takes over
    if (step === 0) {
      const padVel = st.boss ? 0.8 : 1 - solar * 0.6;
      if (padVel > 0.15) {
        const notes = chord.tones.slice(0, 3).map((t) => this.deg(t, key + 12));
        pad(s, notes, when, sec * 16, padVel, 900 + solar * 1400);
      }
    }

    // ── Bass
    for (const [bs, toneIdx, len, vel] of song.bass) {
      if (bs !== step) continue;
      const t = toneIdx === 3 ? chord.root + 7 : chord.tones[Math.min(toneIdx, 2)];
      const midi = this.deg(t, key - 12);
      bass(s, midi, when, len * sec * 0.92, vel);
      if (st.boss && (step === 0 || step === 8)) bass(s, midi + 12, when, len * sec * 0.8, vel * 0.5);
    }

    // ── Drums
    const lines = [
      ...song.drums.base,
      ...(lively ? song.drums.p2 : []),
      ...(st.phase >= 3 || st.boss ? song.drums.p3 : []),
    ];
    for (const [kind, steps, vel] of lines) {
      if (steps.includes(step)) drum(s, kind, when, vel * (st.boss ? 1.1 : 1));
    }

    // ── Comp (chord stabs)
    if (solar >= 0.2 || st.phase >= 2 || st.boss) {
      for (const [cs, len, vel] of song.comp.hits) {
        if (cs !== step) continue;
        const notes = chord.tones.map((t) => this.deg(t, key + song.comp.octave));
        stab(s, song.comp.kind, notes, when, len * sec * 0.85, vel, song.comp.strumSec ?? 0.012);
      }
    }

    // ── Arpeggio (harp-style songs, or when the melody is resting)
    const melodyResting = !st.boss && this.pass % 2 === 1 && barInProg < 4;
    if (song.arp && (melodyResting || solar >= 0.35 || song.comp.hits.length === 0)) {
      for (const [as, toneIdx] of song.arp.hits) {
        if (as !== step) continue;
        const t = toneIdx === 3 ? chord.root + 7 : chord.tones[Math.min(toneIdx, chord.tones.length - 1)];
        lead(s, song.arp.kind, this.deg(t, key + song.arp.octave), when, sec * 2, 0.55 + solar * 0.25);
      }
    }

    // ── Melody
    if (melodyResting) return;
    const phraseIdx = Math.floor(barInProg / 2); // 0..3 → A A B A
    const useB = st.boss || phraseIdx === 2;
    const phrase: readonly MelodyNote[] = useB ? song.melodyB : song.melodyA;
    const local = (barInProg % 2) * 16 + step;
    const sparse = solar < 0.15 && !st.boss && st.phase < 2;
    for (const [ms, d, len] of phrase) {
      if (ms !== local) continue;
      if (sparse && ms % 4 !== 0) continue; // polluted city: only the skeleton of the tune
      const strong = ms % 4 === 0;
      const di = strong ? this.snap(d, chord.tones) : d;
      const midi = this.deg(di, key + song.lead.octave);
      const vel = 0.75 + (strong ? 0.15 : 0) + solar * 0.15;
      lead(s, song.lead.kind, midi, when, len * sec * 0.9, vel);
      if (useB && (solar >= 0.7 || st.phase >= 3)) {
        lead(
          s,
          song.lead.kind,
          this.deg(this.snap(di + 2, chord.tones), key + song.lead.octave),
          when,
          len * sec * 0.9,
          vel * 0.5,
        );
      }
    }
  }
}
