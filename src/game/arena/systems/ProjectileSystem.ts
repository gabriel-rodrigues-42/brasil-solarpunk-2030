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
      this.s.dmgSource = p.source;
      p.lifeMs -= dtMs;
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

      if (p.fromEnemy) {
        let blocked = false;
        for (const a of this.s.allies) {
          if (!a.def.blocksBullets) continue;
          if (Math.hypot(a.sprite.x - p.sprite.x, a.sprite.y - p.sprite.y) <= 26) {
            blocked = true;
            this.s.fx.spawnRing(a.sprite.x, a.sprite.y, 28, 0x34d399, 180);
            soundEngine.playRicochet();
            break;
          }
        }
        if (blocked) {
          p.sprite.destroy();
          this.s.projectiles.splice(i, 1);
          continue;
        }

        if (Math.hypot(this.s.player.x - p.sprite.x, this.s.player.y - p.sprite.y) <= 18 + p.radius) {
          if (this.s.dashTimerMs > 0) {
            // Dash i-frames: the bullet passes through, and we say so loudly so players learn it.
            if (!this.s.dashDodgeShown) {
              this.s.dashDodgeShown = true;
              this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 46, 0xe0f2fe, 220);
              this.s.fx.spawnFloatingText(this.s.player.x, this.s.player.y - 40, this.s.lang === 'pt' ? 'DESVIOU!' : 'DODGED!', '#e0f2fe', 15);
              soundEngine.playRicochet();
            }
            continue;
          }
          const shooter = this.s.mapDef.enemyNames?.mercenary;
          this.s.playerSys.damagePlayer(p.damage, shooter ? `Tiro: ${shooter.pt}` : 'Tiro de Mercenário', shooter ? `Shot: ${shooter.en}` : 'Mercenary Fire');
          p.sprite.destroy();
          this.s.projectiles.splice(i, 1);
        }
        continue;
      }

      let consumed = false;
      // Map 2's Rei do Aterro: trash piles eat player shots.
      if (this.s.bossSig.blocksShot(p.sprite.x, p.sprite.y)) {
        this.s.fx.spawnDebrisBurst(p.sprite.x, p.sprite.y, 0x78716c, 3, 90);
        consumed = true;
      }

      for (let pi = this.s.props.length - 1; pi >= 0; pi--) {
        const prop = this.s.props[pi];
        if (Math.hypot(prop.x - p.sprite.x, prop.y - p.sprite.y) <= prop.radius + p.radius) {
          if (p.explosiveRadius > 0) {
            this.s.fx.triggerShockwave(p.sprite.x, p.sprite.y, p.explosiveRadius, p.damage, 210, 0xfb923c, true);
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
          if (Math.hypot(e.sprite.x - p.sprite.x, e.sprite.y - p.sprite.y) <= e.radius + p.radius) {
            p.hitIds.add(e.id);
            if (p.explosiveRadius > 0) {
              this.s.fx.triggerShockwave(p.sprite.x, p.sprite.y, p.explosiveRadius, p.damage, 220, 0xfb923c, p.explosiveRadius >= 70);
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
                  if (Math.hypot(target2.sprite.x - hitX, target2.sprite.y - hitY) <= 170) {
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
