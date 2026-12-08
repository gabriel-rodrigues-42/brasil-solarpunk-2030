/**
 * Studio-grade Warm Brazilian Solarpunk Audio Engine.
 * - Phone-speaker audible: every impact layers a 600–2,000 Hz crisp wood/click transient above the sub-thump.
 * - Strict voice cap (max 20 concurrent voices) + per-cue cooldowns to prevent compressor pumping & CPU spikes.
 * - Subtle brushed Brazilian baião/ganzá shaker pulse & gentle warm breeze + birdsong (zero harsh bleeps!).
 * - Hard ?mute=1 / ?silent=1 lock never creates an AudioContext.
 */

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
/** Carimbó banjo line: G mixolydian, bright and folky (Map 2, river capital). */
const CARIMBO_HZ = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 698.46, 783.99];
/** Toada de boi-bumbá (Parintins): a minor-ish Amazon scale for Map 3. */
const BOI_HZ = [293.66, 329.63, 349.23, 392.0, 440.0, 466.16, 523.25, 587.33];
/** Map 4 (Brasília): a bright marching-band fanfare in C major. */
const MARCHA_HZ = [261.63, 329.63, 392.0, 523.25, 392.0, 440.0, 493.88, 523.25];
export type MusicStyle = 'baiao' | 'carimbo' | 'boi' | 'marcha';
const MAX_CONCURRENT_VOICES = 20;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private forceSilent = false;
  private activeVoices = 0;

  // Per-cue cooldowns
  private lastShotAt = 0;
  private lastHitAt = 0;
  private lastDefeatAt = 0;
  private lastExplosionAt = 0;
  private lastRicochetAt = 0;
  private lastXpAt = 0;
  private xpStreakIdx = 0;

  // Ambient breeze + subtle Brazilian brushed percussion groove
  private ambientRunning = false;
  private breezeSource: AudioBufferSourceNode | null = null;
  private breezeFilter: BiquadFilterNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private grooveTimerId: number | null = null;
  private grooveStep = 0;
  private birdTimerId: number | null = null;
  private solarpunkPct = 0;
  /** Run phase (1–3): each boss kill stacks another groove layer. */
  private musicPhase = 1;
  private musicStyle: MusicStyle = 'baiao';

  constructor() {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mute') === '1' || params.get('silent') === '1') {
        this.forceSilent = true;
      }
    }
  }

  isForceSilent(): boolean {
    return this.forceSilent;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted || this.forceSilent ? 0.0001 : 0.78,
        this.ctx.currentTime,
        0.05,
      );
    }
    if (muted || this.forceSilent) {
      this.stopMusic();
    }
  }

  isMuted(): boolean {
    return this.muted || this.forceSilent;
  }

  /** Per-map groove: Map 1 baião, Map 2 carimbó. Takes effect on the next startMusic(). */
  setMusicStyle(style: MusicStyle) {
    this.musicStyle = style;
  }

  /** Phase 2 adds an agogô bell call; phase 3 adds a driving surdo + caixa backbeat. */
  setMusicPhase(phase: number) {
    this.musicPhase = Math.max(1, Math.min(3, Math.round(phase)));
  }

  setSolarpunkPct(pct: number) {
    this.solarpunkPct = Math.max(0, Math.min(100, pct));
    if (this.breezeFilter && this.ctx) {
      const targetFreq = 320 + (this.solarpunkPct / 100) * 560;
      this.breezeFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.4);
    }
  }

  private tryReserveVoice(durationSec: number): boolean {
    if (this.activeVoices >= MAX_CONCURRENT_VOICES) return false;
    this.activeVoices++;
    window.setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    }, Math.ceil((durationSec + 0.04) * 1000));
    return true;
  }

  unlock() {
    if (this.muted || this.forceSilent) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      const preMaster = this.ctx.createGain();
      preMaster.gain.value = 0.78;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.008;
      comp.release.value = 0.16;

      const warmth = this.ctx.createBiquadFilter();
      warmth.type = 'lowpass';
      warmth.frequency.value = 6400;
      warmth.Q.value = 0.5;

      preMaster.connect(comp);
      comp.connect(warmth);
      warmth.connect(this.ctx.destination);
      this.masterGain = preMaster;

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.0001;
      this.ambientGain.connect(this.masterGain);

      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 2.5);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      }
      this.pinkNoiseBuffer = buf;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  /** Starts warm breeze + gentle brushed Brazilian baião/ganzá groove + birdsong */
  startMusic() {
    if (this.muted || this.forceSilent || this.ambientRunning) return;
    this.unlock();
    if (!this.ctx || !this.ambientGain || !this.pinkNoiseBuffer) return;

    this.ambientRunning = true;
    this.grooveStep = 0;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340 + (this.solarpunkPct / 100) * 520;
    filter.Q.value = 1.2;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 100;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    src.connect(filter);
    filter.connect(this.ambientGain);
    src.start(now);
    lfo.start(now);

    this.ambientGain.gain.cancelScheduledValues(now);
    this.ambientGain.gain.setTargetAtTime(0.18, now, 0.8);

    this.breezeSource = src;
    this.breezeFilter = filter;
    this.lfoOsc = lfo;

    // Gentle brushed Brazilian baião shaker + warm acoustic surdo pulse (108 BPM = 138ms 16th)
    this.grooveTimerId = window.setInterval(() => {
      if (!this.ambientRunning || this.muted || this.forceSilent || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      if (this.musicStyle === 'carimbo') this.playCarimboStep(this.grooveStep);
      else if (this.musicStyle === 'boi') this.playBoiStep(this.grooveStep);
      else if (this.musicStyle === 'marcha') this.playMarchaStep(this.grooveStep);
      else this.playBrazilianGrooveStep(this.grooveStep);
      this.grooveStep = (this.grooveStep + 1) % 16;
    }, this.musicStyle === 'carimbo' ? 126 : this.musicStyle === 'boi' ? 148 : this.musicStyle === 'marcha' ? 132 : 139);

    this.scheduleNextBirdChirp();
  }

  stopMusic() {
    this.ambientRunning = false;
    if (this.grooveTimerId !== null) {
      window.clearInterval(this.grooveTimerId);
      this.grooveTimerId = null;
    }
    if (this.birdTimerId !== null) {
      window.clearTimeout(this.birdTimerId);
      this.birdTimerId = null;
    }
    if (this.ctx && this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
    }
    try {
      // Stop after the gain fade (an instant stop clicked).
      const at = this.ctx ? this.ctx.currentTime + 0.6 : 0;
      this.breezeSource?.stop(at);
      this.lfoOsc?.stop(at);
    } catch {
      // ignore
    }
    this.breezeSource = null;
    this.breezeFilter = null;
    this.lfoOsc = null;
  }

  private playBrazilianGrooveStep(step: number) {
    const solar = this.solarpunkPct / 100;
    // Classic baião syncopation (0, 3, 6, 8, 11, 14) on soft brushed shaker & warm hand-drum
    if (step === 0 || step === 6 || step === 8 || step === 14) {
      // Soft hand-drum / zabumba tap audible on phones (~195Hz warm body)
      this.playSubThump(210, 92, 0.11, 0.042 + solar * 0.02);
    }
    if (step % 2 === 1) {
      // Delicate ganzá / brushed shaker
      const accent = step === 3 || step === 11 ? 0.045 : 0.022;
      this.playFilteredNoise(0.04, 4200, 2600, 'bandpass', accent, 2.4);
    }
    if (this.musicPhase >= 2 && (step === 2 || step === 5 || step === 10)) {
      // Agogô: two-tone metallic bell call
      const hi = step === 5 ? 1320 : 990;
      this.playPluck(hi, 0.16, 0.022);
    }
    if (this.musicPhase >= 3) {
      if (step % 4 === 0) this.playSubThump(120, 52, 0.18, 0.05); // surdo marcação
      if (step === 4 || step === 12) this.playFilteredNoise(0.07, 2400, 1600, 'bandpass', 0.05, 1.6); // caixa
    }
    // Gentle warm marimba accent every 2 bars once Solarpunk >= 25%
    if (solar >= 0.25 && (step === 0 || step === 10)) {
      const note = PENTATONIC_HZ[(Math.floor(this.solarpunkPct / 12) + step) % PENTATONIC_HZ.length] * 0.5;
      this.playPluck(note, 0.42, 0.025 + solar * 0.018);
    }
  }

  /**
   * Carimbó (Pará): curimbó hand-drum on the "1" and the push before the "3", maracas on every
   * 8th, a folky banjo riff; phase 2 adds a reco-reco scrape, phase 3 a low drum on every beat.
   */
  private playCarimboStep(step: number) {
    const solar = this.solarpunkPct / 100;
    if (step === 0 || step === 7 || step === 8 || step === 11) {
      this.playSubThump(step === 0 || step === 8 ? 170 : 230, 80, 0.12, 0.048 + solar * 0.02);
    }
    if (step % 2 === 0) {
      const accent = step % 4 === 2 ? 0.04 : 0.024;
      this.playFilteredNoise(0.035, 5200, 3400, 'bandpass', accent, 2.8);
    }
    if (step === 2 || step === 6 || step === 10 || step === 13) {
      const note = CARIMBO_HZ[(step + this.musicPhase * 2 + Math.floor(this.solarpunkPct / 20)) % CARIMBO_HZ.length];
      this.playPluck(note, 0.14, 0.02 + solar * 0.012);
    }
    if (this.musicPhase >= 2 && (step === 4 || step === 12)) {
      this.playFilteredNoise(0.09, 3000, 1800, 'bandpass', 0.032, 3.2);
    }
    if (this.musicPhase >= 3 && step % 4 === 0) this.playSubThump(110, 50, 0.16, 0.045);
  }

  /**
   * Toada de boi-bumbá: a big marcação drum on every beat, palminhas (claps) on the off-beats and a
   * low toada melody; phase 2 adds rattles, phase 3 doubles the drum. It brightens as the forest recovers.
   */
  /** Map 4: a 2/4 march — bass drum on the beat, snare on the off-beat, a fanfare that climbs with the vote. */
  private playMarchaStep(step: number) {
    const votes = this.solarpunkPct / 100;
    if (step % 4 === 0) this.playSubThump(step % 8 === 0 ? 110 : 125, 50, 0.18, 0.05 + votes * 0.015);
    if (step % 4 === 2) this.playFilteredNoise(0.06, 3200, 1800, 'bandpass', 0.04, 1.6);
    if (step % 2 === 0) {
      const note = MARCHA_HZ[(step / 2 + this.musicPhase + Math.floor(this.solarpunkPct / 25)) % MARCHA_HZ.length];
      this.playPluck(votes > 0.6 ? note * 2 : note, 0.22, 0.018 + votes * 0.012);
    }
    if (this.musicPhase >= 2 && step % 8 === 6) this.playFilteredNoise(0.04, 6000, 4200, 'bandpass', 0.022, 2.4);
  }

  private playBoiStep(step: number) {
    const forest = this.solarpunkPct / 100;
    if (step % 4 === 0) this.playSubThump(step === 0 ? 120 : 140, 55, 0.2, 0.05 + forest * 0.015);
    if (step % 4 === 2) this.playFilteredNoise(0.05, 2600, 1500, 'bandpass', 0.034, 2);
    if (step === 3 || step === 7 || step === 11 || step === 14) {
      const note = BOI_HZ[(step + this.musicPhase + Math.floor(this.solarpunkPct / 25)) % BOI_HZ.length];
      this.playPluck(forest > 0.6 ? note * 1.5 : note, 0.3, 0.02 + forest * 0.012);
    }
    if (this.musicPhase >= 2 && step % 2 === 1) this.playFilteredNoise(0.03, 5600, 3800, 'bandpass', 0.02, 2.6);
    if (this.musicPhase >= 3 && step % 4 === 2) this.playSubThump(100, 46, 0.16, 0.04);
  }

  private scheduleNextBirdChirp() {
    if (!this.ambientRunning) return;
    const waitMs = 4200 + Math.random() * 5500;
    this.birdTimerId = window.setTimeout(() => {
      if (!this.ambientRunning || this.muted || this.forceSilent) return;
      if (this.solarpunkPct >= 12 || Math.random() < 0.35) {
        this.playSoftBirdChirp();
      }
      this.scheduleNextBirdChirp();
    }, waitMs);
  }

  private playSoftBirdChirp() {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (!this.tryReserveVoice(0.3)) return;
    const now = this.ctx.currentTime;
    const base = 1850 + Math.random() * 750;
    const vol = 0.018 + (this.solarpunkPct / 100) * 0.02;

    for (let i = 0; i < 2; i++) {
      const start = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, start);
      osc.frequency.exponentialRampToValueAtTime(base * (1.22 + i * 0.06), start + 0.055);
      osc.frequency.exponentialRampToValueAtTime(base * 0.96, start + 0.09);

      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.095);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.1);
    }
  }

  private playPluck(freq: number, duration: number, volume: number, delay = 0) {
    if (this.muted || this.forceSilent) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    if (!this.tryReserveVoice(duration + delay)) return;

    const now = this.ctx.currentTime + delay;
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const g1 = this.ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(volume, now + 0.006);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(volume * 0.28, now + 0.004);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.42);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(this.masterGain);
    g2.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.02);
    osc2.stop(now + duration + 0.02);
  }

  private playFilteredNoise(
    duration: number,
    startFreq: number,
    endFreq: number,
    filterType: BiquadFilterType,
    volume: number,
    q = 1.1,
    delay = 0,
  ) {
    if (this.muted || this.forceSilent) return;
    this.unlock();
    if (!this.ctx || !this.masterGain || !this.pinkNoiseBuffer) return;
    if (!this.tryReserveVoice(duration + delay)) return;

    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), now + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 1.2);
    src.stop(now + duration + 0.02);
  }

  private playSubThump(startHz: number, endHz: number, duration: number, volume: number, delay = 0) {
    if (this.muted || this.forceSilent) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    if (!this.tryReserveVoice(duration + delay)) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(36, endHz), now + duration);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Phone-speaker-audible mid-range transient click (600–2,000 Hz) */
  private playMidTransient(hz: number, volume: number, delay = 0) {
    this.playPluck(hz, 0.042, volume, delay);
  }

  playUiClick() {
    this.playPluck(720 + Math.random() * 45, 0.055, 0.065);
  }

  playShot() {
    const now = performance.now();
    if (now - this.lastShotAt < 135) return;
    this.lastShotAt = now;
    const jitter = 0.92 + Math.random() * 0.16;
    this.playFilteredNoise(0.06, 2100 * jitter, 820 * jitter, 'bandpass', 0.07, 2.0);
    this.playMidTransient(560 * jitter, 0.028);
  }

  playHit() {
    const now = performance.now();
    if (now - this.lastHitAt < 75) return;
    this.lastHitAt = now;
    const jitter = 0.9 + Math.random() * 0.2;
    this.playSubThump(190 * jitter, 72 * jitter, 0.07, 0.09);
    // Crisp woody 900Hz knock so hits read clearly on phone speakers
    this.playMidTransient(880 * jitter, 0.045);
  }

  playRicochet() {
    const now = performance.now();
    if (now - this.lastRicochetAt < 110) return;
    this.lastRicochetAt = now;
    this.playPluck(1040 + Math.random() * 180, 0.085, 0.055);
  }

  playShatter() {
    this.playSubThump(165, 56, 0.16, 0.16);
    this.playFilteredNoise(0.16, 2200, 620, 'bandpass', 0.22, 0.9);
    this.playMidTransient(1180, 0.075, 0.01);
    this.playMidTransient(740, 0.06, 0.045);
  }

  playExplosion() {
    const now = performance.now();
    if (now - this.lastExplosionAt < 120) return;
    this.lastExplosionAt = now;
    this.playSubThump(155, 48, 0.24, 0.2);
    this.playFilteredNoise(0.22, 1450, 320, 'bandpass', 0.22, 0.85);
    this.playMidTransient(680, 0.08);
  }

  playEnemyDefeat() {
    const now = performance.now();
    if (now - this.lastDefeatAt < 65) return;
    this.lastDefeatAt = now;
    this.playSubThump(220, 96, 0.085, 0.075);
    this.playMidTransient(640 + Math.random() * 90, 0.042);
  }

  playPlayerHurt() {
    this.playSubThump(160, 52, 0.22, 0.22);
    this.playFilteredNoise(0.15, 1100, 260, 'bandpass', 0.2, 1.0);
    this.playMidTransient(460, 0.09);
  }

  playDash() {
    this.playFilteredNoise(0.16, 750, 2400, 'bandpass', 0.18, 1.8);
    this.playMidTransient(640, 0.045);
  }

  playXpPickup() {
    const now = performance.now();
    if (now - this.lastXpAt < 70) return;
    if (now - this.lastXpAt > 650) {
      this.xpStreakIdx = 0;
    } else {
      this.xpStreakIdx = (this.xpStreakIdx + 1) % PENTATONIC_HZ.length;
    }
    this.lastXpAt = now;
    this.playPluck(PENTATONIC_HZ[this.xpStreakIdx], 0.12, 0.05);
  }

  playGratitudeBurst() {
    const chord = [523.25, 659.25, 783.99, 987.77, 1174.66];
    chord.forEach((n, idx) => {
      this.playPluck(n, 0.34, 0.085, idx * 0.052);
    });
  }

  playBuyHeal() {
    this.playPluck(440, 0.24, 0.085, 0);
    this.playPluck(554.37, 0.26, 0.085, 0.06);
    this.playPluck(659.25, 0.32, 0.09, 0.12);
  }

  playHireAlly() {
    this.playPluck(392.0, 0.22, 0.08, 0);
    this.playPluck(587.33, 0.26, 0.085, 0.075);
  }

  playLawPassed() {
    const chord = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
    chord.forEach((n, idx) => {
      this.playPluck(n, 0.6, 0.078, idx * 0.046);
    });
  }

  playLevelUp() {
    this.playPluck(440.0, 0.2, 0.08, 0);
    this.playPluck(587.33, 0.22, 0.085, 0.065);
    this.playPluck(880.0, 0.34, 0.095, 0.13);
  }

  playMutirao() {
    const chord = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((n, idx) => this.playPluck(n, 0.48, 0.09, idx * 0.035));
    this.playFilteredNoise(0.28, 1200, 2800, 'bandpass', 0.16, 1.2);
  }

  /** Hazard alerts, each with its own sound so players learn them: the tide, a plane, a flipped caucus. */
  playAlert(kind: 'tide' | 'plane' | 'flip') {
    if (kind === 'tide') {
      this.playFilteredNoise(0.7, 400, 1400, 'lowpass', 0.09, 1.1);
      this.playSubThump(90, 45, 0.5, 0.18, 0);
    } else if (kind === 'plane') {
      [880, 740, 622].forEach((n, i) => this.playPluck(n, 0.18, 0.05, i * 0.12));
      this.playFilteredNoise(0.5, 1800, 600, 'bandpass', 0.05, 1.4);
    } else {
      this.playPluck(466.16, 0.25, 0.06, 0);
      this.playPluck(440.0, 0.3, 0.06, 0.14);
      this.playMidTransient(300, 0.1, 0.05);
    }
  }

  playBossWarning() {
    this.playSubThump(145, 58, 0.36, 0.22, 0);
    this.playMidTransient(380, 0.11, 0);
    this.playSubThump(130, 50, 0.42, 0.22, 0.4);
    this.playMidTransient(320, 0.11, 0.4);
  }
}

export const soundEngine = new SoundEngine();
