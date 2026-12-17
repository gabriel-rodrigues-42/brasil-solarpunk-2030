/**
 * Small synthesized instrument kit for the procedural soundtrack.
 * Every voice cleans up after itself (stop + disconnect on `ended`), so long sessions on
 * iOS Safari don't accumulate dead AudioNodes. Works on AudioContext and OfflineAudioContext.
 */

export const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export interface VoiceSink {
  ctx: BaseAudioContext;
  /** Dry destination. */
  out: AudioNode;
  /** Reverb send (optional). */
  send: AudioNode | null;
  noise: AudioBuffer;
  /** Returns false when the voice budget is exhausted (the note is skipped). */
  reserve: (durationSec: number) => boolean;
}

function cleanup(src: AudioScheduledSourceNode, ...nodes: AudioNode[]) {
  src.onended = () => {
    try {
      src.disconnect();
      for (const n of nodes) n.disconnect();
    } catch {
      // already disconnected
    }
  };
}

function route(s: VoiceSink, node: AudioNode, sendAmt: number) {
  node.connect(s.out);
  if (s.send && sendAmt > 0) {
    const g = s.ctx.createGain();
    g.gain.value = sendAmt;
    node.connect(g);
    g.connect(s.send);
    return g;
  }
  return null;
}

/** ADSR-ish envelope on a gain param. */
function env(p: AudioParam, t: number, peak: number, a: number, hold: number, r: number) {
  p.setValueAtTime(0.0001, t);
  p.linearRampToValueAtTime(peak, t + a);
  if (hold > 0) p.setValueAtTime(peak, t + a + hold);
  p.exponentialRampToValueAtTime(0.0001, t + a + hold + r);
}

// ───────────────────────── Tonal voices ─────────────────────────

/** Round plucked bass: triangle + sine sub through a closing low-pass. */
export function bass(s: VoiceSink, midi: number, t: number, len: number, vel: number) {
  const dur = len + 0.12;
  if (!s.reserve(dur)) return;
  const c = s.ctx;
  const f = midiHz(midi);
  const o1 = c.createOscillator();
  o1.type = 'triangle';
  o1.frequency.value = f;
  const o2 = c.createOscillator();
  o2.type = 'sine';
  o2.frequency.value = f;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 2;
  lp.frequency.setValueAtTime(1400, t);
  lp.frequency.exponentialRampToValueAtTime(320, t + 0.18);
  const g = c.createGain();
  env(g.gain, t, 0.15 * vel, 0.006, Math.max(0, len - 0.08), 0.12);
  o1.connect(lp);
  o2.connect(lp);
  lp.connect(g);
  const sg = route(s, g, 0.04);
  o1.start(t);
  o2.start(t);
  o1.stop(t + dur);
  o2.stop(t + dur);
  cleanup(o1, lp, g, ...(sg ? [sg] : []));
  cleanup(o2);
}

/** Warm detuned-saw pad for a whole bar (or more). */
export function pad(s: VoiceSink, midis: number[], t: number, len: number, vel: number, cutoff: number) {
  const dur = len + 0.9;
  if (!s.reserve(dur)) return;
  const c = s.ctx;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  lp.Q.value = 0.7;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.07 * vel, t + 0.45);
  g.gain.setValueAtTime(0.07 * vel, t + len);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  lp.connect(g);
  const sg = route(s, g, 0.55);
  const oscs: OscillatorNode[] = [];
  for (const m of midis) {
    for (const det of [-7, 7]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = midiHz(m);
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur);
      oscs.push(o);
    }
  }
  cleanup(oscs[0], lp, g, ...(sg ? [sg] : []));
  for (const o of oscs.slice(1)) cleanup(o);
}

export type LeadKind = 'sanfona' | 'flute' | 'brass' | 'marimba' | 'harp' | 'epiano' | 'viola';

