import { MusicComposer } from './music/composer';
import { makeImpulse, makeWhiteNoise } from './music/instruments';
import { SONGS } from './music/songs';

/**
 * Studio-grade Warm Brazilian Solarpunk Audio Engine.
 * - Soundtrack: hand-written per-map songs (src/services/music) arranged live by MusicComposer —
 *   chords, bass, comping, melody, reverb; Solarpunk % opens a low-pass so the city's music blooms.
 * - Phone-speaker audible: every impact layers a 600–2,000 Hz crisp wood/click transient above the sub-thump.
 * - Sample-accurate Web Audio lookahead scheduler (100 ms lookahead, 25 ms tick) so grooves never drift or stutter.
 * - Dynamic boss percussion layer (surdo + caixa) that fades in over ~1 s while a boss or arena lock is active and out over ~2 s after.
 * - Separate Music and Effects volume buses (0–100%) behind a master mute gate.
 * - Strict voice caps + per-cue cooldowns to prevent compressor pumping & CPU spikes.
 * - Hard ?mute=1 / ?silent=1 lock never creates an AudioContext.
 */

/** XP pickup chime climbs this pentatonic run. */
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export type MusicStyle = 'baiao' | 'carimbo' | 'boi' | 'marcha' | 'xote' | 'guarania' | 'samba_funk' | 'milonga_epica';

const STEP_DUR_SEC = Object.fromEntries(Object.entries(SONGS).map(([k, v]) => [k, v.stepSec])) as Record<
  MusicStyle,
  number
>;

const LOOKAHEAD_SEC = 0.1;
const SCHEDULER_TICK_MS = 25;
const BOSS_FADE_IN_SEC = 1.0;
const BOSS_FADE_OUT_SEC = 2.0;
const MAX_CONCURRENT_SFX_VOICES = 24;
const MAX_CONCURRENT_MUSIC_VOICES = 56;
const MAX_SCHEDULED_LOG = 800;

/**
 * 1-sample silent PCM WAV data-URI used once on first user gesture to switch iOS Safari's
 * media session out of SoloAmbient (muted by hardware Silent switch) into Playback.
 */
const SILENT_WAV_DATA_URI = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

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
  private composer: MusicComposer | null = null;
  /** Low-pass on the soundtrack: closed (muffled) in a polluted city, opens as it recovers. */
  private musicTone: BiquadFilterNode | null = null;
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
      // Older WebKit returns undefined instead of a Promise.
      if (p !== undefined && typeof p.then === 'function') {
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
      this.masterGain.gain.linearRampToValueAtTime(muted || this.forceSilent ? 0.0001 : 0.92, now + 0.05);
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
    if (style === this.musicStyle) return;
    this.musicStyle = style;
    this.composer?.setSong(SONGS[style]);
  }

  private musicToneHz(): number {
    return 1600 + Math.pow(this.solarpunkPct / 100, 1.3) * 10400;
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
    if (this.musicTone && this.ctx) {
      this.musicTone.frequency.setTargetAtTime(this.musicToneHz(), this.ctx.currentTime, 0.8);
    }
    if (this.breezeFilter && this.ctx) {
      const targetFreq = 320 + (this.solarpunkPct / 100) * 560;
      this.breezeFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.4);
    }
  }

  private tryReserveVoice(durationSec: number, isMusic = false): boolean {
    if (isMusic) {
      if (this.activeMusicVoices >= MAX_CONCURRENT_MUSIC_VOICES) return false;
      this.activeMusicVoices++;
      window.setTimeout(
        () => {
          this.activeMusicVoices = Math.max(0, this.activeMusicVoices - 1);
        },
        Math.ceil((durationSec + 0.04) * 1000),
      );
      return true;
    }
    if (this.activeSfxVoices >= MAX_CONCURRENT_SFX_VOICES) return false;
    this.activeSfxVoices++;
    window.setTimeout(
      () => {
        this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
      },
      Math.ceil((durationSec + 0.04) * 1000),
    );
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
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

      // Soundtrack chain: composer → (dry + hall reverb) → tone low-pass → run gain.
      this.musicTone = this.ctx.createBiquadFilter();
      this.musicTone.type = 'lowpass';
      this.musicTone.Q.value = 0.5;
      this.musicTone.frequency.value = this.musicToneHz();
      this.musicTone.connect(this.musicRunGain);
      const composerOut = this.ctx.createGain();
      composerOut.gain.value = 0.17;
      composerOut.connect(this.musicTone);
      const reverbSend = this.ctx.createGain();
      reverbSend.gain.value = 1;
      const convolver = this.ctx.createConvolver();
      convolver.buffer = makeImpulse(this.ctx, 1.7, 3.4);
      const reverbWet = this.ctx.createGain();
      reverbWet.gain.value = 0.05;
      reverbSend.connect(convolver);
      convolver.connect(reverbWet);
      reverbWet.connect(this.musicTone);
      const ctxRef = this.ctx;
      this.composer = new MusicComposer(
        {
          ctx: ctxRef,
          out: composerOut,
          send: reverbSend,
          noise: makeWhiteNoise(ctxRef),
          reserve: (d) => this.tryReserveVoice(d + LOOKAHEAD_SEC, true),
        },
        SONGS[this.musicStyle],
      );

      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 2.5);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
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
            this.ambientGain.gain.linearRampToValueAtTime(0.12, now + 0.5);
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
    this.composer?.reset();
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
    this.ambientGain.gain.linearRampToValueAtTime(0.12, now + 0.8);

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
    this.composer?.step(step, when, {
      phase: this.musicPhase,
      solar: this.solarpunkPct / 100,
      boss: this.bossActive,
    });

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
