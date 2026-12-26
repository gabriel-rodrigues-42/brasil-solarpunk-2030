let ctx: AudioContext | undefined;
let musicFilter: BiquadFilterNode | undefined;
let speech: HTMLAudioElement | undefined;
let barkAudio: HTMLAudioElement | undefined;
let lastBarkAt = 0;
let meter: AnalyserNode | undefined;
const waveform = new Uint8Array(512);

export type BarkVoiceKey =
  | 'ult-cool'
  | 'ult-wise'
  | 'ult-eng'
  | 'reflect'
  | 'shield'
  | 'prop'
  | 'dodge'
  | 'win'
  | 'bicker'
  | 'meta'
  | 'busted'
  | 'skin';

export type SoundKind =
  | 'pick'
  | 'hit'
  | 'dash'
  | 'ouch'
  | 'win'
  | 'switch'
  | 'reflect'
  | 'phase'
  | 'hazard'
  | 'shatter'
  | 'combo'
  | 'stamp'
  | 'splash'
  | 'gear'
  | 'beep'
  | 'busted';

export type MusicMood = 'off' | 'hub' | 'action' | 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5' | 'ch6' | 'boss';

let currentMood: MusicMood = 'off';
let musicTimer: ReturnType<typeof setInterval> | undefined;
let musicStep = 0;

interface GroovePattern {
  bpm: number;
  leadWave: OscillatorType;
  percPitch: number;
  bass: number[];
  lead: number[];
  perc: number[];
}