/** Melodic lead voices with distinct timbres per map. */
export function lead(s: VoiceSink, kind: LeadKind, midi: number, t: number, len: number, vel: number) {
  const c = s.ctx;
  const f = midiHz(midi);
  switch (kind) {
    case 'sanfona': {
      // Accordion: two detuned reeds + a soft square an octave down, gentle bellows swell.
      const dur = len + 0.1;
      if (!s.reserve(dur)) return;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      lp.Q.value = 0.8;
      const g = c.createGain();
      env(g.gain, t, 0.15 * vel, 0.025, Math.max(0, len - 0.06), 0.09);
      lp.connect(g);
      const sg = route(s, g, 0.22);
      const parts: [OscillatorType, number, number][] = [
        ['sawtooth', f, -6],
        ['sawtooth', f, 6],
        ['square', f / 2, 0],
      ];
      parts.forEach(([type, fr, det], i) => {
        const o = c.createOscillator();
        o.type = type;
        o.frequency.value = fr;
        o.detune.value = det;
        const pg = c.createGain();
        pg.gain.value = i === 2 ? 0.35 : 1;
        o.connect(pg);
        pg.connect(lp);
        o.start(t);
        o.stop(t + dur);
        // the first reed also tears down the shared filter/gain chain
        if (i === 0) cleanup(o, pg, lp, g, ...(sg ? [sg] : []));
        else cleanup(o, pg);
      });
      return;
    }
    case 'flute': {
      const dur = len + 0.14;
      if (!s.reserve(dur)) return;
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const o2 = c.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = f * 2;
      const o2g = c.createGain();
      o2g.gain.value = 0.12;
      const vib = c.createOscillator();
      vib.frequency.value = 5.4;
      const vibG = c.createGain();
      vibG.gain.setValueAtTime(0, t);
      vibG.gain.linearRampToValueAtTime(f * 0.006, t + Math.min(0.35, len));
      vib.connect(vibG);
      vibG.connect(o.frequency);
      const g = c.createGain();
      env(g.gain, t, 0.24 * vel, 0.04, Math.max(0, len - 0.08), 0.12);
      o.connect(g);
      o2.connect(o2g);
      o2g.connect(g);
      const sg = route(s, g, 0.38);
      // breath chiff
      const n = c.createBufferSource();
      n.buffer = s.noise;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f * 2;
      bp.Q.value = 1.5;
      const ng = c.createGain();
      env(ng.gain, t, 0.03 * vel, 0.01, 0, 0.07);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(s.out);
      for (const x of [o, o2, vib]) {
        x.start(t);
        x.stop(t + dur);
      }
      n.start(t, Math.random() * 0.5);
      n.stop(t + 0.1);
      cleanup(o, g, ...(sg ? [sg] : []));
      cleanup(o2, o2g);
      cleanup(vib, vibG);
      cleanup(n, bp, ng);
      return;
    }
    case 'brass': {
      const dur = len + 0.12;
      if (!s.reserve(dur)) return;
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const o2 = c.createOscillator();
      o2.type = 'sawtooth';
      o2.frequency.value = f;
      o2.detune.value = 9;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.2;
      lp.frequency.setValueAtTime(500, t);
      lp.frequency.linearRampToValueAtTime(2600 + vel * 800, t + 0.07);
      lp.frequency.linearRampToValueAtTime(1500, t + Math.max(0.08, len));
      const g = c.createGain();
      env(g.gain, t, 0.12 * vel, 0.03, Math.max(0, len - 0.06), 0.1);
      o.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      const sg = route(s, g, 0.3);
      o.start(t);
      o2.start(t);
      o.stop(t + dur);
      o2.stop(t + dur);
      cleanup(o, lp, g, ...(sg ? [sg] : []));
      cleanup(o2);
      return;
    }
    case 'marimba':
    case 'harp':
    case 'viola': {
      // Struck / plucked: fundamental + bright partial with fast decay.
      const decay = kind === 'harp' ? 1.1 : kind === 'viola' ? 0.55 : 0.45;
      const dur = decay + 0.05;
      if (!s.reserve(dur)) return;
      const o = c.createOscillator();
      o.type = kind === 'viola' ? 'triangle' : 'sine';
      o.frequency.value = f;
      const o2 = c.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = f * (kind === 'marimba' ? 4 : kind === 'harp' ? 2 : 3);
      const g2 = c.createGain();
      env(g2.gain, t, (kind === 'viola' ? 0.05 : 0.04) * vel, 0.002, 0, kind === 'marimba' ? 0.06 : 0.18);
      const g = c.createGain();
      env(g.gain, t, (kind === 'harp' ? 0.2 : 0.23) * vel, 0.003, 0, decay);
      o.connect(g);
      o2.connect(g2);
      g2.connect(g);
      const sg = route(s, g, kind === 'harp' ? 0.45 : 0.25);
      o.start(t);
      o2.start(t);
      o.stop(t + dur);
      o2.stop(t + dur);
      cleanup(o, g, ...(sg ? [sg] : []));
      cleanup(o2, g2);
      return;
    }
    case 'epiano': {
      // 2-op FM electric piano.
      const dur = Math.max(0.5, len) + 0.3;
      if (!s.reserve(dur)) return;
      const car = c.createOscillator();
      car.type = 'sine';
      car.frequency.value = f;
      const mod = c.createOscillator();
      mod.type = 'sine';
      mod.frequency.value = f;
      const mg = c.createGain();
      mg.gain.setValueAtTime(f * 1.6, t);
      mg.gain.exponentialRampToValueAtTime(f * 0.15, t + 0.4);
      mod.connect(mg);
      mg.connect(car.frequency);
      const g = c.createGain();
      env(g.gain, t, 0.19 * vel, 0.004, Math.max(0, len - 0.1), 0.35);
      car.connect(g);
      const sg = route(s, g, 0.3);
      car.start(t);
      mod.start(t);
      car.stop(t + dur);
      mod.stop(t + dur);
      cleanup(car, g, ...(sg ? [sg] : []));
      cleanup(mod, mg);
      return;
    }
  }
}

/** Short chord stab (comp) using a plucked/keys timbre. */
export function stab(
  s: VoiceSink,
  kind: LeadKind,
  midis: number[],
  t: number,
  len: number,
  vel: number,
  strumSec = 0.012,
) {
  midis.forEach((m, i) => lead(s, kind, m, t + i * strumSec, len, vel * 0.55));
}

