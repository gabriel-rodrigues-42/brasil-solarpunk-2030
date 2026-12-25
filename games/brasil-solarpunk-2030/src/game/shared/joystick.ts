import Phaser from 'phaser';
import { soundEngine } from '../../services/audio';
import { getRenderDpr } from '../createGame';
import { DEFAULT_TARGET_WORLD_HEIGHT } from './camera';
import {
  applyStickCurve,
  DEFAULT_JOYSTICK_CSS_RADIUS,
  type ActionId,
  type AimIntent,
  type InputDevice,
  type InputIntent,
} from './input/InputIntent';
import { HUD_PREFS_EVENT, TOUCH_CLUSTER_ATTR, readHudPrefs, type HudPrefs } from './input/hudPrefs';

export interface MovementVector {
  x: number;
  y: number;
}

export interface SharedInputOptions {
  /** Optional callback invoked on rising-edge gamepad buttons or desktop mouse skill clicks. */
  onAction?: (action: ActionId, source: 'mouse' | 'gamepad') => void;
  /** Enable LMB (skill1) / RMB (skill2) bindings when playing on desktop (Act I Expedition). */
  enableMouseSkills?: boolean;
  /** Render a subtle desktop aim reticle while mouse aiming is active. */
  showMouseReticle?: boolean;
}

/**
 * Unified dual-first input controller shared by BOTH Act I (ExpeditionScene) and Act II (ArenaScene):
 * - Floating touch joystick strictly gated to `pointerType === 'touch'`, consistent 56 CSS px radius,
 *   8% deadzone, `t^0.85` curve, and dynamic drag origin for instant thumb reversals.
 * - Desktop WASD / Arrows + explicit mouse cursor aim (never hijacks the touch joystick!).
 * - Standard Gamepad API polling (Left stick move, Right stick aim, A/X/Y/B/LB/Start buttons).
 */
export class SharedInputController {
  private joyGfx: Phaser.GameObjects.Graphics;
  private reticleGfx: Phaser.GameObjects.Graphics;
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyCurX = 0;
  private joyCurY = 0;
  private joyVecX = 0;
  private joyVecY = 0;

  private lastDevice: InputDevice = 'keyboard';
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private lastMouseMoveMs = -99999;
  private hasMouseMoved = false;