// 32-step Brazilian-flavored procedural grooves per chapter mood
const PATTERNS: Record<Exclude<MusicMood, 'off'>, GroovePattern> = {
  // Lavanderia: warm sunlit bossa / choro swing
  hub: {
    bpm: 106,
    leadWave: 'sine',
    percPitch: 240,
    bass: [
      48, 0, 0, 55, 48, 0, 52, 0, 45, 0, 0, 52, 45, 0, 47, 0,
      50, 0, 0, 57, 50, 0, 53, 0, 43, 0, 50, 0, 47, 0, 55, 0,
    ],
    lead: [
      64, 0, 67, 71, 0, 67, 64, 0, 62, 0, 65, 69, 0, 67, 64, 0,
      65, 0, 69, 72, 0, 71, 69, 0, 67, 0, 64, 62, 0, 67, 64, 0,
    ],
    perc: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 1],
  },
  // Default / Ch 1 (Obra) & Ch 3 (Enchente): energetic Brazilian samba-batucada groove
  action: {
    bpm: 126,
    leadWave: 'triangle',
    percPitch: 210,
    bass: [
      45, 0, 48, 0, 50, 52, 0, 48, 43, 0, 47, 0, 50, 0, 48, 47,
      45, 0, 52, 0, 55, 52, 0, 50, 48, 0, 47, 0, 45, 0, 43, 0,
    ],
    lead: [
      69, 0, 72, 74, 0, 76, 72, 0, 67, 71, 0, 74, 72, 0, 69, 0,
      72, 0, 76, 79, 0, 76, 74, 0, 72, 71, 0, 69, 67, 0, 69, 0,
    ],
    perc: [2, 0, 1, 0, 1, 2, 0, 1, 2, 0, 1, 0, 2, 0, 1, 1, 2, 0, 1, 0, 1, 2, 0, 1, 2, 1, 0, 1, 2, 0, 1, 0],
  },
  ch1: {
    bpm: 128,
    leadWave: 'triangle',
    percPitch: 220,
    bass: [
      45, 0, 48, 0, 50, 52, 0, 48, 43, 0, 47, 0, 50, 0, 48, 47,
      45, 0, 52, 0, 55, 52, 0, 50, 48, 0, 47, 0, 45, 0, 43, 45,
    ],
    lead: [
      69, 0, 72, 74, 0, 76, 72, 0, 67, 71, 0, 74, 72, 0, 69, 0,
      76, 0, 74, 72, 0, 74, 76, 0, 79, 76, 0, 74, 72, 0, 69, 0,
    ],
    perc: [2, 0, 1, 1, 0, 2, 1, 0, 2, 0, 1, 0, 2, 1, 0, 1, 2, 0, 1, 1, 0, 2, 1, 0, 2, 1, 1, 0, 2, 0, 1, 0],
  },
  // Ch 2 (Cartório): playful bureaucratic pizzicato march
  ch2: {
    bpm: 118,
    leadWave: 'square',
    percPitch: 170,
    bass: [
      43, 0, 50, 0, 43, 0, 50, 0, 46, 0, 53, 0, 45, 0, 52, 0,
      43, 0, 50, 0, 48, 0, 55, 0, 46, 0, 45, 0, 43, 45, 46, 0,
    ],
    lead: [
      67, 0, 70, 0, 74, 70, 67, 0, 65, 0, 69, 0, 72, 69, 65, 0,
      67, 70, 74, 0, 77, 74, 70, 0, 72, 70, 69, 67, 66, 0, 67, 0,
    ],
    perc: [2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 1, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 1, 0, 2, 1, 0, 0],
  },
  // Ch 3 (Enchente): fluid syncopated coastal baião/maracatu
  ch3: {
    bpm: 124,
    leadWave: 'sine',
    percPitch: 195,
    bass: [
      42, 0, 0, 49, 42, 0, 47, 0, 45, 0, 0, 52, 45, 0, 49, 0,
      40, 0, 0, 47, 40, 0, 45, 0, 42, 0, 47, 0, 49, 0, 45, 0,
    ],
    lead: [
      66, 0, 69, 71, 0, 73, 71, 69, 64, 0, 69, 71, 0, 73, 69, 0,
      71, 0, 74, 76, 0, 73, 71, 69, 66, 69, 71, 0, 69, 0, 66, 0,
    ],
    perc: [2, 0, 1, 2, 0, 1, 0, 1, 2, 0, 1, 2, 0, 1, 1, 0, 2, 0, 1, 2, 0, 1, 0, 1, 2, 1, 0, 2, 1, 0, 1, 0],
  },
  // Ch 4 (Influencers): bouncy Brazilian synth-funk / pop viral
  ch4: {
    bpm: 132,
    leadWave: 'sawtooth',
    percPitch: 280,
    bass: [
      48, 48, 0, 51, 53, 0, 55, 0, 46, 46, 0, 50, 53, 0, 51, 0,
      44, 44, 0, 48, 51, 0, 53, 0, 43, 0, 46, 0, 48, 50, 51, 0,
    ],
    lead: [
      72, 0, 75, 0, 79, 77, 75, 0, 74, 0, 77, 0, 79, 75, 74, 0,
      72, 75, 79, 82, 0, 79, 77, 75, 74, 0, 75, 77, 79, 0, 72, 0,
    ],
    perc: [2, 0, 0, 1, 0, 0, 2, 0, 1, 0, 2, 0, 0, 1, 0, 1, 2, 0, 0, 1, 0, 0, 2, 0, 1, 0, 2, 1, 0, 1, 2, 0],
  },
  // Ch 5 (Escala 6x1): relentless industrial clockwork funk
  ch5: {
    bpm: 134,
    leadWave: 'square',
    percPitch: 150,
    bass: [
      40, 0, 40, 43, 45, 0, 40, 0, 43, 0, 43, 45, 47, 0, 45, 0,
      40, 0, 40, 43, 45, 0, 47, 0, 48, 0, 47, 0, 45, 43, 42, 0,
    ],
    lead: [
      64, 0, 67, 0, 69, 0, 67, 64, 67, 0, 71, 0, 69, 0, 67, 0,
      64, 67, 69, 0, 72, 71, 69, 0, 71, 69, 67, 66, 64, 0, 67, 0,
    ],
    perc: [2, 1, 0, 1, 2, 0, 1, 1, 2, 1, 0, 1, 2, 0, 1, 0, 2, 1, 0, 1, 2, 0, 1, 1, 2, 1, 2, 0, 2, 1, 1, 0],
  },
  // Ch 6 (Brasília): tense civic fanfare in loop
  ch6: {
    bpm: 130,
    leadWave: 'triangle',
    percPitch: 185,
    bass: [
      45, 0, 45, 0, 52, 0, 48, 0, 46, 0, 46, 0, 53, 0, 50, 0,
      45, 0, 50, 0, 52, 0, 55, 0, 53, 0, 52, 0, 50, 0, 48, 0,
    ],
    lead: [
      69, 0, 72, 76, 0, 77, 76, 0, 74, 0, 70, 74, 0, 76, 74, 0,
      72, 0, 76, 79, 0, 81, 79, 0, 77, 76, 74, 72, 76, 0, 69, 0,
    ],
    perc: [2, 0, 1, 0, 2, 0, 1, 1, 2, 0, 1, 0, 2, 1, 1, 0, 2, 0, 1, 0, 2, 0, 1, 1, 2, 1, 2, 1, 2, 0, 1, 0],
  },
  // Boss Showdown: driving 32-step brassy bass + dramatic turn
  boss: {
    bpm: 144,
    leadWave: 'sawtooth',
    percPitch: 140,
    bass: [
      40, 40, 0, 43, 45, 0, 46, 45, 40, 40, 0, 47, 45, 43, 42, 43,
      40, 40, 0, 45, 47, 0, 48, 47, 45, 43, 42, 0, 43, 45, 47, 43,
    ],
    lead: [
      64, 0, 67, 0, 70, 69, 67, 64, 67, 0, 71, 72, 0, 71, 69, 67,
      71, 0, 72, 74, 0, 76, 74, 72, 71, 69, 67, 66, 67, 0, 71, 0,
    ],
    perc: [2, 1, 2, 0, 2, 1, 1, 0, 2, 1, 2, 0, 2, 1, 2, 1, 2, 1, 2, 0, 2, 1, 1, 0, 2, 2, 1, 2, 2, 1, 2, 1],
  },
};

