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
  | 'win';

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
  | 'combo';

export type MusicMood = 'off' | 'hub' | 'action' | 'boss';

let currentMood: MusicMood = 'off';
let musicTimer: ReturnType<typeof setInterval> | undefined;
let musicStep = 0;

// Warm, sunny Brazilian bossa / samba-funk / boss showdown patterns (MIDI notes, 0 = rest)
const PATTERNS: Record<Exclude<MusicMood, 'off'>, { bpm: number; bass: number[]; lead: number[] }> = {
  hub: {
    bpm: 108,
    bass: [48, 0, 0, 55, 48, 0, 52, 0, 45, 0, 0, 52, 45, 0, 47, 0],
    lead: [64, 0, 67, 71, 0, 67, 64, 0, 62, 0, 65, 69, 0, 67, 64, 0],
  },
  action: {
    bpm: 126,
    bass: [45, 0, 48, 0, 50, 52, 0, 48, 43, 0, 47, 0, 50, 0, 48, 47],
    lead: [69, 0, 72, 74, 0, 76, 72, 0, 67, 71, 0, 74, 72, 0, 69, 0],
  },
  boss: {
    bpm: 142,
    bass: [40, 40, 0, 43, 45, 0, 46, 45, 40, 40, 0, 47, 45, 43, 42, 43],
    lead: [64, 0, 67, 0, 70, 69, 67, 64, 67, 0, 71, 72, 0, 71, 69, 67],
  },
};

const midiHz = (n: number) => 440 * 2 ** ((n - 69) / 12);

function getMusicBus(): AudioNode | undefined {
  const c = ctx;
  if (!c) return undefined;
  if (!musicFilter) {
    musicFilter = c.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 1450;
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
  const isBoss = currentMood === 'boss';

  if (bass) {
    playTone(midiHz(bass), midiHz(bass) * 0.995, isBoss ? 0.14 : 0.24, isBoss ? 0.036 : 0.032, 'triangle', 0, bus);
  }
  if (lead) {
    playTone(
      midiHz(lead),
      midiHz(lead),
      isBoss ? 0.12 : 0.17,
      isBoss ? 0.024 : 0.022,
      currentMood === 'hub' ? 'sine' : 'triangle',
      0,
      bus,
    );
  }
  if (currentMood !== 'hub' && idx % 4 === 2) {
    playTone(isBoss ? 140 : 190, 52, 0.055, isBoss ? 0.026 : 0.015, 'sine', 0, bus);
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
  const stepMs = Math.round((60000 / PATTERNS[mood].bpm) / 2);
  musicTimer = setInterval(playStep, stepMs);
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
