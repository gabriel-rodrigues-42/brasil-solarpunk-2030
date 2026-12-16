/**
 * Studio-grade Warm Brazilian Solarpunk Audio Engine.
 * - Phone-speaker audible: every impact layers a 600–2,000 Hz crisp wood/click transient above the sub-thump.
 * - Sample-accurate Web Audio lookahead scheduler (100 ms lookahead, 25 ms tick) so grooves never drift or stutter.
 * - Dynamic boss percussion layer (surdo + caixa) that fades in over ~1 s while a boss or arena lock is active and out over ~2 s after.
 * - Separate Music and Effects volume buses (0–100%) behind a master mute gate.
 * - Strict voice caps + per-cue cooldowns to prevent compressor pumping & CPU spikes.
 * - Hard ?mute=1 / ?silent=1 lock never creates an AudioContext.
 */

const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
/** Carimbó banjo line: G mixolydian, bright and folky (Map 2, river capital). */
const CARIMBO_HZ = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 698.46, 783.99];
/** Toada de boi-bumbá (Parintins): a minor-ish Amazon scale for Map 3. */
const BOI_HZ = [293.66, 329.63, 349.23, 392.0, 440.0, 466.16, 523.25, 587.33];
/** Map 4 (Brasília): a bright marching-band fanfare in C major. */
const MARCHA_HZ = [261.63, 329.63, 392.0, 523.25, 392.0, 440.0, 493.88, 523.25];
/** Map 5 (Caatinga — Xote): D mixolydian northeastern sanfona feel. */
const XOTE_HZ = [293.66, 369.99, 440.0, 523.25, 587.33, 523.25, 440.0, 369.99];
/** Map 6 (Pantanal — Guarânia): warm G major harp/viola arpeggio. */
const GUARANIA_HZ = [392.0, 493.88, 587.33, 739.99, 783.99, 659.25, 587.33, 493.88];
/** Map 7 (Mata Atlântica — Samba-Funk): energetic E dorian coastal groove. */
const SAMBA_FUNK_HZ = [329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 493.88, 392.0];
/** Map 8 (Serra Geral — Milonga Épica): heroic A minor → C major summit anthem. */
const MILONGA_HZ = [220.0, 261.63, 329.63, 392.0, 440.0, 523.25, 659.25, 523.25];

export type MusicStyle =
  | 'baiao'
  | 'carimbo'
  | 'boi'
  | 'marcha'
  | 'xote'
  | 'guarania'
  | 'samba_funk'
  | 'milonga_epica';

const STEP_DUR_SEC: Record<MusicStyle, number> = {
  baiao: 0.139,
  carimbo: 0.126,
  boi: 0.148,
  marcha: 0.132,
  xote: 0.152,
  guarania: 0.164,
  samba_funk: 0.122,
  milonga_epica: 0.136,
};

const LOOKAHEAD_SEC = 0.1;
const SCHEDULER_TICK_MS = 25;
const BOSS_FADE_IN_SEC = 1.0;
const BOSS_FADE_OUT_SEC = 2.0;
const MAX_CONCURRENT_SFX_VOICES = 24;
const MAX_CONCURRENT_MUSIC_VOICES = 22;
const MAX_SCHEDULED_LOG = 800;

/**
 * 1-sample silent PCM WAV data-URI used once on first user gesture to switch iOS Safari's
 * media session out of SoloAmbient (muted by hardware Silent switch) into Playback.
 */
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

export interface ScheduledStepRecord {
  step: number;
  time: number;
  ctxNow: number;
  style: MusicStyle;
  boss: boolean;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicRunGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private bossLayerGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analyserBuf: Float32Array<ArrayBuffer> | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private forceSilent = false;
  private mediaSessionUnlocked = false;
  private globalListenersInstalled = false;
  private musicVolumePct = 100;
  private sfxVolumePct = 100;
  private activeSfxVoices = 0;
  private activeMusicVoices = 0;

  // Per-cue cooldowns
  private lastUiClickAt = 0;
  private lastShotAt = 0;
  private lastHitAt = 0;
  private lastDefeatAt = 0;
  private lastExplosionAt = 0;
  private lastRicochetAt = 0;
  private lastXpAt = 0;
  private xpStreakIdx = 0;

  // Ambient breeze + Web Audio lookahead percussion groove + dynamic boss layer
  private ambientRunning = false;
  private breezeSource: AudioBufferSourceNode | null = null;
  private breezeFilter: BiquadFilterNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private lfoGain: GainNode | null = null;
  private schedulerTimerId: number | null = null;
  private nextNoteTime = 0;
  private grooveStep = 0;
  private birdTimerId: number | null = null;
  private solarpunkPct = 0;
  /** Run phase (1–3): each boss kill stacks another groove layer. */
  private musicPhase = 1;
  private musicStyle: MusicStyle = 'baiao';
  private bossActive = false;

  // Dev/verification instrumentation (ring-capped)
  private scheduledLog: ScheduledStepRecord[] = [];

