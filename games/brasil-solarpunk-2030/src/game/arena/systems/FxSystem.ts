import Phaser from 'phaser';
import { randFloat, randInt } from '../../../services/seed';
import { soundEngine } from '../../../services/audio';
import { haptics } from '../../../services/haptics';
import { track } from '../../../services/analytics';
import { HINTS_STORAGE_KEY, HINT_MS, HintId, HINTS } from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

/** Screen shake, hit-stop, banners, vignettes, particles, floating text, rings, hints. */
export class FxSystem {
  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  safeShake(duration: number, intensity: number) {
    if (this.s.reduceShake) return;
    this.s.cameras.main.shake(duration, intensity);
  }

  triggerHitStop(ms: number) {
    if (this.s.reduceShake) return;
    this.s.hitStopMs = Math.max(this.s.hitStopMs, ms);
  }

  /** A big alert. `icon` (an emoji) and the headline before the first ':' or '!' feed the compact pill. */
  showBanner(text: string, icon = '📣') {
    this.s.bannerText = text;
    this.s.bannerTimerMs = 2800;
    this.s.alerts = [
      ...this.s.alerts,
      { id: ++this.s.alertSeq, icon, text, short: alertHeadline(text), ms: 3000 },
    ].slice(-2);
  }

  showVignette(text: string) {
    this.s.vignetteText = text;
    this.s.vignetteTimerMs = 3800;
    if (this.s.newsLog[this.s.newsLog.length - 1] !== text) this.s.newsLog = [...this.s.newsLog, text].slice(-40);
  }

  spawnDebrisBurst(x: number, y: number, color: number, count: number, speed: number) {
    if (this.s.debris.length > 90) return;
    for (let i = 0; i < count; i++) {
      const ang = randFloat(0, Math.PI * 2);
      const spd = randFloat(speed * 0.45, speed);
      const sz = randInt(4, 8);
      const isRect = i % 2 === 0;
      let obj: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Arc;
      if (isRect) {
        const pooled = this.s.debrisRectPool.pop();
        obj = pooled
          ? pooled
              .setPosition(x, y)
              .setSize(sz, sz * 0.75)
              .setFillStyle(color, 1)
              .setRotation(0)
              .setAlpha(1)
              .setVisible(true)
          : this.s.add.rectangle(x, y, sz, sz * 0.75, color).setDepth(30);
      } else {
        const pooled = this.s.debrisArcPool.pop();
        obj = pooled
          ? pooled
              .setPosition(x, y)
              .setRadius(sz * 0.48)
              .setFillStyle(color, 1)
              .setRotation(0)
              .setAlpha(1)
              .setVisible(true)
          : this.s.add.circle(x, y, sz * 0.48, color).setDepth(30);
      }
      this.s.debris.push({
        obj,
        isRect,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: randFloat(110, 210),
        z: 4,
        rotSpeed: randFloat(-10, 10),
        lifeMs: randInt(300, 520),
        maxLifeMs: 520,
      });
    }
  }

  /** Spawns a pooled ground decal circle (footstep dust, bloom halo, scorch mark). */
  spawnDecal(x: number, y: number, radius: number, color: number, alpha: number, depth: number, lifeMs: number) {
    const pooled = this.s.decalPool.pop();
    const obj = pooled
      ? pooled
          .setPosition(x, y)
          .setRadius(radius)
          .setFillStyle(color, alpha)
          .setDepth(depth)
          .setAlpha(1)
          .setVisible(true)
      : this.s.add.circle(x, y, radius, color, alpha).setDepth(depth);
    this.s.decals.push({ obj, lifeMs, maxLifeMs: lifeMs });
  }

  spawnFloatingText(x: number, y: number, msg: string, color: string, size = 15) {
    if (this.s.floatingTexts.length > 30) return;
    // De-overlapper: stagger upward by 22 px per active nearby label so ally hires & bursts stay readable
    let spawnY = y;
    for (let pass = 0; pass < 3; pass++) {
      let shifted = false;
      for (let i = 0; i < this.s.floatingTexts.length; i++) {
        const other = this.s.floatingTexts[i].text;
        if (Math.abs(other.x - x) < 56 && Math.abs(other.y - spawnY) < 20) {
          spawnY -= 22;
          shifted = true;
        }
      }
      if (!shifted) break;
    }
    const pooled = this.s.floatingTextPool.pop();
    const text = pooled
      ? pooled.setPosition(x, spawnY).setColor(color).setFontSize(size).setText(msg).setAlpha(1).setVisible(true)
      : this.s.add
          .text(x, spawnY, msg, {
            fontFamily: 'Chakra Petch, Plus Jakarta Sans, system-ui, sans-serif',
            fontSize: `${size}px`,
            fontStyle: '900',
            color,
            stroke: '#051410',
            strokeThickness: 4,
          })
          .setOrigin(0.5)
          .setDepth(85);
    this.s.floatingTexts.push({ text, vy: -52, lifeMs: 740, maxLifeMs: 740 });
  }

