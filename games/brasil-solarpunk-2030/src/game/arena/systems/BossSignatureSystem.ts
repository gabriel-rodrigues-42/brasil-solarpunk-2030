import Phaser from 'phaser';
import { randFloat, randInt } from '../../../services/seed';
import { soundEngine } from '../../../services/audio';
import type { ArenaScene } from '../../scenes/ArenaScene';
import type { EnemyEntity } from '../shared';

/**
 * One signature attack per boss on Maps 1–3, on top of the shared charge / volley / summon loop
 * (ROADMAP v5.9, Interview 11 #5; Gemini audit item 9). Map 4's bosses have their own in VoteSystem.
 *
 * Every attack is telegraphed (a flashing outline for WARN_MS) before it does anything, so it reads
 * on a phone. Hazards are drawn into one Graphics layer.
 *
 * | Map | Stage | Boss               | Signature                                                   |
 * | 1   | 1     | Despachante-Mor    | Queue wall: a line of stamps across your path that hurts    |
 * | 1   | 2     | Barão do Aditivo   | Money rain: 3 zones around you that burst                   |
 * | 1   | 3     | Cartel da Burocracia | Red-tape tether: slows you until you dash                  |
 * | 2   | 1     | Rei do Aterro      | Trash piles: 3 mounds between you and him that eat shots    |
 * | 2   | 2     | Coronel da Balsa   | Wake wave: a band through you that hits and shoves          |
 * | 2   | 3     | Governador-Sombra  | Decoys: 2 shadow copies of him                              |
 * | 3   | 3     | Barão do Mercúrio  | Poison pools: mercury puddles where you stood               |
 */
const WARN_MS = 1200;
const EVERY_SEC: Record<string, number> = {
  'goiania:1': 9,
  'goiania:2': 8,
  'goiania:3': 10,
  'river:1': 10,
  'river:2': 8,
  'river:3': 14,
  'fire:3': 7,
};

type HazardKind = 'wall' | 'burst' | 'pile' | 'wave' | 'pool';

interface Hazard {
  kind: HazardKind;
  x: number;
  y: number;
  /** Circle radius, or half-length for walls/waves. */
  r: number;
  /** Half-width for walls/waves. */
  w: number;
  angle: number;
  warnMs: number;
  liveMs: number;
  color: number;
  /** One-shot damage dealt when the warning ends (bursts, waves). */
  hit: number;
  /** Damage per second while standing inside (walls, pools). */
  dps: number;
  done: boolean;
}

export class BossSignatureSystem {
  private hazards: Hazard[] = [];
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private timer = 0;
  private bossId = -1;
  private tether: { leftMs: number; warnMs: number } | null = null;
  private burnAcc = 0;
  private gfxDirty = false;

  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  reset() {
    this.clear();
    this.gfx = this.s.add.graphics().setDepth(7.5);
  }

  clear() {
    this.hazards = [];
    this.tether = null;
    this.gfx?.destroy();
    this.gfx = null;
    this.timer = 0;
    this.bossId = -1;
    this.burnAcc = 0;
  }

  /** Map 2's trash piles eat player shots. */
  blocksShot(x: number, y: number) {
    return this.hazards.some((h) => h.kind === 'pile' && h.warnMs <= 0 && Math.hypot(h.x - x, h.y - y) < h.r);
  }

  /** Slow from the red-tape tether (1 = none). */
  get playerSlow() {
    return this.tether && this.tether.warnMs <= 0 ? 0.55 : 1;
  }

  update(dtSec: number) {
    if (!this.gfx) return;
    const dtMs = dtSec * 1000;
    const boss = this.s.enemies.find((e) => e.isBoss);
    const key = boss?.bossDef ? `${this.s.mapDef.id}:${boss.bossDef.stage}` : '';
    const every = EVERY_SEC[key];
    if (boss && every) {
      if (boss.id !== this.bossId) {
        this.bossId = boss.id;
        this.timer = every * 0.6;
      }
      this.timer -= dtSec;
      if (this.timer <= 0) {
        this.timer = every;
        this.cast(key, boss);
      }
    } else {
      this.bossId = -1;
      this.tether = null;
    }
    this.updateHazards(dtMs, dtSec);
    this.updateTether(dtMs, boss);
    this.draw(boss);
  }