  private gamepadPrevButtons: boolean[] = [];
  private gamepadAimX = 0;
  private gamepadAimY = 0;

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };

  private onPointerDown: (p: Phaser.Input.Pointer) => void;
  private onPointerMove: (p: Phaser.Input.Pointer) => void;
  private onPointerUp: (p: Phaser.Input.Pointer) => void;
  private onContextMenu: ((ev: MouseEvent) => void) | null = null;
  private hudPrefs: HudPrefs = readHudPrefs();
  private readonly onHudPrefs = () => {
    this.hudPrefs = readHudPrefs();
  };
  private readonly onWindowBlur = () => this.reset();
  private readonly onVisibility = () => {
    if (typeof document !== 'undefined' && document.hidden) this.reset();
  };

  private readonly scene: Phaser.Scene;
  private readonly isActive: () => boolean;
  private readonly options: SharedInputOptions;

  constructor(
    scene: Phaser.Scene,
    isActive: () => boolean,
    _targetWorldHeight = DEFAULT_TARGET_WORLD_HEIGHT,
    options: SharedInputOptions = {},
  ) {
    this.scene = scene;
    this.isActive = isActive;
    this.options = options;
    this.joyGfx = scene.add.graphics().setDepth(95);
    this.reticleGfx = scene.add.graphics().setDepth(94);

    if (scene.input.keyboard) {
      this.cursors = scene.input.keyboard.createCursorKeys();
      this.wasd = {
        W: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
    }

    if (this.options.enableMouseSkills && scene.game.canvas) {
      this.onContextMenu = (ev: MouseEvent) => {
        if (this.isActive()) ev.preventDefault();
      };
      scene.game.canvas.addEventListener('contextmenu', this.onContextMenu);
    }

    this.onPointerDown = (pointer: Phaser.Input.Pointer) => {
      soundEngine.unlock();
      if (!this.isActive()) return;

      if (this.isTouchPointer(pointer)) {
        this.lastDevice = 'touch';
        if (this.joyPointerId !== null) return;
        // Movement half only (left for right-handed players, right for left-handed) and never under
        // the skill/DASH cluster: a thumb that just misses DASH must not hijack the stick.
        if (!this.isInMovementZone(pointer)) return;
        this.joyPointerId = pointer.id;
        this.joyOriginX = pointer.x;
        this.joyOriginY = pointer.y;
        this.joyCurX = pointer.x;
        this.joyCurY = pointer.y;
        this.joyVecX = 0;
        this.joyVecY = 0;
        return;
      }

      // Desktop mouse pointer: NEVER hijack the floating touch joystick!
      this.lastDevice = 'keyboard';
      this.mouseScreenX = pointer.x;
      this.mouseScreenY = pointer.y;
      this.hasMouseMoved = true;
      this.lastMouseMoveMs = this.scene.time.now;

      if (this.options.enableMouseSkills && this.options.onAction) {
        if (pointer.rightButtonDown()) {
          this.options.onAction('skill2', 'mouse');
        } else if (pointer.leftButtonDown()) {
          this.options.onAction('skill1', 'mouse');
        }
      }
    };

    this.onPointerMove = (pointer: Phaser.Input.Pointer) => {
      if (this.isTouchPointer(pointer)) {
        if (pointer.id !== this.joyPointerId) return;
        if (!this.isActive()) {
          this.reset();
          return;
        }
        this.lastDevice = 'touch';
        const maxR = this.getJoystickScreenRadius();
        let dx = pointer.x - this.joyOriginX;
        let dy = pointer.y - this.joyOriginY;
        const dist = Math.hypot(dx, dy);

        // Dynamic drag origin: if thumb overshoots maxR, pull origin smoothly behind thumb for instant reversals!
        if (dist > maxR && dist > 1e-6) {
          const overshoot = dist - maxR;
          this.joyOriginX += (dx / dist) * overshoot;
          this.joyOriginY += (dy / dist) * overshoot;
          dx = pointer.x - this.joyOriginX;
          dy = pointer.y - this.joyOriginY;
        }

        this.joyCurX = pointer.x;
        this.joyCurY = pointer.y;
        const curved = applyStickCurve(dx, dy, maxR);
        this.joyVecX = curved.x;
        this.joyVecY = curved.y;
        this.drawJoystick();
        return;
      }

      // Desktop mouse movement updates aim reticle
      this.mouseScreenX = pointer.x;
      this.mouseScreenY = pointer.y;
      this.hasMouseMoved = true;
      this.lastMouseMoveMs = this.scene.time.now;
      if (this.lastDevice === 'touch') this.lastDevice = 'keyboard';
    };

    this.onPointerUp = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joyPointerId) return;
      this.reset();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(HUD_PREFS_EVENT, this.onHudPrefs);
      window.addEventListener('blur', this.onWindowBlur);
      document.addEventListener('visibilitychange', this.onVisibility);
    }

    scene.input.on('pointerdown', this.onPointerDown);
    scene.input.on('pointermove', this.onPointerMove);
    scene.input.on('pointerup', this.onPointerUp);
    scene.input.on('pointerupoutside', this.onPointerUp);
  }

  private isTouchPointer(pointer: Phaser.Input.Pointer): boolean {
    const ev = pointer.event as PointerEvent | TouchEvent | MouseEvent | undefined;
    if (ev && 'pointerType' in ev) {
      return ev.pointerType === 'touch' || ev.pointerType === 'pen';
    }
    if (ev && 'touches' in ev) {
      return true;
    }
    return Boolean(pointer.wasTouch);
  }

  /** CSS-pixel position of a Phaser pointer (canvas pixels are CSS px × render DPR). */
  private pointerClientPos(pointer: Phaser.Input.Pointer): { x: number; y: number; rect: DOMRect } | null {
    const canvas = this.scene.game.canvas;
    if (!canvas || typeof canvas.getBoundingClientRect !== 'function') return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || canvas.width <= 0 || canvas.height <= 0) return null;
    return {
      x: rect.left + (pointer.x * rect.width) / canvas.width,
      y: rect.top + (pointer.y * rect.height) / canvas.height,
      rect,
    };
  }

  /** Touch joystick zone: the movement half of the screen, minus the action cluster (with a small pad). */
  isInMovementZone(pointer: Phaser.Input.Pointer): boolean {
    const pos = this.pointerClientPos(pointer);
    if (!pos) return true;
    const midX = pos.rect.left + pos.rect.width / 2;
    if (this.hudPrefs.hand === 'left' ? pos.x < midX : pos.x > midX) return false;
    if (typeof document !== 'undefined') {
      const cluster = document.querySelector(`[${TOUCH_CLUSTER_ATTR}]`);
      if (cluster) {
        const c = cluster.getBoundingClientRect();
        const pad = 12;
        if (pos.x >= c.left - pad && pos.x <= c.right + pad && pos.y >= c.top - pad && pos.y <= c.bottom + pad) {
          return false;
        }
      }
    }
    return true;
  }

  /** 56 CSS px joystick radius × the player's HUD scale, in canvas pixel coordinates (both acts). */
  getJoystickScreenRadius(): number {
    return DEFAULT_JOYSTICK_CSS_RADIUS * this.hudPrefs.scale * getRenderDpr();
  }

  private drawJoystick(): void {
    this.joyGfx.clear();
    if (this.joyPointerId === null || !this.isActive()) return;
    const cam = this.scene.cameras?.main;
    if (!cam) return;
    const orig = cam.getWorldPoint(this.joyOriginX, this.joyOriginY);
    const cur = cam.getWorldPoint(this.joyCurX, this.joyCurY);
    // Derive world ring radius directly from the exact same CSS pixel radius used for input math!
    const worldMaxR = this.getJoystickScreenRadius() / Math.max(0.1, cam.zoom || 1);
    const dx = cur.x - orig.x;
    const dy = cur.y - orig.y;
    const dist = Math.hypot(dx, dy);
    const knobX = dist > worldMaxR && dist > 1e-6 ? orig.x + (dx / dist) * worldMaxR : cur.x;
    const knobY = dist > worldMaxR && dist > 1e-6 ? orig.y + (dy / dist) * worldMaxR : cur.y;

    // Cream + ink comic stick (deliberately NOT emerald/gold, so it never reads like a world wind-pad).
    const a = Math.max(0.5, Math.min(1, this.hudPrefs.opacity));
    const px = 1 / Math.max(0.1, cam.zoom || 1);
    const knobR = Math.max(15 * px, worldMaxR * 0.36);
    this.joyGfx.fillStyle(0x0d261e, 0.22 * a);
    this.joyGfx.fillCircle(orig.x, orig.y, worldMaxR);
    this.joyGfx.lineStyle(4 * px, 0x0d261e, 0.55 * a);
    this.joyGfx.strokeCircle(orig.x, orig.y, worldMaxR);
    this.joyGfx.lineStyle(2 * px, 0xfffaf0, 0.8 * a);
    this.joyGfx.strokeCircle(orig.x, orig.y, worldMaxR);

    this.joyGfx.fillStyle(0x0d261e, 0.35 * a);
    this.joyGfx.fillCircle(knobX, knobY + 3 * px, knobR);
    this.joyGfx.fillStyle(0xfffaf0, 0.92 * a);
    this.joyGfx.fillCircle(knobX, knobY, knobR);
    this.joyGfx.lineStyle(3 * px, 0x0d261e, 0.9 * a);
    this.joyGfx.strokeCircle(knobX, knobY, knobR);
  }

  /** Polls ONLY Gamepad Start (button 9) while keeping all button edge states synced so closing modals never leaks a ghost dash/skill. */
  pollPauseOnly(): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad?.connected) continue;
      const modalOpen = typeof document !== 'undefined' && document.querySelector('[role="dialog"]') !== null;
      const pressedStart = Boolean(pad.buttons[9]?.pressed);
      const wasPressedStart = Boolean(this.gamepadPrevButtons[9]);
      for (let b = 0; b < pad.buttons.length; b++) {
        this.gamepadPrevButtons[b] = Boolean(pad.buttons[b]?.pressed);
      }
      // If a sub-modal (like ChoiceModal, GearShowcaseModal, etc.) other than PauseModal is open, let React gamepadUi handle buttons.
      if (pressedStart && !wasPressedStart && (!modalOpen || document.querySelector('[data-pause-modal="true"]'))) {
        this.lastDevice = 'gamepad';
        this.options.onAction?.('pause', 'gamepad');
      }
      break;
    }
  }

  /** Polls the first connected standard Gamepad for movement (Left Stick + D-pad), right-stick aim, and rising-edge actions. */
  private pollGamepad(): { moveX: number; moveY: number; aimX: number; aimY: number; active: boolean } {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return { moveX: 0, moveY: 0, aimX: 0, aimY: 0, active: false };
    }
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]?.connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) return { moveX: 0, moveY: 0, aimX: 0, aimY: 0, active: false };

    const modalOpen = typeof document !== 'undefined' && document.querySelector('[role="dialog"]') !== null;
    if (modalOpen) {
      for (let b = 0; b < pad.buttons.length; b++) {
        this.gamepadPrevButtons[b] = Boolean(pad.buttons[b]?.pressed);
      }
      return { moveX: 0, moveY: 0, aimX: 0, aimY: 0, active: false };
    }

    let left = applyStickCurve(pad.axes[0] ?? 0, pad.axes[1] ?? 0, 1, 0.14, 0.85);
    if (left.mag === 0) {
      const dUp = pad.buttons[12]?.pressed ? -1 : 0;
      const dDown = pad.buttons[13]?.pressed ? 1 : 0;
      const dLeft = pad.buttons[14]?.pressed ? -1 : 0;
      const dRight = pad.buttons[15]?.pressed ? 1 : 0;
      const dx = dLeft + dRight;
      const dy = dUp + dDown;
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        left = { x: dx / len, y: dy / len, mag: 1 };
      }
    }
    const right = applyStickCurve(pad.axes[2] ?? 0, pad.axes[3] ?? 0, 1, 0.18, 0.9);
    const active = left.mag > 0 || right.mag > 0;
    if (active) this.lastDevice = 'gamepad';

    // Standard Gamepad button map: 0=A(dash), 5=RB(ultimate), 2=X(skill1), 7=RT(skill1), 3=Y(skill2), 1=B(skill3), 4=LB(heal), 8=Select/View(map), 9=Start(pause)
    const buttonMap: readonly [number, ActionId][] = [
      [0, 'dash'],
      [5, 'ultimate'],
      [2, 'skill1'],
      [7, 'skill1'],
      [3, 'skill2'],
      [1, 'skill3'],
      [4, 'heal'],
      [8, 'map'],
      [9, 'pause'],
    ];

    for (const [idx, action] of buttonMap) {
      const pressed = Boolean(pad.buttons[idx]?.pressed);
      const wasPressed = Boolean(this.gamepadPrevButtons[idx]);
      this.gamepadPrevButtons[idx] = pressed;
      if (pressed && !wasPressed) {
        this.lastDevice = 'gamepad';
        if (this.isActive() || action === 'pause') {
          this.options.onAction?.(action, 'gamepad');
        }
      }
    }

    this.gamepadAimX = right.x;
    this.gamepadAimY = right.y;
    return { moveX: left.x, moveY: left.y, aimX: right.x, aimY: right.y, active };
  }

  /** Returns the current desktop mouse world point if mouse moved recently (within 6s) and device is keyboard. */
  getMouseWorldPoint(maxAgeMs = 6000): { x: number; y: number } | null {
    if (!this.hasMouseMoved || this.lastDevice === 'touch') return null;
    if (this.scene.time.now - this.lastMouseMoveMs > maxAgeMs) return null;
    const cam = this.scene.cameras?.main;
    if (!cam) return null;
    const wp = cam.getWorldPoint(this.mouseScreenX, this.mouseScreenY);
    return { x: wp.x, y: wp.y };
  }

  /** Reads full unified InputIntent (movement + optional aim + active device) and refreshes visuals. */
  readIntent(originX?: number, originY?: number): InputIntent {
    let mx = this.joyVecX;
    let my = this.joyVecY;
    let device: InputDevice = this.joyPointerId !== null ? 'touch' : this.lastDevice;

    const gp = this.pollGamepad();
    if (gp.moveX !== 0 || gp.moveY !== 0) {
      mx = gp.moveX;
      my = gp.moveY;
      device = 'gamepad';
    }

    if (this.cursors && this.wasd) {
      let kx = 0;
      let ky = 0;
      if (this.cursors.left.isDown || this.wasd.A.isDown) kx -= 1;
      if (this.cursors.right.isDown || this.wasd.D.isDown) kx += 1;
      if (this.cursors.up.isDown || this.wasd.W.isDown) ky -= 1;
      if (this.cursors.down.isDown || this.wasd.S.isDown) ky += 1;
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        mx = kx / len;
        my = ky / len;
        device = 'keyboard';
        this.lastDevice = 'keyboard';
      }
    }

    const mag = Math.min(1, Math.hypot(mx, my));

    // Resolve aim priority: Right stick > recent desktop mouse > movement direction
    let aim: AimIntent | null = null;
    const rightMag = Math.hypot(this.gamepadAimX, this.gamepadAimY);
    if (rightMag > 0.15) {
      aim = { x: this.gamepadAimX / rightMag, y: this.gamepadAimY / rightMag, source: 'stick' };
    } else if (originX !== undefined && originY !== undefined) {
      const mp = this.getMouseWorldPoint();
      if (mp) {
        const dx = mp.x - originX;
        const dy = mp.y - originY;
        const d = Math.hypot(dx, dy);
        if (d > 8) {
          aim = { x: dx / d, y: dy / d, worldX: mp.x, worldY: mp.y, source: 'mouse' };
        }
      }
    }
    if (!aim && mag > 0.08) {
      aim = { x: mx / mag, y: my / mag, source: 'move' };
    }

    // Keep touch joystick visuals anchored smoothly in world space as camera follows
    if (this.joyPointerId !== null && this.isActive()) {
      this.drawJoystick();
    }

    // Subtle desktop aim reticle when mouse aiming is active
    this.reticleGfx.clear();
    if (
      this.options.showMouseReticle &&
      this.isActive() &&
      aim?.source === 'mouse' &&
      aim.worldX !== undefined &&
      aim.worldY !== undefined
    ) {
      this.reticleGfx.lineStyle(2, 0xfde047, 0.72);
      this.reticleGfx.strokeCircle(aim.worldX, aim.worldY, 10);
      this.reticleGfx.fillStyle(0x34d399, 0.9);
      this.reticleGfx.fillCircle(aim.worldX, aim.worldY, 2.5);
    }

    return { move: { x: mx, y: my, mag }, aim, device };
  }

  /** Backward-compatible movement vector reader. */
  getMovementVector(): MovementVector {
    const intent = this.readIntent();
    return { x: intent.move.x, y: intent.move.y };
  }

  /** Alias for backward compatibility. */
  getVector(): MovementVector {
    return this.getMovementVector();
  }

  reset(): void {
    this.joyPointerId = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.joyGfx.clear();
    this.reticleGfx.clear();
  }

  destroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener(HUD_PREFS_EVENT, this.onHudPrefs);
      window.removeEventListener('blur', this.onWindowBlur);
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
    this.scene.input.off('pointerdown', this.onPointerDown);
    this.scene.input.off('pointermove', this.onPointerMove);
    this.scene.input.off('pointerup', this.onPointerUp);
    this.scene.input.off('pointerupoutside', this.onPointerUp);
    if (this.onContextMenu && this.scene.game.canvas) {
      this.scene.game.canvas.removeEventListener('contextmenu', this.onContextMenu);
      this.onContextMenu = null;
    }
    this.joyGfx.destroy();
    this.reticleGfx.destroy();
  }
}