  spawnRing(x: number, y: number, maxRadius: number, color: number, durationMs: number) {
    this.s.rings.push({ x, y, maxRadius, color, lifeMs: durationMs, maxLifeMs: durationMs });
  }

  spawnLightningBolt(x1: number, y1: number, x2: number, y2: number, color = 0xfde047) {
    const midX = (x1 + x2) / 2 + randInt(-16, 16);
    const midY = (y1 + y2) / 2 + randInt(-16, 16);
    this.s.lightningLines.push({ x1, y1, midX, midY, x2, y2, color, lifeMs: 140, maxLifeMs: 140 });
  }

  triggerShockwave(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    knockback: number,
    color: number,
    heavyFeel: boolean,
  ) {
    this.spawnRing(cx, cy, radius, color, 340);
    soundEngine.playExplosion();
    // Juice hygiene: only heavy player explosions trigger shake/crit haptic, not every minor ally flash!
    if (heavyFeel) {
      haptics.trigger('crit');
      this.safeShake(110, 0.0045);
    }

    this.spawnDecal(cx, cy, radius * 0.4, color, 0.14, 3, 5500);

    for (let i = this.s.enemies.length - 1; i >= 0; i--) {
      const e = this.s.enemies[i];
      const dx = e.sprite.x - cx;
      const dy = e.sprite.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + e.radius) {
        const nx = dist > 0.1 ? dx / dist : 1;
        const ny = dist > 0.1 ? dy / dist : 0;
        // Bosses have 95% knockback resistance!
        const kbResist = e.isBoss ? 0.05 : e.isElite ? 0.35 : 1;
        e.vxKnock += nx * knockback * kbResist;
        e.vyKnock += ny * knockback * kbResist;
        this.s.enemySys.damageEnemy(e, i, damage);
      }
    }