export function chapterMusicMood(chapter: number, isBoss: boolean, isArcade: boolean): MusicMood {
  if (isBoss) return 'boss';
  if (isArcade) return 'ch4';
  if (chapter >= 1 && chapter <= 6) return (`ch${chapter}` as MusicMood);
  return 'hub';
}

const midiHz = (n: number) => 440 * 2 ** ((n - 69) / 12);

function getMusicBus(): AudioNode | undefined {
  const c = ctx;
  if (!c) return undefined;
  if (!musicFilter) {
    musicFilter = c.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 1480;
    musicFilter.Q.value = 0.7;
    musicFilter.connect(c.destination);
  }
  return musicFilter;
}

function playTone(
  freq: number,
  endFreq: number,
  dur: number,
  vol: number,
  type: OscillatorType = 'sine',
  delay = 0,
  dest?: AudioNode,
) {
  const c = ctx;
  if (!c || c.state !== 'running') return;
  const now = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, now);
  if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(vol, now + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  o.connect(g).connect(dest ?? c.destination);
  o.start(now);
  o.stop(now + dur + 0.02);
}

function playStep() {
  const c = ctx;
  if (!c || c.state !== 'running' || currentMood === 'off') return;
  const bus = getMusicBus();
  const pat = PATTERNS[currentMood];
  const idx = musicStep % pat.bass.length;
  musicStep++;

  const bass = pat.bass[idx];
  const lead = pat.lead[idx];
  const perc = pat.perc[idx];
  const isBoss = currentMood === 'boss';

  if (bass) {
    playTone(midiHz(bass), midiHz(bass) * 0.995, isBoss ? 0.14 : 0.22, isBoss ? 0.036 : 0.03, 'triangle', 0, bus);
  }
  if (lead) {
    const leadVol = pat.leadWave === 'sawtooth' || pat.leadWave === 'square' ? 0.015 : 0.022;
    playTone(midiHz(lead), midiHz(lead), isBoss ? 0.11 : 0.16, leadVol, pat.leadWave, 0, bus);
  }
  if (perc === 2) {
    playTone(pat.percPitch, 48, 0.06, isBoss ? 0.028 : 0.019, 'sine', 0, bus);
  } else if (perc === 1) {
    playTone(pat.percPitch * 2.4, pat.percPitch * 1.1, 0.032, 0.011, 'triangle', 0, bus);
  }
}

export function music(mood: MusicMood) {
  if (mood === currentMood) return;
  currentMood = mood;
  if (musicTimer !== undefined) {
    clearInterval(musicTimer);
    musicTimer = undefined;
  }
  if (mood === 'off') return;
  musicStep = 0;
  const stepMs = Math.round(60000 / PATTERNS[mood].bpm / 2);
  musicTimer = setInterval(playStep, stepMs);
}

// Expressive Undertale / Banjo-Kazooie style boss speech chatter!
const BOSS_VOICE_PROFILES: Record<number, { base: number; spread: number; wave: OscillatorType; rate: number }> = {
  1: { base: 145, spread: 42, wave: 'sawtooth', rate: 0.065 }, // Tapume: gravelly baritone
  2: { base: 235, spread: 60, wave: 'square', rate: 0.058 }, // Carimbão: nasal clipped
  3: { base: 195, spread: 75, wave: 'sine', rate: 0.07 }, // Garoa: bubbly politician
  4: { base: 340, spread: 110, wave: 'triangle', rate: 0.048 }, // Coach Pixinho: hyperactive high
  5: { base: 125, spread: 34, wave: 'square', rate: 0.062 }, // Barão do Ponto: metallic stern
  6: { base: 165, spread: 50, wave: 'triangle', rate: 0.068 }, // Ministro Protocolo: solemn loop
};

export function bossVoice(chapter: number, syllables = 5) {
  const c = ctx;
  if (!c || c.state !== 'running') return;
  const p = BOSS_VOICE_PROFILES[chapter] ?? BOSS_VOICE_PROFILES[1];
  const bus = getMusicBus();
  for (let i = 0; i < syllables; i++) {
    const jitter = Math.sin(i * 2.7 + chapter * 1.9) * p.spread;
    const f0 = Math.max(70, p.base + jitter);
    const f1 = Math.max(60, f0 * (i % 2 === 0 ? 1.14 : 0.88));
    playTone(f0, f1, p.rate * 0.82, 0.042, p.wave, i * p.rate, bus);
  }
}

