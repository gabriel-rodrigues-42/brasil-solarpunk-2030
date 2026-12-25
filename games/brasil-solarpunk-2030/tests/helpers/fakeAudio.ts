/**
 * Just enough of the Web Audio API to drive the music code in Node. It mirrors the real API's
 * failure modes that matter for a scheduler: non-finite values throw, exponential ramps to <= 0
 * throw, and negative start/stop times throw — so a bug that would crash a browser fails the test.
 */

export interface ScheduledNote {
  type: string;
  when: number;
  /** Oscillator frequency (Hz) at start, if the source is an oscillator. */
  hz?: number;
}

function assertFinite(v: number, what: string) {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new TypeError(`${what}: non-finite value ${v}`);
}

function fakeParam(name: string, initial = 0) {
  let value = initial;
  return {
    get value() {
      return value;
    },
    set value(v: number) {
      assertFinite(v, `${name}.value`);
      value = v;
    },
    setValueAtTime(v: number, t: number) {
      assertFinite(v, `${name}.setValueAtTime`);
      assertFinite(t, `${name}.setValueAtTime time`);
      value = v;
      return this;
    },
    linearRampToValueAtTime(v: number, t: number) {
      assertFinite(v, `${name}.linearRamp`);
      assertFinite(t, `${name}.linearRamp time`);
      return this;
    },
    exponentialRampToValueAtTime(v: number, t: number) {
      assertFinite(v, `${name}.exponentialRamp`);
      assertFinite(t, `${name}.exponentialRamp time`);
      if (v <= 0) throw new RangeError(`${name}.exponentialRamp to ${v} (must be > 0)`);
      return this;
    },
    setTargetAtTime(v: number, t: number, c: number) {
      assertFinite(v, `${name}.setTargetAtTime`);
      assertFinite(t, `${name}.setTargetAtTime time`);
      assertFinite(c, `${name}.setTargetAtTime constant`);
      return this;
    },
    cancelScheduledValues() {
      return this;
    },
  };
}

export function createFakeAudioContext(sampleRate = 48_000) {
  const notes: ScheduledNote[] = [];
  let nodes = 0;

  const node = (type: string) => {
    nodes++;
    const n = {
      type: '' as string,
      buffer: null as unknown,
      loop: false,
      onended: null as null | (() => void),
      frequency: fakeParam(`${type}.frequency`, 440),
      detune: fakeParam(`${type}.detune`),
      gain: fakeParam(`${type}.gain`, 1),
      Q: fakeParam(`${type}.Q`, 1),
      pan: fakeParam(`${type}.pan`),
      playbackRate: fakeParam(`${type}.playbackRate`, 1),
      connect: <T>(dest: T) => dest,
      disconnect() {},
      start(t = 0) {
        assertFinite(t, `${type}.start`);
        if (t < 0) throw new RangeError(`${type}.start(${t})`);
        notes.push({ type, when: t, hz: type === 'oscillator' ? n.frequency.value : undefined });
      },
      stop(t = 0) {
        assertFinite(t, `${type}.stop`);
        if (t < 0) throw new RangeError(`${type}.stop(${t})`);
      },
    };
    return n;
  };

  const ctx = {
    sampleRate,
    currentTime: 0,
    createGain: () => node('gain'),
    createOscillator: () => node('oscillator'),
    createBiquadFilter: () => node('biquad'),
    createBufferSource: () => node('bufferSource'),
    createStereoPanner: () => node('panner'),
    createConvolver: () => node('convolver'),
    createWaveShaper: () => node('shaper'),
    createDelay: () => node('delay'),
    createBuffer: (channels: number, length: number, rate: number) => ({
      numberOfChannels: channels,
      length,
      sampleRate: rate,
      getChannelData: () => new Float32Array(length),
    }),
  };

  return {
    /** Typed as the real thing so it can be handed to production code. */
    ctx: ctx as unknown as BaseAudioContext,
    notes,
    nodeCount: () => nodes,
  };
}