  private cast(key: string, boss: EnemyEntity) {
    const px = this.s.player.x;
    const py = this.s.player.y;
    const bx = boss.sprite.x;
    const by = boss.sprite.y;
    const toPlayer = Math.atan2(py - by, px - bx);
    const add = (h: Partial<Hazard> & Pick<Hazard, 'kind' | 'x' | 'y' | 'r'>) =>
      this.hazards.push({
        w: 0,
        angle: 0,
        warnMs: WARN_MS,
        liveMs: 0,
        color: 0xef4444,
        hit: 0,
        dps: 0,
        done: false,
        ...h,
      });
    const pt = this.s.lang === 'pt';
    switch (key) {
      case 'goiania:1': // Queue wall across your path, perpendicular to the boss→you line, just ahead of you.
        add({
          kind: 'wall',
          x: px + Math.cos(toPlayer) * 90,
          y: py + Math.sin(toPlayer) * 90,
          r: 230,
          w: 26,
          angle: toPlayer + Math.PI / 2,
          liveMs: 4500,
          dps: 14,
          color: 0xf59e0b,
        });
        this.say(boss, pt ? 'FILA DO CARTÓRIO!' : 'NOTARY QUEUE!');
        break;
      case 'goiania:2': // Money rain: 3 bursts around you.
        for (let k = 0; k < 3; k++) {
          const a = randFloat(0, Math.PI * 2);
          const d = k === 0 ? 0 : randFloat(90, 170);
          add({ kind: 'burst', x: px + Math.cos(a) * d, y: py + Math.sin(a) * d, r: 70, hit: 16, color: 0xfacc15 });
        }
        this.say(boss, pt ? 'CHUVA DE ADITIVO!' : 'KICKBACK RAIN!');
        break;
      case 'goiania:3': // Red-tape tether: a line to you, then a slow until you dash.
        this.tether = { leftMs: 3200, warnMs: WARN_MS };
        this.say(boss, pt ? 'AMARRADO NA BUROCRACIA! Dê um dash!' : 'TIED IN RED TAPE! Dash out!');
        break;
      case 'river:1': // Trash piles between you and him: they eat your shots.
        for (let k = 1; k <= 3; k++) {
          const t = k / 4;
          add({
            kind: 'pile',
            x: bx + (px - bx) * t + randInt(-40, 40),
            y: by + (py - by) * t + randInt(-40, 40),
            r: 52,
            liveMs: 6000,
            color: 0x78716c,
          });
        }
        this.say(boss, pt ? 'MONTANHA DE LIXO! Contorne para acertar!' : 'TRASH MOUNTAIN! Go around to hit him!');
        break;
      case 'river:2': // Wake wave: a long band through you.
        add({
          kind: 'wave',
          x: px,
          y: py,
          r: 700,
          w: 46,
          angle: toPlayer + Math.PI / 2 + randFloat(-0.5, 0.5),
          hit: 18,
          color: 0x38bdf8,
        });
        this.say(boss, pt ? 'BANZEIRO! Saia da faixa!' : 'WAKE WAVE! Get out of the band!');
        break;
      case 'river:3': // Decoys: 2 shadow copies.
        this.spawnDecoys(boss);
        this.say(boss, pt ? 'QUAL É O VERDADEIRO?' : 'WHICH ONE IS REAL?');
        break;
      case 'fire:3': // Mercury pools where you stand (and one ahead).
        add({ kind: 'pool', x: px, y: py, r: 78, liveMs: 7000, dps: 10, color: 0x94a3b8 });
        add({
          kind: 'pool',
          x: px + this.s.playerVx * 0.6,
          y: py + this.s.playerVy * 0.6,
          r: 64,
          liveMs: 7000,
          dps: 10,
          color: 0x94a3b8,
        });
        break;
      default:
        break;
    }
    soundEngine.playBossWarning();
  }

  private say(boss: EnemyEntity, text: string) {
    this.s.fx.spawnFloatingText(boss.sprite.x, boss.sprite.y - 110, text, '#fde68a', 15);
  }

  private spawnDecoys(boss: EnemyEntity) {
    for (let k = 0; k < 2; k++) {
      const a = randFloat(0, Math.PI * 2);
      this.s.enemySys.spawnEnemy('enforcer', true, {
        x: boss.sprite.x + Math.cos(a) * 160,
        y: boss.sprite.y + Math.sin(a) * 160,
      });
      const e = this.s.enemies[this.s.enemies.length - 1];
      if (!e) continue;
      // Looks like the boss; fragile. Its sprite still plays the enforcer walk, so show frame 0 of the boss sheet.
      e.sprite.anims.stop();
      e.sprite
        .setTexture(boss.sprite.texture.key, 0)
        .setScale(boss.baseScale * 0.92)
        .setTint(0x475569)
        .setAlpha(0.85);
      e.baseScale = boss.baseScale * 0.92;
      e.baseTint = 0x475569;
      e.maxHp = Math.round(boss.maxHp * 0.06);
      e.hp = e.maxHp;
      this.s.fx.spawnRing(e.sprite.x, e.sprite.y, 80, 0x475569, 360);
    }
  }