export function vibrate(pattern: number | number[]) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    /* haptics optional */
  }
}

export function jaw() {
  if (!meter || !speech || speech.paused) return 0;
  meter.getByteTimeDomainData(waveform);
  let sum = 0;
  for (const sample of waveform) sum += (sample - 128) ** 2;
  return Math.min(0.86, Math.sqrt(sum / waveform.length) * 0.055);
}

export function unlock() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  } catch {
    /* captions are always available */
  }
}

export function quiet() {
  music('off');
  speech?.pause();
  speech = undefined;
  barkAudio?.pause();
  barkAudio = undefined;
  meter?.disconnect();
  meter = undefined;
}

export function barkVoice(key: BarkVoiceKey, force = false) {
  if (typeof Audio === 'undefined') return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!force && now - lastBarkAt < 3200) return;
  if (speech && !speech.paused) return;
  lastBarkAt = now;
  barkAudio?.pause();
  const file = 'bark-' + key + '.mp3';
  const inline = typeof document !== 'undefined' ? document.getElementById(file)?.textContent : undefined;
  barkAudio = new Audio(inline || import.meta.env.BASE_URL + 'voice/' + file);
  barkAudio.volume = 0.88;
  void barkAudio.play().catch(() => {});
}

export function voice(id: number, part: 'intro' | 'verdict') {
  quiet();
  const file = id + '-' + part + '.mp3';
  const inline = document.getElementById(file)?.textContent;
  speech = new Audio(inline || import.meta.env.BASE_URL + 'voice/' + file);
  if (ctx?.state === 'running') {
    meter = ctx.createAnalyser();
    meter.fftSize = 512;
    ctx.createMediaElementSource(speech).connect(meter).connect(ctx.destination);
  }
  void speech.play().catch(() => {});
}

export function sound(kind: SoundKind) {
  const c = ctx;
  if (!c || c.state !== 'running') return;
  if (kind === 'win') {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, f, 0.22, 0.065, 'triangle', i * 0.075));
    return;
  }
  if (kind === 'busted') {
    // Dramatic Ace-Attorney-style "DESMENTIDO!" stamp chord!
    playTone(130, 55, 0.16, 0.1, 'sawtooth');
    [440, 554.37, 659.25, 880].forEach((f, i) => playTone(f, f * 1.01, 0.22, 0.06, 'triangle', 0.04 + i * 0.04));
    return;
  }
  if (kind === 'stamp') {
    playTone(170, 58, 0.11, 0.085, 'sawtooth');
    playTone(340, 120, 0.07, 0.045, 'triangle', 0.015);
    return;
  }
  if (kind === 'splash') {
    playTone(280, 620, 0.09, 0.06, 'sine');
    playTone(460, 820, 0.08, 0.04, 'triangle', 0.03);
    return;
  }
  if (kind === 'gear') {
    playTone(390, 250, 0.07, 0.065, 'square');
    playTone(540, 480, 0.05, 0.04, 'triangle', 0.02);
    return;
  }
  if (kind === 'beep') {
    playTone(640, 880, 0.075, 0.055, 'triangle');
    return;
  }
  if (kind === 'reflect') {
    playTone(720, 1480, 0.11, 0.08, 'triangle');
    playTone(1080, 1820, 0.14, 0.05, 'sine', 0.03);
    return;
  }
  if (kind === 'combo') {
    playTone(587.33, 880, 0.11, 0.07, 'triangle');
    playTone(880, 1174.66, 0.14, 0.055, 'sine', 0.04);
    return;
  }
  if (kind === 'shatter') {
    playTone(320, 95, 0.14, 0.085, 'sawtooth');
    playTone(620, 210, 0.11, 0.055, 'triangle', 0.02);
    return;
  }
  if (kind === 'phase') {
    playTone(220, 110, 0.34, 0.09, 'sawtooth');
    playTone(330, 440, 0.28, 0.065, 'triangle', 0.06);
    return;
  }
  if (kind === 'hazard') {
    playTone(185, 92, 0.14, 0.055, 'triangle');
    return;
  }
  const specs: Record<'pick' | 'hit' | 'dash' | 'ouch' | 'switch', [number, number, number, OscillatorType]> = {
    pick: [520, 1380, 0.13, 'triangle'],
    hit: [240, 52, 0.11, 'triangle'],
    dash: [480, 92, 0.17, 'sine'],
    ouch: [165, 44, 0.32, 'sawtooth'],
    switch: [310, 560, 0.095, 'triangle'],
  };
  const [a, b, t, wave] = specs[kind];
  playTone(a, b, t, 0.082, wave);
}