// ───────────────────────── Percussion ─────────────────────────

function noiseHit(
  s: VoiceSink,
  t: number,
  dur: number,
  type: BiquadFilterType,
  freq: number,
  q: number,
  vol: number,
  sendAmt = 0.08,
) {
  if (!s.reserve(dur)) return;
  const c = s.ctx;
  const n = c.createBufferSource();
  n.buffer = s.noise;
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  env(g.gain, t, vol, 0.002, 0, dur);
  n.connect(f);
  f.connect(g);
  const sg = route(s, g, sendAmt);
  n.start(t, Math.random() * 0.6);
  n.stop(t + dur + 0.02);
  cleanup(n, f, g, ...(sg ? [sg] : []));
}

function tone(
  s: VoiceSink,
  t: number,
  f0: number,
  f1: number,
  sweep: number,
  dur: number,
  vol: number,
  type: OscillatorType = 'sine',
) {
  if (!s.reserve(dur)) return;
  const c = s.ctx;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + sweep);
  const g = c.createGain();
  env(g.gain, t, vol, 0.002, 0, dur);
  o.connect(g);
  g.connect(s.out);
  o.start(t);
  o.stop(t + dur + 0.02);
  cleanup(o, g);
}

export type DrumKind =
  | 'kick'
  | 'zabumba'
  | 'zabumbaOpen'
  | 'bacalhau'
  | 'surdo'
  | 'caixa'
  | 'clap'
  | 'shaker'
  | 'triClosed'
  | 'triOpen'
  | 'agogoHi'
  | 'agogoLo'
  | 'rim'
  | 'tamborim';

export function drum(s: VoiceSink, kind: DrumKind, t: number, vel: number) {
  switch (kind) {
    case 'kick':
      tone(s, t, 130, 50, 0.1, 0.26, 0.2 * vel);
      noiseHit(s, t, 0.012, 'highpass', 2500, 0.7, 0.05 * vel, 0);
      return;
    case 'zabumba':
      tone(s, t, 125, 80, 0.07, 0.22, 0.19 * vel);
      noiseHit(s, t, 0.05, 'lowpass', 500, 0.7, 0.09 * vel, 0);
      return;
    case 'zabumbaOpen':
      tone(s, t, 112, 70, 0.12, 0.38, 0.21 * vel);
      noiseHit(s, t, 0.08, 'lowpass', 420, 0.7, 0.08 * vel, 0);
      return;
    case 'bacalhau':
      noiseHit(s, t, 0.035, 'bandpass', 3200, 1.8, 0.11 * vel, 0.05);
      return;
    case 'surdo':
      tone(s, t, 90, 60, 0.18, 0.5, 0.2 * vel);
      return;
    case 'caixa':
      noiseHit(s, t, 0.13, 'bandpass', 2100, 0.9, 0.16 * vel, 0.15);
      tone(s, t, 220, 170, 0.05, 0.08, 0.08 * vel, 'triangle');
      return;
    case 'clap':
      for (let i = 0; i < 3; i++)
        noiseHit(s, t + i * 0.011, i === 2 ? 0.12 : 0.02, 'bandpass', 1300, 1.2, 0.13 * vel, 0.2);
      return;
    case 'shaker':
      noiseHit(s, t, 0.045, 'highpass', 6500, 0.8, 0.075 * vel, 0.03);
      return;
    case 'triClosed':
    case 'triOpen': {
      const dur = kind === 'triOpen' ? 0.45 : 0.06;
      tone(s, t, 2637, 2637, 0.01, dur, 0.035 * vel);
      tone(s, t, 4186 * 1.01, 4186, 0.01, dur * 0.8, 0.018 * vel);
      return;
    }
    case 'agogoHi':
    case 'agogoLo': {
      const f = kind === 'agogoHi' ? 1180 : 885;
      tone(s, t, f, f, 0.01, 0.22, 0.05 * vel, 'triangle');
      tone(s, t, f * 2.76, f * 2.76, 0.01, 0.09, 0.016 * vel);
      return;
    }
    case 'rim':
      noiseHit(s, t, 0.025, 'bandpass', 1800, 3, 0.1 * vel, 0.05);
      tone(s, t, 820, 760, 0.02, 0.04, 0.05 * vel, 'triangle');
      return;
    case 'tamborim':
      tone(s, t, 640, 560, 0.03, 0.08, 0.1 * vel, 'triangle');
      noiseHit(s, t, 0.03, 'highpass', 3000, 0.7, 0.05 * vel, 0.05);
      return;
  }
}

/** Synthetic stereo-less hall impulse for the shared reverb send. */
export function makeImpulse(ctx: BaseAudioContext, seconds = 1.8, decay = 3.2): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      const tt = i / len;
      // short pre-delay, then exponential tail
      const pre = i < ctx.sampleRate * 0.012 ? 0 : 1;
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - tt, decay) * pre;
    }
  }
  return buf;
}

export function makeWhiteNoise(ctx: BaseAudioContext, seconds = 1.2): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
