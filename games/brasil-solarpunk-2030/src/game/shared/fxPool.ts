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

interface DecalFx {
  obj: Phaser.GameObjects.Arc;
  lifeMs: number;
  maxLifeMs: number;
  baseAlpha: number;
}

interface DashGhostFx {
  sprite: Phaser.GameObjects.Image;
  lifeMs: number;
  maxLifeMs: number;
}

/**
 * Mode-agnostic pooled VFX manager (floating damage numbers w/ de-overlapper, rings,
 * tapered razor slash smears, gauntlet beams, directional spark cones, ground decals,
 * and pooled dash afterimage ghosts). Frame-rate independent damping for 60/90/120 Hz screens.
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
  private decals: DecalFx[] = [];
  private decalPool: Phaser.GameObjects.Arc[] = [];
  private ghosts: DashGhostFx[] = [];
  private ghostPool: Phaser.GameObjects.Image[] = [];

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, depth = 72) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setDepth(depth);
  }

  /** Spawns floating text with automatic vertical de-overlapping against active neighbors within 48 px. */
  spawnText(x: number, y: number, msg: string, color: string, size = 16, vy = -54, durationMs = 760): void {
    if (this.texts.length > 36) return;

    // De-overlapper: stagger upward by 22 px per active nearby label so pills never stack into garbled text
    let spawnY = y;
    for (let pass = 0; pass < 3; pass++) {
      let shifted = false;
      for (let i = 0; i < this.texts.length; i++) {
        const other = this.texts[i].text;
        if (Math.abs(other.x - x) < 48 && Math.abs(other.y - spawnY) < 20) {
          spawnY -= 22;
          shifted = true;
        }
      }
      if (!shifted) break;
    }

    const pooled = this.textPool.pop();
    const text = pooled
      ? pooled
          .setPosition(x, spawnY)
          .setColor(color)
          .setFontSize(size)
          .setText(msg)
          .setAlpha(1)
          .setScale(1)
          .setVisible(true)
      : this.scene.add
          .text(x, spawnY, msg, {
            fontFamily: 'Chakra Petch, Plus Jakarta Sans, system-ui, sans-serif',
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
    if (this.rings.length >= 32) this.rings.shift();
    this.rings.push({ x, y, maxRadius, color, lifeMs: durationMs, maxLifeMs: durationMs });
  }

  spawnSlashArc(
    x: number,
    y: number,
    angle: number,
    radius: number,
    spread = Math.PI * 0.72,
    color = 0xfde047,
    width = 12,
    durationMs = 220,
  ): void {
    if (this.slashes.length >= 24) this.slashes.shift();
    this.slashes.push({ x, y, angle, spread, radius, color, width, lifeMs: durationMs, maxLifeMs: durationMs });
  }

  spawnBeam(x1: number, y1: number, x2: number, y2: number, color = 0x38bdf8, width = 14, durationMs = 260): void {
    if (this.beams.length >= 16) this.beams.shift();
    this.beams.push({ x1, y1, x2, y2, color, width, lifeMs: durationMs, maxLifeMs: durationMs });
  }

  /**
   * Spawns sparks; when `dirAngle` is provided, biases emission into a punchy forward cone (±halfConeRad)
   * so strikes spray visibly *through* struck targets.
   */
  spawnSparks(
    x: number,
    y: number,
    color: number,
    count = 8,
    speed = 150,
    dirAngle?: number,
    halfConeRad = 0.72,
  ): void {
    if (this.sparks.length > 76) return;
    for (let i = 0; i < count; i++) {
      const ang = dirAngle !== undefined ? dirAngle + randFloat(-halfConeRad, halfConeRad) : randFloat(0, Math.PI * 2);
      const spd = randFloat(speed * 0.45, speed);
      const r = randFloat(2.5, 5.5);
      const pooled = this.sparkPool.pop();
      const obj = pooled
        ? pooled.setPosition(x, y).setRadius(r).setFillStyle(color, 1).setAlpha(1).setVisible(true)
        : this.scene.add.circle(x, y, r, color).setDepth(74);
      const dur = randInt(230, 420);
      this.sparks.push({ obj, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, lifeMs: dur, maxLifeMs: dur });
    }
  }

  /** Leaves a brief ground impact/bloom decal under slams and heavy explosions. */
  spawnDecal(x: number, y: number, radius: number, color: number, durationMs = 1700, alpha = 0.24): void {
    if (this.decals.length > 18) return;
    const pooled = this.decalPool.pop();
    const obj = pooled
      ? pooled
          .setPosition(x, y)
          .setRadius(radius)
          .setFillStyle(color, alpha)
          .setAlpha(alpha)
          .setScale(1, 0.72)
          .setVisible(true)
      : this.scene.add.circle(x, y, radius, color, alpha).setScale(1, 0.72).setDepth(4.5);
    this.decals.push({ obj, lifeMs: durationMs, maxLifeMs: durationMs, baseAlpha: alpha });
  }

  /** Spawns a pooled translucent dash afterimage ghost matching Act II dash juice. */
  spawnDashGhost(
    x: number,
    y: number,
    texture: string,
    frame: number | string,
    scaleX: number,
    scaleY: number,
    flipX: boolean,
    tint: number,
    depth: number,
  ): void {
    if (this.ghosts.length > 16) return;
    const pooled = this.ghostPool.pop();
    const sprite = pooled
      ? pooled
          .setTexture(texture, frame)
          .setPosition(x, y)
          .setScale(scaleX, scaleY)
          .setFlipX(flipX)
          .setTint(tint)
          .setAlpha(0.52)
          .setDepth(depth)
          .setVisible(true)
      : this.scene.add
          .image(x, y, texture, frame)
          .setOrigin(0.5, 0.72)
          .setScale(scaleX, scaleY)
          .setFlipX(flipX)
          .setTint(tint)
          .setAlpha(0.52)
          .setDepth(depth);
    this.ghosts.push({ sprite, lifeMs: 210, maxLifeMs: 210 });
  }

  update(dtSec: number, dtMs: number): void {
    // Frame-rate independent damping (identical feel at 60/90/120 Hz!)
    const textDrag = Math.exp(-3.7 * dtSec);
    const sparkDrag = Math.exp(-5.0 * dtSec);

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const f = this.texts[i];
      f.lifeMs -= dtMs;
      if (f.lifeMs <= 0) {
        if (this.textPool.length < 48) {
          f.text.setVisible(false);
          this.textPool.push(f.text);
        } else {
          f.text.destroy();
        }
        this.texts.splice(i, 1);
      } else {
        f.text.y += f.vy * dtSec;
        f.vy *= textDrag;
        f.text.setAlpha(Math.min(1, (f.lifeMs / f.maxLifeMs) * 1.4));
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.lifeMs -= dtMs;
      if (s.lifeMs <= 0) {
        if (this.sparkPool.length < 96) {
          s.obj.setVisible(false);
          this.sparkPool.push(s.obj);
        } else {
          s.obj.destroy();
        }
        this.sparks.splice(i, 1);
      } else {
        s.obj.x += s.vx * dtSec;
        s.obj.y += s.vy * dtSec;
        s.vx *= sparkDrag;
        s.vy *= sparkDrag;
        s.obj.setAlpha(s.lifeMs / s.maxLifeMs);
      }
    }

    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.lifeMs -= dtMs;
      if (d.lifeMs <= 0) {
        if (this.decalPool.length < 24) {
          d.obj.setVisible(false);
          this.decalPool.push(d.obj);
        } else {
          d.obj.destroy();
        }
        this.decals.splice(i, 1);
      } else {
        d.obj.setAlpha(d.baseAlpha * Math.min(1, (d.lifeMs / d.maxLifeMs) * 1.6));
      }
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.lifeMs -= dtMs;
      if (g.lifeMs <= 0) {
        if (this.ghostPool.length < 24) {
          g.sprite.setVisible(false);
          this.ghostPool.push(g.sprite);
        } else {
          g.sprite.destroy();
        }
        this.ghosts.splice(i, 1);
      } else {
        g.sprite.setAlpha((g.lifeMs / g.maxLifeMs) * 0.52);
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

    // Tapered razor crescent slash smears (filled polygon crescent + bright leading edge!)
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.lifeMs -= dtMs;
      if (s.lifeMs <= 0) {
        this.slashes.splice(i, 1);
        continue;
      }
      const p = 1 - s.lifeMs / s.maxLifeMs;
      const alpha = (1 - p) * 0.92;
      const sweepOffset = (p - 0.35) * 0.28;
      const startA = s.angle - s.spread * 0.5 + sweepOffset;
      const endA = s.angle + s.spread * 0.5 + sweepOffset;
      const outerR = s.radius * (0.86 + p * 0.22);
      const maxThick = s.width * (1.35 - p * 0.6);
      const steps = 12;

      // Outer colored crescent smear polygon (tapers cleanly to razor tips at both ends)
      this.gfx.fillStyle(s.color, alpha * 0.65);
      this.gfx.beginPath();
      for (let k = 0; k <= steps; k++) {
        const u = k / steps;
        const a = startA + (endA - startA) * u;
        const px = s.x + Math.cos(a) * outerR;
        const py = s.y + Math.sin(a) * outerR;
        if (k === 0) this.gfx.moveTo(px, py);
        else this.gfx.lineTo(px, py);
      }
      for (let k = steps; k >= 0; k--) {
        const u = k / steps;
        const a = startA + (endA - startA) * u;
        const taper = Math.sin(u * Math.PI);
        const innerR = Math.max(8, outerR - maxThick * (0.2 + 0.95 * taper));
        this.gfx.lineTo(s.x + Math.cos(a) * innerR, s.y + Math.sin(a) * innerR);
      }
      this.gfx.closePath();
      this.gfx.fillPath();

      // White-hot leading razor core
      this.gfx.lineStyle(Math.max(2, maxThick * 0.26), 0xffffff, alpha);
      this.gfx.beginPath();
      this.gfx.arc(s.x, s.y, outerR - 1.5, startA + 0.08, endA - 0.08, false);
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
      this.gfx.lineStyle(b.width * 1.25 * alpha, b.color, alpha * 0.42);
      this.gfx.lineBetween(b.x1, b.y1, b.x2, b.y2);
      this.gfx.lineStyle(b.width * 0.72 * alpha, b.color, alpha * 0.8);
      this.gfx.lineBetween(b.x1, b.y1, b.x2, b.y2);
      this.gfx.lineStyle(b.width * 0.34 * alpha, 0xffffff, alpha);
      this.gfx.lineBetween(b.x1, b.y1, b.x2, b.y2);
      // Muzzle flash bloom at gauntlet origin
      this.gfx.fillStyle(0xffffff, alpha * 0.85);
      this.gfx.fillCircle(b.x1, b.y1, b.width * 0.55 * alpha);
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
    this.decals.forEach((d) => {
      d.obj.setVisible(false);
      this.decalPool.push(d.obj);
    });
    this.decals = [];
    this.ghosts.forEach((g) => {
      g.sprite.setVisible(false);
      this.ghostPool.push(g.sprite);
    });
    this.ghosts = [];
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
    this.decalPool.forEach((d) => d.destroy());
    this.decalPool = [];
    this.ghostPool.forEach((g) => g.destroy());
    this.ghostPool = [];
    this.gfx.destroy();
  }
}
