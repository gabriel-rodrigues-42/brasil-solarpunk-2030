export type HapticPattern = 'tap' | 'hit' | 'dash' | 'crit' | 'shatter' | 'gratitude' | 'hurt' | 'law' | 'boss';

const PRIORITY: Record<HapticPattern, number> = {
  tap: 1,
  hit: 2,
  dash: 3,
  crit: 4,
  shatter: 5,
  gratitude: 6,
  hurt: 7,
  law: 8,
  boss: 9,
};

const VIBRATE_PATTERNS: Record<HapticPattern, number | number[]> = {
  tap: 8,
  hit: 10,
  dash: [12, 16, 18],
  crit: [16, 18, 22],
  shatter: [20, 16, 16],
  gratitude: [14, 24, 18, 24, 28],
  hurt: [42, 24, 48],
  law: [24, 32, 32, 32, 48],
  boss: [55, 36, 55, 36, 72],
};

interface DualRumbleProfile {
  duration: number;
  weakMagnitude: number;
  strongMagnitude: number;
}

/** Tuned for SteamOS handhelds (Lenovo Legion Go S / Steam Deck) and Xbox/DualSense controllers. */
const GAMEPAD_RUMBLE: Record<HapticPattern, DualRumbleProfile> = {
  tap: { duration: 22, weakMagnitude: 0.14, strongMagnitude: 0.0 },
  hit: { duration: 38, weakMagnitude: 0.26, strongMagnitude: 0.12 },
  dash: { duration: 64, weakMagnitude: 0.36, strongMagnitude: 0.18 },
  crit: { duration: 86, weakMagnitude: 0.56, strongMagnitude: 0.36 },
  shatter: { duration: 96, weakMagnitude: 0.52, strongMagnitude: 0.46 },
  gratitude: { duration: 120, weakMagnitude: 0.45, strongMagnitude: 0.24 },
  hurt: { duration: 185, weakMagnitude: 0.72, strongMagnitude: 0.88 },
  law: { duration: 155, weakMagnitude: 0.58, strongMagnitude: 0.48 },
  boss: { duration: 260, weakMagnitude: 0.85, strongMagnitude: 0.95 },
};

interface GamepadVibrationActuatorLike {
  playEffect?: (
    type: string,
    params: {
      startDelay?: number;
      duration: number;
      weakMagnitude: number;
      strongMagnitude: number;
    },
  ) => Promise<unknown> | void;
  pulse?: (value: number, duration: number) => Promise<unknown> | void;
}

function patternDurationMs(p: number | number[]): number {
  return typeof p === 'number' ? p : p.reduce((a, b) => a + b, 0);
}

class HapticsEngine {
  private enabled = true;
  private activePriority = 0;
  private activeUntil = 0;
  private lastByKind: Partial<Record<HapticPattern, number>> = {};
  private lastIosTick = 0;
  private iosSwitchLabel: HTMLLabelElement | null = null;
  private isIOS =
    typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  private ensureIosSwitch() {
    if (this.iosSwitchLabel || typeof document === 'undefined') return;
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.position = 'fixed';
    label.style.opacity = '0';
    label.style.pointerEvents = 'none';
    label.style.width = '1px';
    label.style.height = '1px';
    label.style.overflow = 'hidden';
    label.style.left = '-9999px';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.body.appendChild(label);
    this.iosSwitchLabel = label;
  }

  trigger(pattern: HapticPattern) {
    if (!this.enabled) return;

    const now = performance.now();
    const prio = PRIORITY[pattern];

    // Never let a lower-priority vibration interrupt a higher-priority pattern in progress
    if (now < this.activeUntil && prio < this.activePriority) {
      return;
    }

    // Per-kind cooldowns so dense swarms never turn Android into a non-stop buzz
    const minCooldown = pattern === 'hit' ? 120 : pattern === 'crit' ? 140 : pattern === 'tap' ? 45 : 60;
    const prev = this.lastByKind[pattern] ?? 0;
    if (now - prev < minCooldown) return;

    this.lastByKind[pattern] = now;
    this.activePriority = prio;
    this.activeUntil = now + patternDurationMs(VIBRATE_PATTERNS[pattern]);

    const rumbledPad = this.triggerGamepadRumble(pattern);

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(VIBRATE_PATTERNS[pattern]);
        if (rumbledPad) return;
        return;
      } catch {
        // ignore
      }
    }

    if (rumbledPad) return;

    // iOS 18+ switch haptic fallback (rate-limited to >=150ms so clicks stay crisp)
    if (this.isIOS && now - this.lastIosTick >= 150) {
      this.lastIosTick = now;
      try {
        this.ensureIosSwitch();
        this.iosSwitchLabel?.click();
      } catch {
        // ignore
      }
    }
  }

  private triggerGamepadRumble(pattern: HapticPattern): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return false;
    }
    let pads: (Gamepad | null)[];
    try {
      pads = navigator.getGamepads();
    } catch {
      return false;
    }
    if (!pads) return false;

    const spec = GAMEPAD_RUMBLE[pattern];
    let triggered = false;
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i] as
        | (Gamepad & {
            vibrationActuator?: GamepadVibrationActuatorLike;
            hapticActuators?: GamepadVibrationActuatorLike[];
          })
        | null;
      if (!pad || !pad.connected) continue;
      const actuator = pad.vibrationActuator ?? pad.hapticActuators?.[0];
      if (!actuator) continue;
      try {
        if (typeof actuator.playEffect === 'function') {
          void Promise.resolve(
            actuator.playEffect('dual-rumble', {
              startDelay: 0,
              duration: spec.duration,
              weakMagnitude: spec.weakMagnitude,
              strongMagnitude: spec.strongMagnitude,
            }),
          ).catch(() => {});
          triggered = true;
        } else if (typeof actuator.pulse === 'function') {
          void Promise.resolve(actuator.pulse(Math.max(spec.weakMagnitude, spec.strongMagnitude), spec.duration)).catch(
            () => {},
          );
          triggered = true;
        }
      } catch {
        // ignore unsupported controller drivers
      }
    }
    return triggered;
  }
}

export const haptics = new HapticsEngine();