  constructor() {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mute') === '1' || params.get('silent') === '1') {
        this.forceSilent = true;
      } else {
        this.installGlobalUnlockListeners();
      }
    }
  }

  private configurePlaybackAudioSession() {
    if (typeof navigator === 'undefined') return;
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Unsupported browser; ignore
    }
  }

  private unlockHtmlMediaChannel() {
    if (this.mediaSessionUnlocked || typeof document === 'undefined') return;
    this.configurePlaybackAudioSession();
    try {
      const el = document.createElement('audio');
      el.setAttribute('playsinline', 'true');
      el.preload = 'auto';
      el.volume = 0.01;
      el.src = SILENT_WAV_DATA_URI;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          this.mediaSessionUnlocked = true;
          el.pause();
          el.removeAttribute('src');
        }).catch(() => {
          // Will retry on next user gesture if blocked
        });
      } else {
        this.mediaSessionUnlocked = true;
      }
    } catch {
      // Ignore in headless/non-DOM environments
    }
  }

  private installGlobalUnlockListeners() {
    if (this.globalListenersInstalled || typeof window === 'undefined') return;
    this.globalListenersInstalled = true;

    const onGesture = (ev: Event) => {
      if (this.muted || this.forceSilent) return;
      this.unlock(true);
      if (ev.type === 'click' && ev.target instanceof Element) {
        const interactive = ev.target.closest(
          'button:not([disabled]), [role="button"], [role="tab"], [role="radio"], summary',
        );
        if (interactive) {
          this.playUiClick();
        }
      }
    };

    const opts: AddEventListenerOptions = { capture: true, passive: true };
    window.addEventListener('pointerdown', onGesture, opts);
    window.addEventListener('touchstart', onGesture, opts);
    window.addEventListener('touchend', onGesture, opts);
    window.addEventListener('click', onGesture, opts);
    window.addEventListener('keydown', onGesture, { capture: true });

    const onVisOrFocus = () => {
      if (this.muted || this.forceSilent || !this.ctx) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if ((this.ctx.state as string) !== 'running' && (this.ctx.state as string) !== 'closed') {
        void this.ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('focus', onVisOrFocus);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisOrFocus);
    }
  }

  isForceSilent(): boolean {
    return this.forceSilent;
  }

  private volumeToGain(pct: number): number {
    const clamped = Math.max(0, Math.min(100, pct));
    return clamped <= 0 ? 0.0001 : clamped / 100;
  }

  getMusicVolume(): number {
    return this.musicVolumePct;
  }

  getSfxVolume(): number {
    return this.sfxVolumePct;
  }

  setMusicVolume(pct: number) {
    this.musicVolumePct = Math.max(0, Math.min(100, Math.round(pct)));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.volumeToGain(this.musicVolumePct), this.ctx.currentTime, 0.025);
    }
  }

  setSfxVolume(pct: number) {
    this.sfxVolumePct = Math.max(0, Math.min(100, Math.round(pct)));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.volumeToGain(this.sfxVolumePct), this.ctx.currentTime, 0.025);
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(
        muted || this.forceSilent ? 0.0001 : 0.92,
        now + 0.05,
      );
    }
    if (muted || this.forceSilent) {
      this.stopMusic();
    } else {
      this.unlock(true);
    }
  }

  isMuted(): boolean {
    return this.muted || this.forceSilent;
  }

  /** Per-map groove: Map 1 baião, Map 2 carimbó, Map 3 boi, Map 4 marcha. Takes effect on the next startMusic(). */
  setMusicStyle(style: MusicStyle) {
    this.musicStyle = style;
  }

  /** Phase 2 adds an agogô bell call; phase 3 adds a driving surdo + caixa backbeat. */
  setMusicPhase(phase: number) {
    this.musicPhase = Math.max(1, Math.min(3, Math.round(phase)));
  }

  /**
   * Dynamic boss intensity layer: fades heavier surdo/caixa percussion in over ~1 s while a boss
   * (or arena lock) is active, and fades out over ~2 s once defeated.
   */
  setBossActive(active: boolean, immediate = false) {
    if (active === this.bossActive && !immediate) return;
    this.bossActive = active;
    if (!this.ctx || !this.bossLayerGain) return;
    const now = this.ctx.currentTime;
    const param = this.bossLayerGain.gain;
    param.cancelScheduledValues(now);
    if (immediate || !this.ambientRunning) {
      param.setValueAtTime(active && this.ambientRunning ? 1.0 : 0.0001, now);
      return;
    }
    const cur = Math.max(0.0001, Math.min(1.0, param.value));
    param.setValueAtTime(cur, now);
    if (active) {
      param.linearRampToValueAtTime(1.0, now + BOSS_FADE_IN_SEC);
    } else {
      param.linearRampToValueAtTime(0.0001, now + BOSS_FADE_OUT_SEC);
    }
  }

  setSolarpunkPct(pct: number) {
    this.solarpunkPct = Math.max(0, Math.min(100, pct));
    if (this.breezeFilter && this.ctx) {
      const targetFreq = 320 + (this.solarpunkPct / 100) * 560;
      this.breezeFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.4);
    }
  }

  private tryReserveVoice(durationSec: number, isMusic = false): boolean {
    if (isMusic) {
      if (this.activeMusicVoices >= MAX_CONCURRENT_MUSIC_VOICES) return false;
      this.activeMusicVoices++;
      window.setTimeout(() => {
        this.activeMusicVoices = Math.max(0, this.activeMusicVoices - 1);
      }, Math.ceil((durationSec + 0.04) * 1000));
      return true;
    }
    if (this.activeSfxVoices >= MAX_CONCURRENT_SFX_VOICES) return false;
    this.activeSfxVoices++;
    window.setTimeout(() => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
    }, Math.ceil((durationSec + 0.04) * 1000));
    return true;
  }

  unlock(fromUserGesture = false) {
    if (this.muted || this.forceSilent) return;
    this.configurePlaybackAudioSession();
    if (fromUserGesture) {
      this.unlockHtmlMediaChannel();
    }
    if (!this.ctx) {
      if (typeof window === 'undefined') return;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      const preMaster = this.ctx.createGain();
      preMaster.gain.value = 0.92;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 14;
      comp.ratio.value = 4;
      comp.attack.value = 0.006;
      comp.release.value = 0.14;

      const warmth = this.ctx.createBiquadFilter();
      warmth.type = 'lowpass';
      warmth.frequency.value = 9600;
      warmth.Q.value = 0.55;

      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 512;
      this.analyser = analyser;
      this.analyserBuf = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));

      preMaster.connect(comp);
      comp.connect(warmth);
      warmth.connect(analyser);
      analyser.connect(this.ctx.destination);
      this.masterGain = preMaster;

      // Separate Music and Effects buses
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.volumeToGain(this.musicVolumePct);
      this.musicGain.connect(this.masterGain);

      this.musicRunGain = this.ctx.createGain();
      this.musicRunGain.gain.value = 0.0001;
      this.musicRunGain.connect(this.musicGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.volumeToGain(this.sfxVolumePct);
      this.sfxGain.connect(this.masterGain);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.0001;
      this.ambientGain.connect(this.musicGain);

      this.bossLayerGain = this.ctx.createGain();
      this.bossLayerGain.gain.value = 0.0001;
      this.bossLayerGain.connect(this.musicRunGain);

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
        const sample = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.32;
        data[i] = Math.max(-0.95, Math.min(0.95, sample));
        b6 = white * 0.115926;
      }
      this.pinkNoiseBuffer = buf;

      this.ctx.onstatechange = () => {
        if (!this.ctx || this.ctx.state !== 'running') return;
        if (this.ambientRunning && !this.muted && !this.forceSilent) {
          const now = this.ctx.currentTime;
          if (this.musicRunGain) {
            this.musicRunGain.gain.cancelScheduledValues(now);
            this.musicRunGain.gain.setValueAtTime(Math.max(0.05, this.musicRunGain.gain.value), now);
            this.musicRunGain.gain.linearRampToValueAtTime(2.6, now + 0.08);
          }
          if (this.ambientGain) {
            this.ambientGain.gain.cancelScheduledValues(now);
            this.ambientGain.gain.setValueAtTime(Math.max(0.01, this.ambientGain.gain.value), now);
            this.ambientGain.gain.linearRampToValueAtTime(0.26, now + 0.5);
          }
          this.nextNoteTime = Math.max(this.nextNoteTime, now + 0.03);
          this.schedulerTick();
        }
      };
    }

    if (this.ctx) {
      const st = this.ctx.state as string;
      if (st !== 'running' && st !== 'closed') {
        // Play a 1-frame silent buffer inside user gestures to unfreeze WebKit/iOS pipelines
        if (fromUserGesture) {
          try {
            const silentBuf = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
            const src = this.ctx.createBufferSource();
            src.buffer = silentBuf;
            src.connect(this.ctx.destination);
            src.start(0);
          } catch {
            // ignore
          }
        }
        void this.ctx.resume().catch(() => {});
      }
    }
  }

  /** Starts warm breeze + sample-accurate lookahead Brazilian percussion groove + birdsong */
  startMusic() {
    if (this.muted || this.forceSilent || this.ambientRunning) return;
    this.unlock();
    if (!this.ctx || !this.ambientGain || !this.musicRunGain || !this.bossLayerGain || !this.pinkNoiseBuffer) return;

    this.ambientRunning = true;
    this.grooveStep = 0;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 380 + (this.solarpunkPct / 100) * 520;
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
    this.ambientGain.gain.setValueAtTime(0.01, now);
    this.ambientGain.gain.linearRampToValueAtTime(0.26, now + 0.8);

    // 2.6x music bus trim lifts procedural groove instruments cleanly into -14..-9 dBFS
    this.musicRunGain.gain.cancelScheduledValues(now);
    this.musicRunGain.gain.setValueAtTime(0.05, now);
    this.musicRunGain.gain.linearRampToValueAtTime(2.6, now + 0.08);

    // Restore boss percussion layer if resuming mid-boss encounter
    this.bossLayerGain.gain.cancelScheduledValues(now);
    if (this.bossActive) {
      const cur = Math.max(0.0001, Math.min(1.0, this.bossLayerGain.gain.value));
      this.bossLayerGain.gain.setValueAtTime(cur, now);
      this.bossLayerGain.gain.linearRampToValueAtTime(1.0, now + BOSS_FADE_IN_SEC);
    } else {
      this.bossLayerGain.gain.setValueAtTime(0.0001, now);
    }

    this.breezeSource = src;
    this.breezeFilter = filter;
    this.lfoOsc = lfo;
    this.lfoGain = lfoGain;

    // Lookahead scheduler: schedule notes ~100 ms ahead against AudioContext.currentTime, ticking every 25 ms.
    this.nextNoteTime = now + 0.04;
    this.schedulerTick();
    this.schedulerTimerId = window.setInterval(() => this.schedulerTick(), SCHEDULER_TICK_MS);

    this.scheduleNextBirdChirp();
  }

  stopMusic() {
    this.ambientRunning = false;
    if (this.schedulerTimerId !== null) {
      window.clearInterval(this.schedulerTimerId);
      this.schedulerTimerId = null;
    }
    if (this.birdTimerId !== null) {
      window.clearTimeout(this.birdTimerId);
      this.birdTimerId = null;
    }
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.ambientGain) {
        this.ambientGain.gain.cancelScheduledValues(now);
        this.ambientGain.gain.setValueAtTime(Math.max(0.0001, this.ambientGain.gain.value), now);
        this.ambientGain.gain.linearRampToValueAtTime(0.0001, now + 0.18);
      }
      if (this.musicRunGain) {
        this.musicRunGain.gain.cancelScheduledValues(now);
        this.musicRunGain.gain.setValueAtTime(Math.max(0.0001, this.musicRunGain.gain.value), now);
        this.musicRunGain.gain.linearRampToValueAtTime(0.0001, now + 0.06);
      }
      if (this.bossLayerGain) {
        this.bossLayerGain.gain.cancelScheduledValues(now);
        this.bossLayerGain.gain.setValueAtTime(Math.max(0.0001, this.bossLayerGain.gain.value), now);
        this.bossLayerGain.gain.linearRampToValueAtTime(0.0001, now + 0.06);
      }
    }
    const oldBreeze = this.breezeSource;
    const oldFilter = this.breezeFilter;
    const oldLfo = this.lfoOsc;
    const oldLfoGain = this.lfoGain;
    try {
      // Stop after the gain fade (an instant stop clicked) and disconnect nodes so C++ Web Audio graph stays leak-free.
      const at = this.ctx ? this.ctx.currentTime + 0.6 : 0;
      if (oldBreeze) {
        oldBreeze.onended = () => {
          try {
            oldBreeze.disconnect();
            oldFilter?.disconnect();
          } catch {
            // ignore
          }
        };
        oldBreeze.stop(at);
      }
      if (oldLfo) {
        oldLfo.onended = () => {
          try {
            oldLfo.disconnect();
            oldLfoGain?.disconnect();
          } catch {
            // ignore
          }
        };
        oldLfo.stop(at);
      }
    } catch {
      // ignore
    }
    this.breezeSource = null;
    this.breezeFilter = null;
    this.lfoOsc = null;
    this.lfoGain = null;
  }

  private schedulerTick() {
    if (!this.ambientRunning || this.muted || this.forceSilent || !this.ctx || this.ctx.state !== 'running') {
      return;
    }
    const now = this.ctx.currentTime;
    // If a tab was suspended/backgrounded for >0.5 s, jump cleanly forward instead of firing a burst.
    if (this.nextNoteTime < now - 0.5) {
      this.nextNoteTime = now + 0.04;
    }
    const stepDur = STEP_DUR_SEC[this.musicStyle];
    while (this.nextNoteTime < now + LOOKAHEAD_SEC) {
      const when = this.nextNoteTime;
      const step = this.grooveStep;
      if (this.scheduledLog.length >= MAX_SCHEDULED_LOG) this.scheduledLog.shift();
      this.scheduledLog.push({
        step,
        time: when,
        ctxNow: now,
        style: this.musicStyle,
        boss: this.bossActive,
      });
      this.scheduleGrooveStep(step, when);
      this.nextNoteTime += stepDur;
      this.grooveStep = (this.grooveStep + 1) % 16;
    }
  }

  private scheduleGrooveStep(step: number, when: number) {
    if (this.musicStyle === 'carimbo') this.playCarimboStep(step, when);
    else if (this.musicStyle === 'boi') this.playBoiStep(step, when);
    else if (this.musicStyle === 'marcha') this.playMarchaStep(step, when);
    else if (this.musicStyle === 'xote') this.playXoteStep(step, when);
    else if (this.musicStyle === 'guarania') this.playGuaraniaStep(step, when);
    else if (this.musicStyle === 'samba_funk') this.playSambaFunkStep(step, when);
    else if (this.musicStyle === 'milonga_epica') this.playMilongaStep(step, when);
    else this.playBrazilianGrooveStep(step, when);

    // Schedule boss percussion layer while active or still fading out
    if (this.bossLayerGain && (this.bossActive || this.bossLayerGain.gain.value > 0.002)) {
      this.playBossLayerStep(step, when);
    }
  }

  /** Heavier surdo + caixa percussion layer routed through bossLayerGain (fades in 1 s, out 2 s). */
  private playBossLayerStep(step: number, when: number) {
    const dest = this.bossLayerGain;
    if (!dest) return;
    // Heavy surdo marcação (beats 1 & 3 + syncopated pickup on 14)
    if (step === 0) {
      this.playSubThump(118, 46, 0.22, 0.085, 0, when, dest, true);
    } else if (step === 8) {
      this.playSubThump(136, 54, 0.2, 0.075, 0, when, dest, true);
    } else if (step === 14) {
      this.playSubThump(128, 52, 0.14, 0.052, 0, when, dest, true);
    }
    // Driving caixa (snare) backbeat & ghost strokes
    if (step === 4 || step === 12) {
      this.playFilteredNoise(0.085, 2600, 1500, 'bandpass', 0.072, 1.5, 0, when, dest, true);
      this.playPluck(920, 0.032, 0.028, 0, when, dest, true);
    } else if (step === 2 || step === 6 || step === 10 || step === 14) {
      this.playFilteredNoise(0.04, 3200, 1900, 'bandpass', 0.028, 1.8, 0, when, dest, true);
    } else if (step === 7 || step === 15) {
      this.playFilteredNoise(0.05, 2900, 1700, 'bandpass', 0.038, 1.6, 0, when, dest, true);
    }
  }

  private playBrazilianGrooveStep(step: number, when: number) {
    const dest = this.musicRunGain;
    if (!dest) return;
    const solar = this.solarpunkPct / 100;
    // Classic baião syncopation (0, 3, 6, 8, 11, 14) on soft brushed shaker & warm hand-drum
    if (step === 0 || step === 6 || step === 8 || step === 14) {
      // Soft hand-drum / zabumba tap audible on phones (~195Hz warm body)
      this.playSubThump(210, 92, 0.11, 0.042 + solar * 0.02, 0, when, dest, true);
    }
    if (step % 2 === 1) {
      // Delicate ganzá / brushed shaker
      const accent = step === 3 || step === 11 ? 0.045 : 0.022;
      this.playFilteredNoise(0.04, 4200, 2600, 'bandpass', accent, 2.4, 0, when, dest, true);
    }
    if (this.musicPhase >= 2 && (step === 2 || step === 5 || step === 10)) {
      // Agogô: two-tone metallic bell call
      const hi = step === 5 ? 1320 : 990;
      this.playPluck(hi, 0.16, 0.022, 0, when, dest, true);
    }
    if (this.musicPhase >= 3) {
      if (step % 4 === 0) this.playSubThump(120, 52, 0.18, 0.05, 0, when, dest, true); // surdo marcação
      if (step === 4 || step === 12) this.playFilteredNoise(0.07, 2400, 1600, 'bandpass', 0.05, 1.6, 0, when, dest, true); // caixa
    }
    // Warm marimba / sanfona accent right from 0% Solarpunk, blooming brighter as the city recovers
    if (step === 0 || step === 10 || (solar >= 0.35 && step === 6)) {
      const octave = solar >= 0.45 ? 1.0 : 0.5;
      const note = PENTATONIC_HZ[(Math.floor(this.solarpunkPct / 12) + step) % PENTATONIC_HZ.length] * octave;
      this.playPluck(note, 0.42, 0.028 + solar * 0.02, 0, when, dest, true);
    }
  }

  /**
   * Carimbó (Pará): curimbó hand-drum on the "1" and the push before the "3", maracas on every
   * 8th, a folky banjo riff; phase 2 adds a reco-reco scrape, phase 3 a low drum on every beat.
   */
  private playCarimboStep(step: number, when: number) {
    const dest = this.musicRunGain;
    if (!dest) return;
    const solar = this.solarpunkPct / 100;
    if (step === 0 || step === 7 || step === 8 || step === 11) {
      this.playSubThump(step === 0 || step === 8 ? 170 : 230, 80, 0.12, 0.048 + solar * 0.02, 0, when, dest, true);
    }
    if (step % 2 === 0) {
      const accent = step % 4 === 2 ? 0.04 : 0.024;
      this.playFilteredNoise(0.035, 5200, 3400, 'bandpass', accent, 2.8, 0, when, dest, true);
    }
    if (step === 2 || step === 6 || step === 10 || step === 13) {
      const note = CARIMBO_HZ[(step + this.musicPhase * 2 + Math.floor(this.solarpunkPct / 20)) % CARIMBO_HZ.length];
      this.playPluck(note, 0.14, 0.02 + solar * 0.012, 0, when, dest, true);
    }
    if (this.musicPhase >= 2 && (step === 4 || step === 12)) {
      this.playFilteredNoise(0.09, 3000, 1800, 'bandpass', 0.032, 3.2, 0, when, dest, true);
    }
    if (this.musicPhase >= 3 && step % 4 === 0) this.playSubThump(110, 50, 0.16, 0.045, 0, when, dest, true);
  }

  /** Map 4: a 2/4 march — bass drum on the beat, snare on the off-beat, a fanfare that climbs with the vote. */
  private playMarchaStep(step: number, when: number) {
    const dest = this.musicRunGain;
    if (!dest) return;
    const votes = this.solarpunkPct / 100;
    if (step % 4 === 0) this.playSubThump(step % 8 === 0 ? 110 : 125, 50, 0.18, 0.05 + votes * 0.015, 0, when, dest, true);
    if (step % 4 === 2) this.playFilteredNoise(0.06, 3200, 1800, 'bandpass', 0.04, 1.6, 0, when, dest, true);
    if (step % 2 === 0) {
      const note = MARCHA_HZ[(step / 2 + this.musicPhase + Math.floor(this.solarpunkPct / 25)) % MARCHA_HZ.length];
      this.playPluck(votes > 0.6 ? note * 2 : note, 0.22, 0.018 + votes * 0.012, 0, when, dest, true);
    }
    if (this.musicPhase >= 2 && step % 8 === 6) this.playFilteredNoise(0.04, 6000, 4200, 'bandpass', 0.022, 2.4, 0, when, dest, true);
  }

  /**
   * Toada de boi-bumbá: a big marcação drum on every beat, palminhas (claps) on the off-beats and a
   * low toada melody; phase 2 adds rattles, phase 3 doubles the drum. It brightens as the forest recovers.
   */
  private playBoiStep(step: number, when: number) {
    const dest = this.musicRunGain;
    if (!dest) return;
    const forest = this.solarpunkPct / 100;
    if (step % 4 === 0) this.playSubThump(step === 0 ? 120 : 140, 55, 0.2, 0.05 + forest * 0.015, 0, when, dest, true);
    if (step % 4 === 2) this.playFilteredNoise(0.05, 2600, 1500, 'bandpass', 0.034, 2, 0, when, dest, true);
    if (step === 3 || step === 7 || step === 11 || step === 14) {
      const note = BOI_HZ[(step + this.musicPhase + Math.floor(this.solarpunkPct / 25)) % BOI_HZ.length];
      this.playPluck(forest > 0.6 ? note * 1.5 : note, 0.3, 0.02 + forest * 0.012, 0, when, dest, true);
    }
    if (this.musicPhase >= 2 && step % 2 === 1) this.playFilteredNoise(0.03, 5600, 3800, 'bandpass', 0.02, 2.6, 0, when, dest, true);
    if (this.musicPhase >= 3 && step % 4 === 2) this.playSubThump(100, 46, 0.16, 0.04, 0, when, dest, true);
  }

  /** Map 5 (Caatinga): warm northeastern Xote with zabumba bounce and triângulo shimmer. */
  private playXoteStep(step: number, when: number) {
    const dest = this.musicRunGain;
    if (!dest) return;
    const solar = this.solarpunkPct / 100;
    if (step === 0 || step === 4 || step === 8 || step === 14) {
      this.playSubThump(step === 4 ? 220 : 155, 76, 0.14, 0.046 + solar * 0.018, 0, when, dest, true);
    }
    if (step % 2 === 1) {
      this.playPluck(step % 4 === 3 ? 2180 : 1760, 0.055, 0.015 + solar * 0.008, 0, when, dest, true);
    }
    if (step === 0 || step === 6 || step === 10 || step === 12) {
      const note = XOTE_HZ[(step + this.musicPhase) % XOTE_HZ.length];
      this.playPluck(note, 0.24, 0.022 + solar * 0.015, 0, when, dest, true);
    }
    if (this.musicPhase >= 2 && (step === 2 || step === 10)) {
      this.playFilteredNoise(0.05, 4800, 3000, 'bandpass', 0.028, 2.5, 0, when, dest, true);
    }
    if (this.musicPhase >= 3 && step % 4 === 0) {
      this.playSubThump(112, 48, 0.18, 0.045, 0, when, dest, true);
    }
  }

  /** Map 6 (Pantanal): flowing Guarânia arpeggio and soft wetland hand-drums. */
  private playGuaraniaStep(step: number, when: number) {
    const dest = this.musicRunGain;
    if (!dest) return;
    const solar = this.solarpunkPct / 100;
    if (step === 0 || step === 6 || step === 12) {
      this.playSubThump(145, 68, 0.18, 0.042 + solar * 0.016, 0, when, dest, true);
    }
    if (step % 2 === 0) {
      const note = GUARANIA_HZ[(step / 2 + this.musicPhase) % GUARANIA_HZ.length];
      this.playPluck(note, 0.32, 0.02 + solar * 0.014, 0, when, dest, true);
    }
    if (this.musicPhase >= 2 && (step === 3 || step === 9 || step === 15)) {
      this.playFilteredNoise(0.04, 4600, 2900, 'bandpass', 0.024, 2.2, 0, when, dest, true);
    }
    if (this.musicPhase >= 3 && step === 8) {
      this.playSubThump(122, 54, 0.2, 0.048, 0, when, dest, true);
    }
  }

  /** Map 7 (Mata Atlântica — Porto Verde): snappy coastal Samba-Funk pulse. */
  private playSambaFunkStep(step: number, when: number) {
    const dest = this.musicRunGain;
    if (!dest) return;
    const solar = this.solarpunkPct / 100;
    if (step === 0 || step === 6 || step === 8 || step === 12) {
      this.playSubThump(step === 8 ? 140 : 118, 52, 0.13, 0.05 + solar * 0.018, 0, when, dest, true);
    }
    if (step === 4 || step === 12 || step === 15) {
      this.playFilteredNoise(0.055, 3100, 1750, 'bandpass', 0.042, 1.7, 0, when, dest, true);
    }
    if (step === 0 || step === 3 || step === 7 || step === 10 || step === 14) {
      const note = SAMBA_FUNK_HZ[(step + this.musicPhase * 2) % SAMBA_FUNK_HZ.length];
      this.playPluck(note, 0.16, 0.024 + solar * 0.014, 0, when, dest, true);
    }
    if (this.musicPhase >= 2 && (step === 2 || step === 6 || step === 11)) {
      this.playPluck(step === 6 ? 1240 : 940, 0.12, 0.02, 0, when, dest, true);
    }
  }

  /** Map 8 (Serra Geral: Cúpula 2030): grand southern Milonga Épica anthem. */
  private playMilongaStep(step: number, when: number) {
    const dest = this.musicRunGain;
    if (!dest) return;
    const solar = this.solarpunkPct / 100;
    // Classic milonga 3-3-2 highland bombo pulse
    if (step === 0 || step === 3 || step === 6 || step === 8 || step === 11 || step === 14) {
      this.playSubThump(step % 8 === 0 ? 114 : 152, 50, 0.17, 0.048 + solar * 0.02, 0, when, dest, true);
    }
    if (step % 2 === 0) {
      const note = MILONGA_HZ[(step / 2 + this.musicPhase + Math.floor(solar * 4)) % MILONGA_HZ.length];
      this.playPluck(solar > 0.65 ? note * 2 : note, 0.28, 0.024 + solar * 0.016, 0, when, dest, true);
    }
    if (this.musicPhase >= 2 && (step === 4 || step === 12)) {
      this.playFilteredNoise(0.065, 2900, 1600, 'bandpass', 0.042, 1.8, 0, when, dest, true);
    }
    if (this.musicPhase >= 3 && (step === 0 || step === 8)) {
      this.playPluck(MILONGA_HZ[4] * 2, 0.36, 0.026, 0, when, dest, true);
    }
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
    if (!this.ctx || !this.musicRunGain || this.ctx.state !== 'running') return;
    if (!this.tryReserveVoice(0.3, true)) return;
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
      g.connect(this.musicRunGain);
      osc.onended = () => {
        try {
          osc.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(start);
      osc.stop(start + 0.1);
    }
  }

  private playPluck(
    freq: number,
    duration: number,
    volume: number,
    delay = 0,
    when?: number,
    dest?: AudioNode | null,
    isMusic = false,
  ) {
    if (this.muted || this.forceSilent) return;
    if (!isMusic) this.unlock();
    const target = dest ?? this.sfxGain;
    if (!this.ctx || !target) return;
    const now = when !== undefined ? Math.max(this.ctx.currentTime, when) : this.ctx.currentTime + delay;
    const ahead = Math.max(0, now - this.ctx.currentTime);
    if (!this.tryReserveVoice(duration + ahead, isMusic)) return;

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
    g1.connect(target);
    g2.connect(target);

    osc1.onended = () => {
      try {
        osc1.disconnect();
        g1.disconnect();
      } catch {
        // ignore
      }
    };
    osc2.onended = () => {
      try {
        osc2.disconnect();
        g2.disconnect();
      } catch {
        // ignore
      }
    };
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
    when?: number,
    dest?: AudioNode | null,
    isMusic = false,
  ) {
    if (this.muted || this.forceSilent) return;
    if (!isMusic) this.unlock();
    const target = dest ?? this.sfxGain;
    if (!this.ctx || !target || !this.pinkNoiseBuffer) return;
    const now = when !== undefined ? Math.max(this.ctx.currentTime, when) : this.ctx.currentTime + delay;
    const ahead = Math.max(0, now - this.ctx.currentTime);
    if (!this.tryReserveVoice(duration + ahead, isMusic)) return;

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
    g.connect(target);
    src.onended = () => {
      try {
        src.disconnect();
        filter.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    };
    src.start(now, Math.random() * 1.2);
    src.stop(now + duration + 0.02);
  }

  private playSubThump(
    startHz: number,
    endHz: number,
    duration: number,
    volume: number,
    delay = 0,
    when?: number,
    dest?: AudioNode | null,
    isMusic = false,
  ) {
    if (this.muted || this.forceSilent) return;
    if (!isMusic) this.unlock();
    const target = dest ?? this.sfxGain;
    if (!this.ctx || !target) return;
    const now = when !== undefined ? Math.max(this.ctx.currentTime, when) : this.ctx.currentTime + delay;
    const ahead = Math.max(0, now - this.ctx.currentTime);
    if (!this.tryReserveVoice(duration + ahead, isMusic)) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(36, endHz), now + duration);

    // 2nd-harmonic triangle body so Brazilian hand-drums & kicks translate on phone and handheld speakers
    const bodyOsc = this.ctx.createOscillator();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(Math.min(1200, startHz * 2.1), now);
    bodyOsc.frequency.exponentialRampToValueAtTime(Math.max(90, endHz * 2.1), now + duration * 0.75);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(volume * 0.42, now + 0.004);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.72);

    osc.connect(g);
    bodyOsc.connect(bodyGain);
    g.connect(target);
    bodyGain.connect(target);
    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    };
    bodyOsc.onended = () => {
      try {
        bodyOsc.disconnect();
        bodyGain.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(now);
    bodyOsc.start(now);
    osc.stop(now + duration + 0.02);
    bodyOsc.stop(now + duration + 0.02);
  }

  /** Phone-speaker-audible mid-range transient click (600–2,000 Hz) */
  private playMidTransient(hz: number, volume: number, delay = 0) {
    this.playPluck(hz, 0.042, volume, delay);
  }

  playUiClick() {
    const now = performance.now();
    if (now - this.lastUiClickAt < 65) return;
    this.lastUiClickAt = now;
    this.playPluck(740 + Math.random() * 55, 0.065, 0.13);
  }

  playShot() {
    const now = performance.now();
    if (now - this.lastShotAt < 135) return;
    this.lastShotAt = now;
    const jitter = 0.92 + Math.random() * 0.16;
    this.playFilteredNoise(0.065, 2100 * jitter, 820 * jitter, 'bandpass', 0.12, 1.8);
    this.playMidTransient(580 * jitter, 0.075);
  }

  playHit() {
    const now = performance.now();
    if (now - this.lastHitAt < 75) return;
    this.lastHitAt = now;
    const jitter = 0.9 + Math.random() * 0.2;
    this.playSubThump(195 * jitter, 78 * jitter, 0.075, 0.14);
    // Crisp woody 900Hz knock so hits read clearly on phone & handheld speakers
    this.playMidTransient(880 * jitter, 0.095);
  }

  playRicochet() {
    const now = performance.now();
    if (now - this.lastRicochetAt < 110) return;
    this.lastRicochetAt = now;
    this.playPluck(1040 + Math.random() * 180, 0.085, 0.11);
  }

  playShatter() {
    this.playSubThump(165, 56, 0.16, 0.18);
    this.playFilteredNoise(0.16, 2200, 620, 'bandpass', 0.22, 0.9);
    this.playMidTransient(1180, 0.1, 0.01);
    this.playMidTransient(740, 0.085, 0.045);
  }

  playExplosion() {
    const now = performance.now();
    if (now - this.lastExplosionAt < 120) return;
    this.lastExplosionAt = now;
    this.playSubThump(155, 48, 0.24, 0.22);
    this.playFilteredNoise(0.22, 1450, 320, 'bandpass', 0.22, 0.85);
    this.playMidTransient(680, 0.11);
  }

  playEnemyDefeat() {
    const now = performance.now();
    if (now - this.lastDefeatAt < 65) return;
    this.lastDefeatAt = now;
    this.playSubThump(220, 96, 0.085, 0.13);
    this.playMidTransient(640 + Math.random() * 90, 0.085);
  }

  playPlayerHurt() {
    this.playSubThump(160, 52, 0.22, 0.24);
    this.playFilteredNoise(0.15, 1100, 260, 'bandpass', 0.22, 1.0);
    this.playMidTransient(460, 0.12);
  }

  playDash() {
    this.playFilteredNoise(0.16, 750, 2400, 'bandpass', 0.18, 1.8);
    this.playMidTransient(640, 0.085);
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
    this.playPluck(PENTATONIC_HZ[this.xpStreakIdx], 0.12, 0.11);
  }

  playGratitudeBurst() {
    const chord = [523.25, 659.25, 783.99, 987.77, 1174.66];
    chord.forEach((n, idx) => {
      this.playPluck(n, 0.34, 0.14, idx * 0.052);
    });
  }

  playBuyHeal() {
    this.playPluck(440, 0.24, 0.14, 0);
    this.playPluck(554.37, 0.26, 0.14, 0.06);
    this.playPluck(659.25, 0.32, 0.15, 0.12);
  }

  playHireAlly() {
    this.playPluck(392.0, 0.22, 0.13, 0);
    this.playPluck(587.33, 0.26, 0.14, 0.075);
  }

  playLawPassed() {
    const chord = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99];
    chord.forEach((n, idx) => {
      this.playPluck(n, 0.6, 0.13, idx * 0.046);
    });
  }

  playLevelUp() {
    this.playPluck(440.0, 0.2, 0.14, 0);
    this.playPluck(587.33, 0.22, 0.145, 0.065);
    this.playPluck(880.0, 0.34, 0.16, 0.13);
  }

  playMutirao() {
    const chord = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((n, idx) => this.playPluck(n, 0.48, 0.14, idx * 0.035));
    this.playFilteredNoise(0.28, 1200, 2800, 'bandpass', 0.16, 1.2);
  }

  /** Hazard alerts, each with its own sound so players learn them: the tide, a plane, a flipped caucus. */
  playAlert(kind: 'tide' | 'plane' | 'flip') {
    if (kind === 'tide') {
      this.playFilteredNoise(0.7, 400, 1400, 'lowpass', 0.12, 1.1);
      this.playSubThump(90, 45, 0.5, 0.22, 0);
    } else if (kind === 'plane') {
      [880, 740, 622].forEach((n, i) => this.playPluck(n, 0.18, 0.1, i * 0.12));
      this.playFilteredNoise(0.5, 1800, 600, 'bandpass', 0.08, 1.4);
    } else {
      this.playPluck(466.16, 0.25, 0.11, 0);
      this.playPluck(440.0, 0.3, 0.11, 0.14);
      this.playMidTransient(300, 0.12, 0.05);
    }
  }

  playBossWarning() {
    this.playSubThump(145, 58, 0.36, 0.24, 0);
    this.playMidTransient(380, 0.14, 0);
    this.playSubThump(130, 50, 0.42, 0.24, 0.4);
    this.playMidTransient(320, 0.14, 0.4);
  }

  /** Subtle rising telegraph tell (220 -> 440 Hz) so off-center sniper/boss windups have an audio cue. */
  playTelegraphWarn() {
    if (this.muted || this.forceSilent) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.18);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.1, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /** Deep sub-drop + crystalline chime burst for Act I Impacto Cívico slam. */
  playCivicSlam() {
    this.playSubThump(140, 38, 0.34, 0.24, 0);
    this.playFilteredNoise(0.18, 900, 2200, 'bandpass', 0.14, 1.3);
    this.playPluck(523.25, 0.28, 0.13, 0.03);
    this.playPluck(783.99, 0.32, 0.14, 0.07);
  }

  /** Shimmering high-Q resonant beam sweep for Act I Lança Clara. */
  playLanceBeam() {
    if (this.muted || this.forceSilent) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(2350, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.24);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.15, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    };
    osc.start(now);
    osc.stop(now + 0.26);
    this.playFilteredNoise(0.14, 1800, 3600, 'bandpass', 0.09, 2.4);
  }

  /** Ultra-quiet biome surface footstep / ladder rung tap. */
  playFootstep(surface: 'stone' | 'wood' | 'ash' | 'marble' | 'ladder' = 'stone') {
    if (this.muted || this.forceSilent) return;
    this.unlock();
    if (!this.ctx || !this.sfxGain) return;
    const freqMap = { stone: 620, wood: 480, ash: 1400, marble: 920, ladder: 540 } as const;
    const vol = surface === 'ladder' ? 0.065 : 0.032;
    this.playFilteredNoise(0.045, freqMap[surface], freqMap[surface] * 1.4, 'bandpass', vol, 2.2);
  }

  /** Live post-master waveform RMS & peak level (0..1) for audio output verification. */
  getOutputLevel(): { rms: number; peak: number } {
    if (!this.analyser || !this.analyserBuf || !this.ctx || this.ctx.state !== 'running') {
      return { rms: 0, peak: 0 };
    }
    this.analyser.getFloatTimeDomainData(this.analyserBuf);
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < this.analyserBuf.length; i++) {
      const v = Math.abs(this.analyserBuf[i]);
      sumSq += v * v;
      if (v > peak) peak = v;
    }
    return {
      rms: Math.sqrt(sumSq / this.analyserBuf.length),
      peak,
    };
  }

  /** Read-only scheduler & bus telemetry for automated verification. */
  getDebugStats() {
    const level = this.getOutputLevel();
    return {
      ctxState: this.ctx?.state ?? 'none',
      currentTime: this.ctx?.currentTime ?? 0,
      ambientRunning: this.ambientRunning,
      musicStyle: this.musicStyle,
      stepDurationSec: STEP_DUR_SEC[this.musicStyle],
      lookaheadSec: LOOKAHEAD_SEC,
      schedulerTickMs: SCHEDULER_TICK_MS,
      bossActive: this.bossActive,
      bossLayerGain: this.bossLayerGain?.gain.value ?? 0,
      musicRunGain: this.musicRunGain?.gain.value ?? 0,
      musicGain: this.musicGain?.gain.value ?? 0,
      sfxGain: this.sfxGain?.gain.value ?? 0,
      masterGain: this.masterGain?.gain.value ?? 0,
      musicVolumePct: this.musicVolumePct,
      sfxVolumePct: this.sfxVolumePct,
      muted: this.muted,
      forceSilent: this.forceSilent,
      rmsLevel: level.rms,
      peakLevel: level.peak,
      scheduledCount: this.scheduledLog.length,
      scheduledSteps: [...this.scheduledLog],
    };
  }

  resetDebugLog() {
    this.scheduledLog = [];
  }
}

export const soundEngine = new SoundEngine();

if (import.meta.env?.DEV && typeof window !== 'undefined') {
  Object.assign(window, { __soundEngine: soundEngine });
}
