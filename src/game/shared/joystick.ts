import Phaser from 'phaser';
import { soundEngine } from '../../services/audio';
import { DEFAULT_TARGET_WORLD_HEIGHT } from './camera';

export interface MovementVector {
  x: number;
  y: number;
}

/**
 * Mode-agnostic input controller combining a floating world-space touch joystick
 * with desktop WASD / Arrow keys. Safe to mount independently in Arena or Expedition scenes.
 */
export class SharedInputController {
  private joyGfx: Phaser.GameObjects.Graphics;
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyVecX = 0;
  private joyVecY = 0;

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

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly isActive: () => boolean,
    _targetWorldHeight = DEFAULT_TARGET_WORLD_HEIGHT,
  ) {
    this.joyGfx = scene.add.graphics().setDepth(95);

    if (scene.input.keyboard) {
      this.cursors = scene.input.keyboard.createCursorKeys();
      this.wasd = {
        W: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
    }

    this.onPointerDown = (pointer: Phaser.Input.Pointer) => {
      soundEngine.unlock();
      if (!this.isActive()) return;
      if (this.joyPointerId !== null) return;
      this.joyPointerId = pointer.id;
      this.joyOriginX = pointer.x;
      this.joyOriginY = pointer.y;
      this.joyVecX = 0;
      this.joyVecY = 0;
    };

    this.onPointerMove = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joyPointerId) return;
      if (!this.isActive()) {
        this.reset();
        return;
      }
      const dx = pointer.x - this.joyOriginX;
      const dy = pointer.y - this.joyOriginY;
      const dist = Math.hypot(dx, dy);
      const camZoom = this.scene.cameras?.main?.zoom ?? 1;
      const maxR = Phaser.Math.Clamp(52 * camZoom, 38, 60);
      if (dist > 5) {
        const clamped = Math.min(dist, maxR) / maxR;
        this.joyVecX = (dx / dist) * clamped;
        this.joyVecY = (dy / dist) * clamped;
      } else {
        this.joyVecX = 0;
        this.joyVecY = 0;
      }
      this.drawJoystick(pointer.x, pointer.y);
    };

    this.onPointerUp = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joyPointerId) return;
      this.reset();
    };

    scene.input.on('pointerdown', this.onPointerDown);
    scene.input.on('pointermove', this.onPointerMove);
    scene.input.on('pointerup', this.onPointerUp);
    scene.input.on('pointerupoutside', this.onPointerUp);
  }

  getVector(): MovementVector {
    let mx = this.joyVecX;
    let my = this.joyVecY;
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
      }
    }
    return { x: mx, y: my };
  }

  reset(): void {
    this.joyPointerId = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.joyGfx.clear();
  }

  private drawJoystick(curX: number, curY: number): void {
    this.joyGfx.clear();
    if (this.joyPointerId === null || !this.isActive()) return;
    const cam = this.scene.cameras.main;
    const camZoom = cam?.zoom ?? 1;
    const screenMaxR = Phaser.Math.Clamp(52 * camZoom, 38, 60);
    const maxR = screenMaxR / Math.max(0.01, camZoom);
    const knobR = maxR * (19 / 52);
    const orig = cam.getWorldPoint(this.joyOriginX, this.joyOriginY);
    const cur = cam.getWorldPoint(curX, curY);
    const dx = cur.x - orig.x;
    const dy = cur.y - orig.y;
    const dist = Math.hypot(dx, dy);
    const knobX = dist > maxR ? orig.x + (dx / dist) * maxR : cur.x;
    const knobY = dist > maxR ? orig.y + (dy / dist) * maxR : cur.y;

    this.joyGfx.lineStyle(3, 0x34d399, 0.72);
    this.joyGfx.fillStyle(0x052e16, 0.28);
    this.joyGfx.fillCircle(orig.x, orig.y, maxR);
    this.joyGfx.strokeCircle(orig.x, orig.y, maxR);

    this.joyGfx.lineStyle(2.5, 0x422006, 0.85);
    this.joyGfx.fillStyle(0xfacc15, 0.92);
    this.joyGfx.fillCircle(knobX, knobY, knobR);
    this.joyGfx.strokeCircle(knobX, knobY, knobR);
  }

  destroy(): void {
    this.scene.input.off('pointerdown', this.onPointerDown);
    this.scene.input.off('pointermove', this.onPointerMove);
    this.scene.input.off('pointerup', this.onPointerUp);
    this.scene.input.off('pointerupoutside', this.onPointerUp);
    this.joyGfx.destroy();
  }
}
