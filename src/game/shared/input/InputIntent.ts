/**
 * Pure, Phaser-free unified input intent, stick response curve, and 130 ms ActionBuffer.
 * Shared across both Act I (ExpeditionScene) and Act II (ArenaScene).
 */

export type ActionId =
  | 'dash'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'heal'
  | 'ally'
  | 'law'
  | 'mutirao'
  | 'map'
  | 'pause';

export type InputDevice = 'touch' | 'keyboard' | 'gamepad';

export interface AimIntent {
  /** Normalized aim direction in world space. */
  x: number;
  y: number;
  /** Optional world-space point (present when source === 'mouse'). */
  worldX?: number;
  worldY?: number;
  source: 'mouse' | 'stick' | 'move';
}

export interface InputIntent {
  move: { x: number; y: number; mag: number };
  aim: AimIntent | null;
  device: InputDevice;
}

export const DEFAULT_BUFFER_WINDOW_MS = 160;
export const DEFAULT_STICK_DEADZONE = 0.08;
export const DEFAULT_STICK_CURVE = 0.85;
export const DEFAULT_JOYSTICK_CSS_RADIUS = 56;

/**
 * Applies radial deadzone and power response curve (`t^0.85`) to an analog stick or touch joystick vector.
 */
export function applyStickCurve(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = DEFAULT_STICK_DEADZONE,
  curve = DEFAULT_STICK_CURVE,
): { x: number; y: number; mag: number } {
  if (maxRadius <= 0) return { x: 0, y: 0, mag: 0 };
  const dist = Math.hypot(dx, dy);
  const norm = Math.min(1, dist / maxRadius);
  if (norm <= deadzone || dist <= 1e-6) {
    return { x: 0, y: 0, mag: 0 };
  }
  const scaled = (norm - deadzone) / (1 - deadzone);
  const mag = Math.pow(Math.max(0, Math.min(1, scaled)), curve);
  return {
    x: (dx / dist) * mag,
    y: (dy / dist) * mag,
    mag,
  };
}

/**
 * Time-windowed input buffer so pressing Dash or a Skill up to `130 ms` before cooldown/recovery ends
 * fires reliably on the first available frame instead of being dropped.
 */
export class ActionBuffer {
  private readonly pressedAt = new Map<ActionId, number>();

  press(action: ActionId, nowMs: number): void {
    this.pressedAt.set(action, nowMs);
  }

  hasPending(action: ActionId, nowMs: number, windowMs = DEFAULT_BUFFER_WINDOW_MS): boolean {
    const t = this.pressedAt.get(action);
    if (t === undefined) return false;
    if (nowMs - t > windowMs) {
      this.pressedAt.delete(action);
      return false;
    }
    return true;
  }

  /**
   * Attempts to fire `action` if it was pressed within `windowMs`.
   * Clears the buffered press when `tryFire()` returns `true` or when the buffer expires.
   */
  consume(
    action: ActionId,
    nowMs: number,
    tryFire: () => boolean,
    windowMs = DEFAULT_BUFFER_WINDOW_MS,
  ): boolean {
    const t = this.pressedAt.get(action);
    if (t === undefined) return false;
    if (nowMs - t > windowMs) {
      this.pressedAt.delete(action);
      return false;
    }
    if (tryFire()) {
      this.pressedAt.delete(action);
      return true;
    }
    return false;
  }

  clear(): void {
    this.pressedAt.clear();
  }
}