  private inside(h: Hazard, x: number, y: number) {
    if (h.kind === 'wall' || h.kind === 'wave') {
      const dx = x - h.x;
      const dy = y - h.y;
      const along = dx * Math.cos(h.angle) + dy * Math.sin(h.angle);
      const across = -dx * Math.sin(h.angle) + dy * Math.cos(h.angle);
      return Math.abs(along) <= h.r && Math.abs(across) <= h.w;
    }
    return Math.hypot(x - h.x, y - h.y) <= h.r;
  }

  private updateHazards(dtMs: number, dtSec: number) {
    const px = this.s.player.x;
    const py = this.s.player.y;
    let dps = 0;
    for (const h of this.hazards) {
      if (h.warnMs > 0) {
        h.warnMs -= dtMs;
        if (h.warnMs <= 0 && h.hit > 0) {
          if (this.inside(h, px, py)) {
            this.s.playerSys.damagePlayer(h.hit, 'Ataque do chefe', 'Boss attack');
            if (h.kind === 'wave') {
              this.s.playerVx += Math.cos(h.angle + Math.PI / 2) * 260;
              this.s.playerVy += Math.sin(h.angle + Math.PI / 2) * 260;
            }
          }
          this.s.fx.spawnRing(h.x, h.y, h.kind === 'wave' ? 120 : h.r, h.color, 320);
          h.done = true;
        }
        continue;
      }
      h.liveMs -= dtMs;
      if (h.liveMs <= 0) h.done = true;
      else if (h.dps > 0 && this.inside(h, px, py)) dps = Math.max(dps, h.dps);
    }
    this.hazards = this.hazards.filter((h) => !h.done);
    if (dps > 0 && this.s.shieldSec <= 0 && this.s.dashTimerMs <= 0) {
      this.burnAcc += dps * dtSec;
      if (this.burnAcc >= 3) {
        const dmg = Math.round(this.burnAcc);
        this.burnAcc = 0;
        this.s.playerSys.burnPlayer(dmg, 'Ataque do chefe', 'Boss attack');
      }
    } else {
      this.burnAcc = 0;
    }
  }

  private updateTether(dtMs: number, boss: EnemyEntity | undefined) {
    if (!this.tether) return;
    if (!boss || this.s.dashTimerMs > 0) {
      if (this.tether.warnMs <= 0 && boss)
        this.s.fx.spawnFloatingText(
          this.s.player.x,
          this.s.player.y - 50,
          this.s.lang === 'pt' ? 'SOLTOU!' : 'BROKE FREE!',
          '#86efac',
          15,
        );
      this.tether = null;
      return;
    }
    if (this.tether.warnMs > 0) this.tether.warnMs -= dtMs;
    else {
      this.tether.leftMs -= dtMs;
      if (this.tether.leftMs <= 0) this.tether = null;
    }
  }

  private draw(boss: EnemyEntity | undefined) {
    const g = this.gfx!;
    if (this.hazards.length === 0 && !(this.tether && boss)) {
      if (this.gfxDirty) {
        g.clear();
        this.gfxDirty = false;
      }
      return;
    }
    this.gfxDirty = true;
    g.clear();
    const t = this.s.timeSurvivedSec;
    for (const h of this.hazards) {
      const warn = h.warnMs > 0;
      const a = warn ? 0.35 + 0.35 * Math.abs(Math.sin(t * 10)) : 0.45;
      if (h.kind === 'wall' || h.kind === 'wave') {
        const c = Math.cos(h.angle);
        const s = Math.sin(h.angle);
        const pts = [
          [-h.r, -h.w],
          [h.r, -h.w],
          [h.r, h.w],
          [-h.r, h.w],
        ].map(([u, v]) => new Phaser.Math.Vector2(h.x + u * c - v * s, h.y + u * s + v * c));
        if (warn) {
          g.lineStyle(4, h.color, a);
          g.strokePoints(pts, true);
        } else {
          g.fillStyle(h.color, a);
          g.fillPoints(pts, true);
          g.lineStyle(3, 0x0d261e, 0.6);
          g.strokePoints(pts, true);
        }
      } else if (warn) {
        g.lineStyle(4, h.color, a);
        g.strokeCircle(h.x, h.y, h.r);
        g.fillStyle(h.color, a * 0.25);
        g.fillCircle(h.x, h.y, h.r);
      } else {
        g.fillStyle(h.color, h.kind === 'pile' ? 0.85 : 0.4);
        g.fillCircle(h.x, h.y, h.r);
        g.lineStyle(3, 0x0d261e, 0.6);
        g.strokeCircle(h.x, h.y, h.r);
      }
    }
    if (this.tether && boss) {
      const warn = this.tether.warnMs > 0;
      g.lineStyle(warn ? 3 : 6, 0xdc2626, warn ? 0.4 + 0.4 * Math.abs(Math.sin(t * 10)) : 0.9);
      g.lineBetween(boss.sprite.x, boss.sprite.y - 30, this.s.player.x, this.s.player.y - 20);
    }
  }
}
