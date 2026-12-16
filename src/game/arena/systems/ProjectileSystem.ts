import { soundEngine } from '../../../services/audio';
import type { ArenaScene } from '../../scenes/ArenaScene';

/** Projectile movement and hits (player and enemy). */
export class ProjectileSystem {
  constructor(readonly s: ArenaScene) {}

  /** A small water splash (sprite if loaded, else a blue ring). */
  private splash(x: number, y: number) {
    if (this.s.textures.exists('fire_water_splash')) {
      const img = this.s.add.image(x, y, 'fire_water_splash').setDisplaySize(56, 56).setDepth(29).setAlpha(0.95);
      this.s.tweens.add({ targets: img, scale: img.scale * 1.5, alpha: 0, duration: 260, onComplete: () => img.destroy() });
    } else {
      this.s.fx.spawnRing(x, y, 26, 0x7dd3fc, 220);
    }
  }

  updateProjectiles(dtMs: number, dtSec: number) {
    for (let i = this.s.projectiles.length - 1; i >= 0; i--) {
      const p = this.s.projectiles[i];
      // A revive or Mutirão can strip enemy bullets mid-loop, shrinking the array under us.
      if (!p) continue;
      this.s.dmgSource = p.source;
      p.lifeMs -= dtMs;
      const prevPx = p.sprite.x;
      const prevPy = p.sprite.y;
      p.sprite.x += p.vx * dtSec;
      p.sprite.y += p.vy * dtSec;

      if (!p.fromEnemy && p.explosiveRadius > 0) {
        p.trailTimer -= dtMs;
        if (p.trailTimer <= 0) {
          p.trailTimer = 45;
          this.s.fx.spawnDebrisBurst(p.sprite.x, p.sprite.y, 0xfb923c, 1, 35);
        }
      }

      // Water bolts put out the fire they fly into (and splash).
      if (p.water && this.s.fire.isBurning(p.sprite.x, p.sprite.y)) {
        this.s.fire.extinguishAround(p.sprite.x, p.sprite.y, 70, true);
        this.splash(p.sprite.x, p.sprite.y);
        p.sprite.destroy();
        this.s.projectiles.splice(i, 1);
        continue;
      }

      if (p.lifeMs <= 0) {
        p.sprite.destroy();
        this.s.projectiles.splice(i, 1);
        continue;
      }

      const px = p.sprite.x;
      const py = p.sprite.y;

      if (p.fromEnemy) {
        let blocked = false;
        // Solid buildings block enemy gunfire (real tactical cover!)
        const bHitR = 46 + p.radius;
        const bHitRSq = bHitR * bHitR;
        for (const b of this.s.buildings) {
          const bdx = b.x - px;
          if (bdx > bHitR || bdx < -bHitR) continue;
          const bdy = b.y - py;
          if (bdy > bHitR || bdy < -bHitR) continue;
          if (bdx * bdx + bdy * bdy <= bHitRSq) {
            blocked = true;
            this.s.fx.spawnDebrisBurst(px, py, 0x94a3b8, 3, 95);
            break;
          }
        }
        if (!blocked) {
          for (const a of this.s.allies) {
            if (!a.def.blocksBullets) continue;
            const dx = a.sprite.x - px;
            if (dx > 26 || dx < -26) continue;
            const dy = a.sprite.y - py;
            if (dy > 26 || dy < -26) continue;
            if (dx * dx + dy * dy <= 26 * 26) {
              blocked = true;
              this.s.fx.spawnRing(a.sprite.x, a.sprite.y, 28, 0x34d399, 180);
              soundEngine.playRicochet();
              break;
            }
          }
        }
        if (blocked) {
          p.sprite.destroy();
          this.s.projectiles.splice(i, 1);
          continue;
        }

        const hitR = 18 + p.radius;
        const pdx = this.s.player.x - px;
        const pdy = this.s.player.y - py;
        if (pdx <= hitR && pdx >= -hitR && pdy <= hitR && pdy >= -hitR && pdx * pdx + pdy * pdy <= hitR * hitR) {
          if (this.s.dashTimerMs > 0) {
            // Dash i-frames: OLÉ! perfect dodge (max once per dash).
            this.s.playerSys.triggerOle();
            continue;
          }
          const shooter = this.s.mapDef.enemyNames?.mercenary;
          this.s.playerSys.damagePlayer(
            p.damage,
            shooter ? `Tiro: ${shooter.pt}` : 'Tiro de Mercenário',
            shooter ? `Shot: ${shooter.en}` : 'Mercenary Fire',
            prevPx,
            prevPy,
          );
          // A lethal hit can trigger the revive, which already removed this bullet: remove it by identity.
          const idx = this.s.projectiles.indexOf(p);
          if (idx >= 0) {
            p.sprite.destroy();
            this.s.projectiles.splice(idx, 1);
          }
        }
        continue;
      }

      let consumed = false;
      // Map 2's Rei do Aterro: trash piles eat player shots.
      if (this.s.bossSig.blocksShot(px, py)) {
        this.s.fx.spawnDebrisBurst(px, py, 0x78716c, 3, 90);
        consumed = true;
      }

      for (let pi = this.s.props.length - 1; pi >= 0; pi--) {
        const prop = this.s.props[pi];
        const r = prop.radius + p.radius;
        const dx = prop.x - px;
        if (dx > r || dx < -r) continue;
        const dy = prop.y - py;
        if (dy > r || dy < -r) continue;
        if (dx * dx + dy * dy <= r * r) {
          if (p.explosiveRadius > 0) {
            this.s.fx.triggerShockwave(px, py, p.explosiveRadius, p.damage, 210, 0xfb923c, true);
          } else {
            this.s.world.damageProp(prop, pi, p.damage);
          }
          consumed = true;
          break;
        }
      }

      if (!consumed) {
        for (let ei = this.s.enemies.length - 1; ei >= 0; ei--) {
          const e = this.s.enemies[ei];
          if (p.hitIds.has(e.id)) continue;
          const r = e.radius + p.radius;
          const dx = e.sprite.x - px;
          if (dx > r || dx < -r) continue;
          const dy = e.sprite.y - py;
          if (dy > r || dy < -r) continue;
          if (dx * dx + dy * dy <= r * r) {
            p.hitIds.add(e.id);
            if (p.explosiveRadius > 0) {
              this.s.fx.triggerShockwave(px, py, p.explosiveRadius, p.damage, 220, 0xfb923c, p.explosiveRadius >= 70);
              consumed = true;
              break;
            } else {
              if (p.exposesEnemies) {
                e.exposedSec = Math.max(e.exposedSec, 4.0);
              }
              const kbResist = e.isBoss ? 0.05 : e.isElite ? 0.35 : 1;
              const spd = Math.max(1, Math.hypot(p.vx, p.vy));
              e.vxKnock += (p.vx / spd) * 170 * kbResist;
              e.vyKnock += (p.vy / spd) * 170 * kbResist;
              const hitX = e.sprite.x;
              const hitY = e.sprite.y;
              let projDmg = p.damage;
              if (e.kind === 'enforcer') {
                // Riot shield faces the player: shots arriving from the player's side are mostly blocked.
                const fx = e.sprite.x - this.s.player.x;
                const fy = e.sprite.y - this.s.player.y;
                const fd = Math.max(1, Math.hypot(fx, fy));
                if ((p.vx / spd) * (fx / fd) + (p.vy / spd) * (fy / fd) > 0.35) {
                  projDmg = Math.max(1, Math.round(projDmg * 0.25));
                  e.shootAnimTimerMs = 200;
                  this.s.fx.spawnDebrisBurst(hitX, hitY, 0x93c5fd, 3, 110);
                }
              }
              this.s.enemySys.damageEnemy(e, ei, projDmg);
              if (p.water) this.splash(hitX, hitY);

              // Evolution: Rede Elétrica Nacional chain lightning jumps to 2 nearby enemies!
              if (p.chainLightning) {
                let chained = 0;
                for (let ci = this.s.enemies.length - 1; ci >= 0 && chained < 2; ci--) { // v5.9: chain hits 0.35× (was 0.65×)
                  const target2 = this.s.enemies[ci];
                  if (target2.id === e.id) continue;
                  const cdx = target2.sprite.x - hitX;
                  if (cdx > 170 || cdx < -170) continue;
                  const cdy = target2.sprite.y - hitY;
                  if (cdy > 170 || cdy < -170) continue;
                  if (cdx * cdx + cdy * cdy <= 170 * 170) {
                    this.s.fx.spawnLightningBolt(hitX, hitY, target2.sprite.x, target2.sprite.y, p.water ? 0x7dd3fc : undefined);
                    this.s.enemySys.damageEnemy(target2, ci, p.damage * 0.35);
                    chained++;
                  }
                }
              }

              p.pierceLeft--;
              if (p.pierceLeft <= 0) {
                consumed = true;
                break;
              }
            }
          }
        }
      }

      if (consumed) {
        p.sprite.destroy();
        this.s.projectiles.splice(i, 1);
      }
    }
  }
}