    for (let pi = this.s.props.length - 1; pi >= 0; pi--) {
      const prop = this.s.props[pi];
      if (Math.hypot(prop.x - cx, prop.y - cy) <= radius + prop.radius) {
        this.s.world.damageProp(prop, pi, damage);
      }
    }
  }

  loadHintsSeen() {
    try {
      const raw = localStorage.getItem(HINTS_STORAGE_KEY);
      this.s.hintsSeen = new Set(raw ? (JSON.parse(raw) as HintId[]) : []);
    } catch {
      this.s.hintsSeen = new Set();
    }
  }

  /** Show a hint the first time its moment happens on this device. */
  showHintOnce(id: HintId) {
    if (this.s.hintsSeen.has(id) || this.s.hintText) return;
    this.s.hintsSeen.add(id);
    try {
      localStorage.setItem(HINTS_STORAGE_KEY, JSON.stringify([...this.s.hintsSeen]));
    } catch {
      // Private mode / blocked storage: the hint just shows again next run.
    }
    this.s.hintText = HINTS[id][this.s.lang];
    this.s.hintTimerMs = HINT_MS;
    track('hint', { id });
  }

  updateHints(dtMs: number) {
    if (this.s.hintTimerMs > 0) {
      this.s.hintTimerMs -= dtMs;
      if (this.s.hintTimerMs <= 0) this.s.hintText = null;
    }
    if (this.s.hintText) return;
    if (this.s.hotspots.length > 0 && this.s.timeSurvivedSec > 2) this.showHintOnce('hotspot');
    if (this.s.pickups.some((p) => p.kind === 'chest')) this.showHintOnce('chest');
    if (this.s.progression.hasUnpassedLaws() && this.s.gratitude >= this.s.progression.getLawCost())
      this.showHintOnce('law');
    if (this.s.reviveToken === 'ready') this.showHintOnce('revive');
  }

  private ringsDrawn = false;
  private lightningDrawn = false;

  updateVisualEffects(dtMs: number, dtSec: number) {
    for (let i = this.s.debris.length - 1; i >= 0; i--) {
      const d = this.s.debris[i];
      d.lifeMs -= dtMs;
      d.vz -= 640 * dtSec;
      d.z += d.vz * dtSec;
      if (d.z < 0) {
        d.z = 0;
        d.vz = -d.vz * 0.45;
        d.vx *= 0.72;
        d.vy *= 0.72;
      }
      d.obj.x += d.vx * dtSec;
      d.obj.y += d.vy * dtSec - d.vz * dtSec * 0.28;
      d.obj.rotation += d.rotSpeed * dtSec;
      d.obj.setAlpha(Math.max(0, d.lifeMs / d.maxLifeMs));
      if (d.lifeMs <= 0) {
        d.obj.setVisible(false);
        if (d.isRect) this.s.debrisRectPool.push(d.obj as Phaser.GameObjects.Rectangle);
        else this.s.debrisArcPool.push(d.obj as Phaser.GameObjects.Arc);
        this.s.debris.splice(i, 1);
      }
    }

    for (let i = this.s.ghosts.length - 1; i >= 0; i--) {
      const g = this.s.ghosts[i];
      g.lifeMs -= dtMs;
      g.sprite.setAlpha(Math.max(0, (g.lifeMs / g.maxLifeMs) * 0.52));
      if (g.lifeMs <= 0) {
        g.sprite.setVisible(false);
        this.s.ghostPool.push(g.sprite);
        this.s.ghosts.splice(i, 1);
      }
    }

    for (let i = this.s.decals.length - 1; i >= 0; i--) {
      const d = this.s.decals[i];
      d.lifeMs -= dtMs;
      d.obj.setAlpha(Math.max(0, (d.lifeMs / d.maxLifeMs) * 0.28));
      if (d.lifeMs <= 0) {
        d.obj.setVisible(false);
        this.s.decalPool.push(d.obj);
        this.s.decals.splice(i, 1);
      }
    }

    for (let i = this.s.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.s.floatingTexts[i];
      f.lifeMs -= dtMs;
      f.text.y += f.vy * dtSec;
      f.text.setAlpha(Math.max(0, f.lifeMs / f.maxLifeMs));
      if (f.lifeMs <= 0) {
        f.text.setVisible(false);
        this.s.floatingTextPool.push(f.text);
        this.s.floatingTexts.splice(i, 1);
      }
    }

    // Batched expanding rings: 1 shared Graphics layer instead of N per-ring Graphics objects.
    if (this.s.rings.length > 0 || this.ringsDrawn) {
      const rg = this.s.ringsGfx;
      rg.clear();
      for (let i = this.s.rings.length - 1; i >= 0; i--) {
        const r = this.s.rings[i];
        r.lifeMs -= dtMs;
        if (r.lifeMs <= 0) {
          this.s.rings.splice(i, 1);
          continue;
        }
        const t = 1 - Math.max(0, r.lifeMs / r.maxLifeMs);
        const curR = Phaser.Math.Linear(14, r.maxRadius, t);
        rg.lineStyle(4.5 * (1 - t) + 1, r.color, Math.max(0, 0.9 * (1 - t)));
        rg.strokeCircle(r.x, r.y, curR);
      }
      this.ringsDrawn = this.s.rings.length > 0;
    }

    // Batched chain-lightning bolts: 1 shared Graphics layer instead of creating/destroying per hit.
    if (this.s.lightningLines.length > 0 || this.lightningDrawn) {
      const lg = this.s.lightningGfx;
      lg.clear();
      for (let i = this.s.lightningLines.length - 1; i >= 0; i--) {
        const l = this.s.lightningLines[i];
        l.lifeMs -= dtMs;
        if (l.lifeMs <= 0) {
          this.s.lightningLines.splice(i, 1);
          continue;
        }
        lg.lineStyle(3.5, l.color, Math.max(0, (l.lifeMs / l.maxLifeMs) * 0.95));
        lg.beginPath();
        lg.moveTo(l.x1, l.y1);
        lg.lineTo(l.midX, l.midY);
        lg.lineTo(l.x2, l.y2);
        lg.strokePath();
      }
      this.lightningDrawn = this.s.lightningLines.length > 0;
    }
  }
}

/** "THE TIDE IS RISING! Get on the walkways!" -> "THE TIDE IS RISING" (cut to ~4 words). */
export function alertHeadline(text: string): string {
  const head = text.split(/[:!]/)[0].trim() || text;
  const words = head.split(/\s+/);
  return words.length > 4 ? `${words.slice(0, 4).join(' ')}…` : head;
}
