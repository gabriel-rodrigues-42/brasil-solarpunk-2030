import Phaser from 'phaser';
import { randFloat, randInt } from '../../services/seed';

interface PooledText {
  text: Phaser.GameObjects.Text;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface RingFx {
  x: number;
  y: number;
  maxRadius: number;
  color: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface SlashArcFx {
  x: number;
  y: number;
  angle: number;
  spread: number;
  radius: number;
  color: number;
  width: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface BeamFx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: number;
  width: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface ParticleSpark {
  obj: Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
}

/**
 * Mode-agnostic pooled VFX manager (floating damage numbers, rings, slash arcs, beams, sparks).
 * Uses shared Graphics layers to keep WebGL draw calls low and GC allocations near zero.
 */
export class SharedFxPool {
  private readonly gfx: Phaser.GameObjects.Graphics;
  private texts: PooledText[] = [];
  private textPool: Phaser.GameObjects.Text[] = [];
  private rings: RingFx[] = [];
  private slashes: SlashArcFx[] = [];
  private beams: BeamFx[] = [];
  private sparks: ParticleSpark[] = [];
  private sparkPool: Phaser.GameObjects.Arc[] = [];

  constructor(private readonly scene: Phaser.Scene, depth = 72) {
    this.gfx = scene.add.graphics().setDepth(depth);
  }

  spawnText(x: number, y: number, msg: string, color: string, size = 16, vy = -54, durationMs = 760): void {
    if (this.texts.length > 36) return;
    const pooled = this.textPool.pop();
    const text = pooled
      ? pooled.setPosition(x, y).setColor(color).setFontSize(size).setText(msg).setAlpha(1).setScale(1).setVisible(true)
      : this.scene.add
          .text(x, y, msg, {
            fontFamily: 'Lilita One, Fredoka, system-ui, sans-serif',
            fontSize: `${size}px`,
            fontStyle: '900',
            color,
            stroke: '#051410',
            strokeThickness: 4,
          })
          .setOrigin(0.5)
          .setDepth(88);
    this.texts.push({ text, vy, lifeMs: durationMs, maxLifeMs: durationMs });
  }

  spawnRing(x: number, y: number, maxRadius: number, color: number, durationMs = 280): void {
    this.rings.push({ x, y, maxRadius, color, lifeMs: durationMs, maxLifeMs: durationMs });
  }

  spawnSlashArc(
    x: number,
    y: number,
    angle: number,
    radius: number,
    spread = Math.PI * 0.72,
    color = 0xfde047,
    width = 10,
    durationMs = 210,
  ): void {
    this.slashes.push({ x, y, angle, spread, radius, color, width, lifeMs: durationMs, maxLifeMs: durationMs });
  }

  spawnBeam(x1: number, y1: number, x2: number, y2: number, color = 0x38bdf8, width = 14, durationMs = 260): void {
    this.beams.push({ x1, y1, x2, y2, color, width, lifeMs: durationMs, maxLifeMs: durationMs });
  }

  spawnSparks(x: number, y: number, color: number, count = 8, speed = 150): void {
    if (this.sparks.length > 70) return;
    for (let i = 0; i < count; i++) {
      const ang = randFloat(0, Math.PI * 2);
      const spd = randFloat(speed * 0.4, speed);
      const r = randFloat(2.5, 5.5);
      const pooled = this.sparkPool.pop();
      const obj = pooled
        ? pooled.setPosition(x, y).setRadius(r).setFillStyle(color, 1).setAlpha(1).setVisible(true)
        : this.scene.add.circle(x, y, r, color).setDepth(74);
      const dur = randInt(240, 440);
      this.sparks.push({ obj, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, lifeMs: dur, maxLifeMs: dur });
    }
  }

  update(dtSec: number, dtMs: number): void {
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const f = this.texts[i];
      f.lifeMs -= dtMs;
      if (f.lifeMs <= 0) {
        f.text.setVisible(false);
        this.textPool.push(f.text);
        this.texts.splice(i, 1);
      } else {
        f.text.y += f.vy * dtSec;
        f.vy *= 0.94;
        f.text.setAlpha(Math.min(1, (f.lifeMs / f.maxLifeMs) * 1.4));
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.lifeMs -= dtMs;
      if (s.lifeMs <= 0) {
        s.obj.setVisible(false);
        this.sparkPool.push(s.obj);
        this.sparks.splice(i, 1);
      } else {
        s.obj.x += s.vx * dtSec;
        s.obj.y += s.vy * dtSec;
        s.vx *= 0.92;
        s.vy *= 0.92;
        s.obj.setAlpha(s.lifeMs / s.maxLifeMs);
      }
    }

    if (this.rings.length === 0 && this.slashes.length === 0 && this.beams.length === 0) {
      this.gfx.clear();
      return;
    }

    this.gfx.clear();

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.lifeMs -= dtMs;
      if (r.lifeMs <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const p = 1 - r.lifeMs / r.maxLifeMs;
      const rad = 10 + (r.maxRadius - 10) * (1 - Math.pow(1 - p, 2));
      this.gfx.lineStyle(4.5 * (1 - p * 0.5), r.color, (1 - p) * 0.9);
      this.gfx.strokeCircle(r.x, r.y, rad);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.lifeMs -= dtMs;
      if (s.lifeMs <= 0) {
        this.slashes.splice(i, 1);
        continue;
      }
      const p = 1 - s.lifeMs / s.maxLifeMs;
      const alpha = (1 - p) * 0.95;
      const startA = s.angle - s.spread / 2;
      const endA = s.angle + s.spread / 2;
      const rad = s.radius * (0.85 + p * 0.25);

      this.gfx.lineStyle(s.width * (1 - p * 0.45), s.color, alpha);
      this.gfx.beginPath();
      this.gfx.arc(s.x, s.y, rad, startA, endA, false);
      this.gfx.strokePath();

      this.gfx.lineStyle(s.width * 0.4 * (1 - p * 0.45), 0xffffff, alpha);
      this.gfx.beginPath();
      this.gfx.arc(s.x, s.y, rad + 3, startA + 0.12, endA - 0.12, false);
      this.gfx.strokePath();
    }

    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.lifeMs -= dtMs;
      if (b.lifeMs <= 0) {
        this.beams.splice(i, 1);
        continue;
      }
      const alpha = b.lifeMs / b.maxLifeMs;
      this.gfx.lineStyle(b.width * alpha, b.color, alpha * 0.65);
      this.gfx.lineBetween(b.x1, b.y1, b.x2, b.y2);
      this.gfx.lineStyle(b.width * 0.42 * alpha, 0xffffff, alpha);
      this.gfx.lineBetween(b.x1, b.y1, b.x2, b.y2);
    }
  }

  clear(): void {
    this.texts.forEach((t) => {
      t.text.setVisible(false);
      this.textPool.push(t.text);
    });
    this.texts = [];
    this.sparks.forEach((s) => {
      s.obj.setVisible(false);
      this.sparkPool.push(s.obj);
    });
    this.sparks = [];
    this.rings = [];
    this.slashes = [];
    this.beams = [];
    this.gfx.clear();
  }

  destroy(): void {
    this.clear();
    this.textPool.forEach((t) => t.destroy());
    this.textPool = [];
    this.sparkPool.forEach((s) => s.destroy());
    this.sparkPool = [];
    this.gfx.destroy();
  }
}
