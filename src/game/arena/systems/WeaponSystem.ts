import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../../assetManifest';
import { WEAPONS_BY_ID } from '../../../data/weapons';
import { soundEngine } from '../../../services/audio';
import { OLE_BURST_MULT } from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';


/** Rede Comunitária snare length. */
const NET_ROOT_MS = 1500;
/** Player weapons, allies and their attacks. */
export class WeaponSystem {
  constructor(readonly s: ArenaScene) {}

  updateWeapons(dtMs: number, dtSec: number) {
    const rate = this.s.fireRateMult * (this.s.oleBurstMs > 0 ? OLE_BURST_MULT : 1);
    this.s.dmgSource = 'ciclovia_solar';
    this.updateCicloviaSolar(dtMs, rate);
    this.s.dmgSource = 'seed_bomb';
    this.updateSeedBomb(dtMs, rate);
    this.s.dmgSource = 'aviao_tanque';
    this.updateAviaoTanque(dtMs, rate);
    this.updateCanetaReforma(dtMs, rate);

    this.s.dmgSource = 'solar_pulse';
    // 1. Pulso Solar (smooth extra bolts at L2 & L4 + Evolution: Rede Elétrica Nacional chain lightning!)
    const solarLv = this.s.weaponLevels.solar_pulse ?? 0;
    if (solarLv > 0) {
      this.s.weaponCooldowns.solar_pulse -= dtMs * rate;
      if (this.s.weaponCooldowns.solar_pulse <= 0) {
        const target = this.s.enemySys.findTargetEnemy(this.s.player.x, this.s.player.y, 580);
        if (target) {
          const def = WEAPONS_BY_ID.solar_pulse;
          const evolved = this.s.evolvedWeapons.has('solar_pulse');
          this.s.weaponCooldowns.solar_pulse = def.baseCooldownMs * Math.pow(0.91, solarLv - 1) * (evolved ? 0.85 : 1);
          const count = 1 + (solarLv >= 2 ? 1 : 0) + (solarLv >= 4 ? 1 : 0) + this.s.extraProjectiles;
          const hand = this.handPoint(target.sprite.x);
          const baseAngle = Math.atan2(target.sprite.y - hand.y, target.sprite.x - hand.x);
          const dmg = def.baseDamage * (1 + (solarLv - 1) * 0.16) * this.s.damageMult * (evolved ? 1.15 : 1); // v5.9: was +22%/lv, ×1.25 evolved
          this.s.playerCastPoseMs = 190;
          if (Math.hypot(this.s.playerVx, this.s.playerVy) < 24) {
            this.s.player.setFlipX(target.sprite.x < this.s.player.x);
          }
          soundEngine.playShot();
          this.s.fx.spawnRing(
            hand.x + Math.cos(baseAngle) * 6,
            hand.y + Math.sin(baseAngle) * 6,
            18,
            0xfde047,
            110,
          );

          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.13;
            this.firePlayerProjectile(
              TEXTURE_KEYS.projSolar,
              hand.x,
              hand.y,
              baseAngle + spread,
              570,
              dmg,
              10,
              1200,
              1,
              0,
              evolved,
              false,
            );
          }
        }
      }
    }

    this.s.dmgSource = 'transparency_beam';
    // 2. Raio de Transparência (Evolution: Portal da Transparência exposes enemies +30% dmg!)
    const beamLv = this.s.weaponLevels.transparency_beam ?? 0;
    if (beamLv > 0) {
      this.s.weaponCooldowns.transparency_beam -= dtMs * rate;
      if (this.s.weaponCooldowns.transparency_beam <= 0) {
        const target = this.s.enemySys.findTargetEnemy(this.s.player.x, this.s.player.y, 650);
        if (target) {
          const def = WEAPONS_BY_ID.transparency_beam;
          const evolved = this.s.evolvedWeapons.has('transparency_beam');
          this.s.weaponCooldowns.transparency_beam = def.baseCooldownMs * Math.pow(0.91, beamLv - 1);
          const count = 1 + (beamLv >= 4 ? 1 : 0) + this.s.extraProjectiles;
          const hand = this.handPoint(target.sprite.x);
          const baseAngle = Math.atan2(target.sprite.y - hand.y, target.sprite.x - hand.x);
          const dmg = def.baseDamage * (1 + (beamLv - 1) * 0.3) * this.s.damageMult * (evolved ? 1.25 : 1);
          soundEngine.playShot();

          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.17;
            this.firePlayerProjectile(
              TEXTURE_KEYS.projBeam,
              hand.x,
              hand.y,
              baseAngle + spread,
              740,
              dmg,
              11,
              1100,
              4 + beamLv + (evolved ? 3 : 0),
              0,
              false,
              evolved,
            );
          }
        }
      }
    }

    this.s.dmgSource = 'dumont_blades';
    // 3. Drones Dumont (Evolution: Frota Dumont Turbo)
    const bladeLv = this.s.weaponLevels.dumont_blades ?? 0;
    if (bladeLv > 0) {
      this.s.progression.syncOrbitBlades();
      const evolved = this.s.evolvedWeapons.has('dumont_blades');
      this.s.orbitBladeAngle += dtSec * (2.7 + bladeLv * 0.35 + (evolved ? 1.5 : 0)) * Math.sqrt(rate);
      const orbitR = (82 + bladeLv * 6 + (evolved ? 12 : 0)) * this.s.areaMult;
      const def = WEAPONS_BY_ID.dumont_blades;
      const dmg = def.baseDamage * (1 + (bladeLv - 1) * 0.28) * this.s.damageMult * (evolved ? 1.35 : 1);

      for (const [id, cd] of this.s.orbitBladeHitCooldowns.entries()) {
        if (cd - dtMs <= 0) this.s.orbitBladeHitCooldowns.delete(id);
        else this.s.orbitBladeHitCooldowns.set(id, cd - dtMs);
      }

      const count = this.s.orbitBladeSprites.length;
      for (let i = 0; i < count; i++) {
        const a = this.s.orbitBladeAngle + (i / count) * Math.PI * 2;
        const bx = this.s.player.x + Math.cos(a) * orbitR;
        const by = this.s.player.y + Math.sin(a) * orbitR;
        const sp = this.s.orbitBladeSprites[i];
        sp.setPosition(bx, by);
        sp.rotation += dtSec * (evolved ? 13 : 9);

        for (let ei = this.s.enemies.length - 1; ei >= 0; ei--) {
          const e = this.s.enemies[ei];
          if (this.s.orbitBladeHitCooldowns.has(e.id)) continue;
          if (Math.hypot(e.sprite.x - bx, e.sprite.y - by) <= e.radius + 16) {
            this.s.orbitBladeHitCooldowns.set(e.id, 240); // v5.9: was 300
            const kbResist = e.isBoss ? 0.05 : e.isElite ? 0.35 : 1;
            const len = Math.max(1, Math.hypot(e.sprite.x - this.s.player.x, e.sprite.y - this.s.player.y));
            e.vxKnock += ((e.sprite.x - this.s.player.x) / len) * 195 * kbResist;
            e.vyKnock += ((e.sprite.y - this.s.player.y) / len) * 195 * kbResist;
            this.s.enemySys.damageEnemy(e, ei, dmg);
          }
        }
      }
    }

    this.s.dmgSource = 'civic_nova';
    // 4. Onda Cívica
    const novaLv = this.s.weaponLevels.civic_nova ?? 0;
    if (novaLv > 0) {
      this.s.weaponCooldowns.civic_nova -= dtMs * rate;
      if (this.s.weaponCooldowns.civic_nova <= 0) {
        const def = WEAPONS_BY_ID.civic_nova;
        this.s.weaponCooldowns.civic_nova = def.baseCooldownMs * Math.pow(0.9, novaLv - 1);
        const novaEvolved = this.s.evolvedWeapons.has('civic_nova');
        const radius = (138 + novaLv * 24) * this.s.areaMult * (novaEvolved ? 1.25 : 1);
        const dmg = def.baseDamage * (1 + (novaLv - 1) * 0.32) * this.s.damageMult;
        if (novaEvolved) this.s.hp = Math.min(this.s.maxHp, this.s.hp + 4);
        this.s.fx.triggerShockwave(this.s.player.x, this.s.player.y, radius, dmg, 290 + novaLv * 30, 0x4ade80, false);
      }
    }

    this.s.dmgSource = 'photovoltaic_cannon';
    // 5. Canhão Fotovoltaico
    const mortarLv = this.s.weaponLevels.photovoltaic_cannon ?? 0;
    if (mortarLv > 0) {
      this.s.weaponCooldowns.photovoltaic_cannon -= dtMs * rate;
      if (this.s.weaponCooldowns.photovoltaic_cannon <= 0) {
        const target = this.s.enemySys.findTargetEnemy(this.s.player.x, this.s.player.y, 620);
        if (target) {
          const def = WEAPONS_BY_ID.photovoltaic_cannon;
          this.s.weaponCooldowns.photovoltaic_cannon = def.baseCooldownMs * Math.pow(0.92, mortarLv - 1);
          const mortarEvolved = this.s.evolvedWeapons.has('photovoltaic_cannon');
          const count = 1 + (mortarLv >= 3 ? 1 : 0) + (mortarEvolved ? 1 : 0) + this.s.extraProjectiles;
          const hand = this.handPoint(target.sprite.x);
          const baseAngle = Math.atan2(target.sprite.y - hand.y, target.sprite.x - hand.x);
          const dmg = def.baseDamage * (1 + (mortarLv - 1) * 0.3) * this.s.damageMult;
          const blastR = (88 + mortarLv * 14) * this.s.areaMult * (mortarEvolved ? 1.2 : 1);
          soundEngine.playShot();

          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.24;
            this.firePlayerProjectile(
              TEXTURE_KEYS.projMortar,
              hand.x,
              hand.y,
              baseAngle + spread,
              400,
              dmg,
              12,
              1400,
              1,
              blastR,
              false,
              false,
            );
          }
        }
      }
    }
  }

  firePlayerProjectile(
    texKey: string,
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    radius: number,
    lifeMs: number,
    pierceLeft: number,
    explosiveRadius: number,
    chainLightning = false,
    exposesEnemies = false,
  ) {
    // Map 3 (Serra do Fogo): the Solar Pulse becomes a water bolt that puts fires out.
    const water = texKey === TEXTURE_KEYS.projSolar && this.s.fire.active;
    const tex = water && this.s.textures.exists('fire_water_bolt') ? 'fire_water_bolt' : texKey;
    const sprite = this.s.add.image(x, y, tex).setDepth(28);
    sprite.setRotation(angle);
    if (water) {
      if (tex === 'fire_water_bolt') sprite.setDisplaySize(40, 20);
      else sprite.setTint(0x38bdf8);
    }
    this.s.projectiles.push({
      sprite,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      radius,
      lifeMs,
      pierceLeft,
      explosiveRadius,
      fromEnemy: false,
      hitIds: new Set(),
      trailTimer: 0,
      chainLightning,
      exposesEnemies,
      water,
      source: this.s.dmgSource,
    });
  }

  updateAllies(dtMs: number, dtSec: number) {
    this.s.dmgSource = 'ally';
    const n = this.s.allies.length;
    for (let i = 0; i < n; i++) {
      const a = this.s.allies[i];
      a.angle += dtSec * 1.45;
      const targetAngle = a.angle + (i / n) * Math.PI * 2;
      const tx = this.s.player.x + Math.cos(targetAngle) * a.def.orbitRadius;
      const ty = this.s.player.y + Math.sin(targetAngle) * a.def.orbitRadius;
      const dx = tx - a.sprite.x;
      a.sprite.x = Phaser.Math.Linear(a.sprite.x, tx, 0.22);
      a.sprite.y = Phaser.Math.Linear(a.sprite.y, ty, 0.22);
      if (Math.abs(dx) > 1.5) a.sprite.setFlipX(dx < 0);
      a.sprite.setDepth(10 + a.sprite.y / 400);
      a.shadow.setPosition(a.sprite.x, a.sprite.y + 15);

      a.fireTimer -= dtMs * this.s.fireRateMult;
      if (a.fireTimer <= 0) {
        const enemy = this.s.enemySys.findTargetEnemy(a.sprite.x, a.sprite.y, 440);
        if (enemy) {
          // Boto Guardião: twice as fast and twice as strong while the tide is up.
          const tide = a.def.id === 'boto' && this.s.hazard.tideUp ? 2 : 1;
          a.fireTimer = a.def.fireCooldownMs / tide;
          if (a.def.id === 'rede') this.castCommunityNet();
          // Brigadista: the water jet also puts out any fire around them.
          if (a.def.id === 'brigadista') this.s.fire.extinguishAround(a.sprite.x, a.sprite.y, 150, true);
          const ang = Math.atan2(enemy.sprite.y - a.sprite.y, enemy.sprite.x - a.sprite.x);
          this.firePlayerProjectile(
            TEXTURE_KEYS.projAlly,
            a.sprite.x,
            a.sprite.y - 6,
            ang,
            510,
            a.def.damage * tide * this.s.allyDamageMult * this.s.damageMult,
            8,
            950,
            a.def.id === 'journalist' ? 2 : 1,
            a.def.id === 'journalist' ? 48 : 0,
          );
        }
      }
    }
  }

  /** Rede Comunitária: the net snares every enemy close to the player for a moment. */
  castCommunityNet() {
    const R = 120;
    let caught = 0;
    for (const e of this.s.enemies) {
      if (Math.hypot(e.sprite.x - this.s.player.x, e.sprite.y - this.s.player.y) > R) continue;
      e.rootedMs = Math.max(e.rootedMs, NET_ROOT_MS);
      caught++;
    }
    if (caught > 0) this.s.fx.spawnRing(this.s.player.x, this.s.player.y, R, 0x5eead4, 300);
  }

  /** Ciclovia Solar: drop glowing segments while moving; enemies inside take damage-over-time. */
  updateCicloviaSolar(dtMs: number, rate: number) {
    const lv = this.s.weaponLevels.ciclovia_solar ?? 0;
    for (let i = this.s.trailSegs.length - 1; i >= 0; i--) {
      this.s.trailSegs[i].lifeMs -= dtMs;
      if (this.s.trailSegs[i].lifeMs <= 0) this.s.trailSegs.splice(i, 1);
    }
    if (lv > 0) {
      this.s.weaponCooldowns.ciclovia_solar -= dtMs * rate;
      const moving = Math.hypot(this.s.playerVx, this.s.playerVy) > 40;
      if (moving && this.s.weaponCooldowns.ciclovia_solar <= 0) {
        this.s.weaponCooldowns.ciclovia_solar = WEAPONS_BY_ID.ciclovia_solar.baseCooldownMs;
        this.s.trailSegs.push({ x: this.s.player.x, y: this.s.player.y + 10, lifeMs: 2800 + lv * 400 });
      }
    }

    const trailEvolved = this.s.evolvedWeapons.has('ciclovia_solar');
    const r = 30 * this.s.areaMult * (trailEvolved ? 1.3 : 1);
    const g = this.s.trailGfx;
    g.clear();
    for (const seg of this.s.trailSegs) {
      const a = Math.min(1, seg.lifeMs / 600);
      g.fillStyle(0xfacc15, 0.28 * a);
      g.fillCircle(seg.x, seg.y, r);
      g.fillStyle(0xfef9c3, 0.5 * a);
      g.fillCircle(seg.x, seg.y, r * 0.38);
    }

    // Damage tick every 250 ms against every enemy touching any segment.
    if (!this.s.trailSegs.length || lv === 0) return;
    this.s.trailTickMs -= dtMs;
    if (this.s.trailTickMs > 0) return;
    this.s.trailTickMs = 250;
    const dmg =
      WEAPONS_BY_ID.ciclovia_solar.baseDamage * (1 + (lv - 1) * 0.25) * this.s.damageMult * 0.9 * (trailEvolved ? 1.6 : 1); // v5.9: was 0.5 (still ~1–6% of damage in the audit)
    for (let i = this.s.enemies.length - 1; i >= 0; i--) {
      const e = this.s.enemies[i];
      const reach = r + e.radius;
      if (this.s.trailSegs.some((seg) => Math.abs(seg.x - e.sprite.x) < reach && Math.abs(seg.y - e.sprite.y) < reach)) {
        this.s.enemySys.damageEnemy(e, i, dmg);
      }
    }
  }

  /** Bomba de Sementes: lob seed bombs at enemies; the burst damages and roots everything inside. */
  updateSeedBomb(dtMs: number, rate: number) {
    const lv = this.s.weaponLevels.seed_bomb ?? 0;
    if (lv === 0) return;
    this.s.weaponCooldowns.seed_bomb -= dtMs * rate;
    if (this.s.weaponCooldowns.seed_bomb > 0) return;
    const def = WEAPONS_BY_ID.seed_bomb;
    const inRange = this.s.enemies.filter((e) => Math.hypot(e.sprite.x - this.s.player.x, e.sprite.y - this.s.player.y) < 430);
    if (!inRange.length) {
      this.s.weaponCooldowns.seed_bomb = 300; // retry soon instead of wasting the throw
      return;
    }
    this.s.weaponCooldowns.seed_bomb = def.baseCooldownMs * Math.pow(0.92, lv - 1);
    const seedEvolved = this.s.evolvedWeapons.has('seed_bomb');
    const rootMs = seedEvolved ? 2500 : 1500;
    const count = 1 + (lv >= 3 ? 1 : 0) + (lv >= 5 ? 1 : 0) + (seedEvolved ? 1 : 0);
    const radius = (70 + lv * 8) * this.s.areaMult;
    const dmg = def.baseDamage * (1 + (lv - 1) * 0.25) * this.s.damageMult;
    for (let k = 0; k < count; k++) {
      const target = Phaser.Utils.Array.GetRandom(inRange);
      const tx = target.sprite.x;
      const ty = target.sprite.y;
      const bomb = this.s.add
        .circle(this.s.player.x, this.s.player.y - 20, 9, 0xa16207)
        .setStrokeStyle(3, 0x0d261e)
        .setDepth(60);
      this.s.tweens.add({ targets: bomb, x: tx, y: ty, duration: 520, ease: 'Quad.easeIn' });
      this.s.tweens.add({
        targets: bomb,
        scale: 1.6,
        duration: 260,
        yoyo: true,
        ease: 'Sine.easeOut',
        onComplete: () => {
          bomb.destroy();
          if (!this.s.running) return;
          this.s.fx.spawnRing(tx, ty, radius, 0x84cc16, 320);
          this.s.fx.spawnDebrisBurst(tx, ty, 0x65a30d, 8, 150);
          // Tween callbacks run outside updateWeapons: credit the bomb explicitly.
          const prevSource = this.s.dmgSource;
          this.s.dmgSource = 'seed_bomb';
          for (let i = this.s.enemies.length - 1; i >= 0; i--) {
            const e = this.s.enemies[i];
            if (Math.hypot(e.sprite.x - tx, e.sprite.y - ty) <= radius + e.radius) {
              e.rootedMs = Math.max(e.rootedMs, rootMs);
              this.s.enemySys.damageEnemy(e, i, dmg);
            }
          }
          this.s.dmgSource = prevSource;
        },
      });
    }
  }

  /**
   * Avião-Tanque (Map 3 reward): a water bomber strafes a line through the nearest enemy. Everything
   * under the curtain takes damage, and every fire it crosses goes out.
   */
  /** Caneta da Reforma (Map 4 reward): stamps "LEI" on the densest nearby group — area damage + a short stun. */
  /**
   * Where aimed shots leave the hero: his casting fist, at chest height on the side facing the target.
   * Offsets come from the cast frame of gabriel_sheet (fist ~44 px ahead, ~106 px above the 0.78 origin
   * on a 256 px frame), scaled with the sprite. The anchor itself sits at hip height.
   */
  handPoint(tx: number): { x: number; y: number } {
    const p = this.s.player;
    const k = this.s.playerBaseScale / 0.41; // base scale, so dash squash doesn't move the hand
    const dx = tx - p.x;
    const side = Math.abs(dx) < 8 ? (p.flipX ? -1 : 1) : Math.sign(dx);
    return { x: p.x + side * 18 * k, y: p.y - 43 * k };
  }

  updateCanetaReforma(dtMs: number, rate: number) {
    const lv = this.s.weaponLevels.caneta_reforma ?? 0;
    if (lv === 0) return;
    this.s.weaponCooldowns.caneta_reforma -= dtMs * rate;
    if (this.s.weaponCooldowns.caneta_reforma > 0) return;
    const reach = 520;
    const near = this.s.enemies.filter((e) => Math.hypot(e.sprite.x - this.s.player.x, e.sprite.y - this.s.player.y) < reach);
    if (near.length === 0) {
      this.s.weaponCooldowns.caneta_reforma = 400;
      return;
    }
    const def = WEAPONS_BY_ID.caneta_reforma;
    const evolved = this.s.evolvedWeapons.has('caneta_reforma');
    this.s.weaponCooldowns.caneta_reforma = def.baseCooldownMs * Math.pow(0.9, lv - 1);
    const R = (95 + lv * 10) * this.s.areaMult;
    const rootMs = evolved ? 1100 : 550;

    // Pick the densest cluster among the nearest enemies; evolved ("Canetada Final") stamps the 2 densest spots.
    const findDensest = (exclude?: { x: number; y: number }, minDist = 0) => {
      let best: (typeof near)[number] | null = null;
      let bestCount = -1;
      let checked = 0;
      for (const c of near) {
        if (exclude && Math.hypot(c.sprite.x - exclude.x, c.sprite.y - exclude.y) < minDist) continue;
        if (++checked > 12) break;
        let n = 0;
        for (const o of near) if (Math.hypot(o.sprite.x - c.sprite.x, o.sprite.y - c.sprite.y) <= R) n++;
        if (n > bestCount) {
          bestCount = n;
          best = c;
        }
      }
      return best;
    };

    const best1 = findDensest();
    if (!best1) return;
    const spots: { x: number; y: number }[] = [{ x: best1.sprite.x, y: best1.sprite.y }];
    if (evolved && near.length > 1) {
      const best2 =
        findDensest(spots[0], R * 0.9) ??
        near
          .filter((e) => e !== best1)
          .sort(
            (a, b) =>
              Math.hypot(b.sprite.x - spots[0].x, b.sprite.y - spots[0].y) -
              Math.hypot(a.sprite.x - spots[0].x, a.sprite.y - spots[0].y),
          )[0];
      if (best2) spots.push({ x: best2.sprite.x, y: best2.sprite.y });
    }

    const dmg = def.baseDamage * (1 + (lv - 1) * 0.25) * this.s.damageMult;
    this.s.fx.safeShake(evolved ? 95 : 70, evolved ? 0.004 : 0.003);
    const prevSource = this.s.dmgSource;
    this.s.dmgSource = 'caneta_reforma';

    for (const spot of spots) {
      const { x: cx, y: cy } = spot;
      if (this.s.textures.exists('congress_lei_stamp')) {
        const stamp = this.s.add.image(cx, cy, 'congress_lei_stamp').setDisplaySize(R * 2.4, R * 2.4).setDepth(31).setAlpha(0);
        if (evolved) stamp.setTint(0xfef08a);
        const target = stamp.scale;
        stamp.setScale(target * 1.6);
        this.s.tweens.add({ targets: stamp, scale: target, alpha: 0.95, duration: 140, ease: 'Quad.easeIn' });
        this.s.tweens.add({ targets: stamp, alpha: 0, delay: 360, duration: 380, onComplete: () => stamp.destroy() });
        if (evolved) this.s.fx.spawnRing(cx, cy, R * 1.05, 0xfacc15, 420);
      } else {
        this.s.fx.spawnRing(cx, cy, R, evolved ? 0xfacc15 : 0x34d399, 360);
      }

      let bonusGrat = 0;
      for (let i = this.s.enemies.length - 1; i >= 0; i--) {
        const e = this.s.enemies[i];
        if (Math.hypot(e.sprite.x - cx, e.sprite.y - cy) <= R + e.radius) {
          const wasAlive = e.hp > 0;
          const isCamp = e.kind === 'camp';
          e.rootedMs = Math.max(e.rootedMs, rootMs);
          this.s.enemySys.damageEnemy(e, i, dmg);
          if (evolved && !isCamp && wasAlive && e.hp <= 0) {
            bonusGrat += this.s.addGratitude(2);
          }
        }
      }
      if (bonusGrat > 0) {
        this.s.fx.spawnFloatingText(cx, cy - 42, `+${bonusGrat} ✦`, '#fde047', 16);
      }
    }
    this.s.dmgSource = prevSource;
  }

  /** Speed multiplier for enemies standing in Esquadrilha da Chuva rain puddles (−40% speed). */
  rainSlowMult(x: number, y: number): number {
    const puddles = this.s.rainPuddles;
    for (let i = 0; i < puddles.length; i++) {
      const p = puddles[i];
      const dx = x - p.x;
      const dy = y - p.y;
      if (dx * dx + dy * dy <= p.radius * p.radius) return 0.6;
    }
    return 1;
  }

  /** Updates & draws active Esquadrilha da Chuva rain puddles (4 s duration, extinguishes fires periodically). */
  private updateRainPuddles(dtMs: number) {
    const puddles = this.s.rainPuddles;
    const g = this.s.rainPuddleGfx;
    if (!puddles.length) {
      return;
    }
    g.clear();
    const t = this.s.timeSurvivedSec;
    for (let i = puddles.length - 1; i >= 0; i--) {
      const p = puddles[i];
      p.lifeMs -= dtMs;
      if (p.lifeMs <= 0) {
        puddles.splice(i, 1);
        continue;
      }
      if (this.s.fire.active) {
        p.extAccMs += dtMs;
        if (p.extAccMs >= 400) {
          p.extAccMs = 0;
          this.s.fire.extinguishAround(p.x, p.y, p.radius + 16, true);
        }
      }
      const fade = Math.min(1, p.lifeMs / 700);
      const pulse = 0.92 + Math.sin(t * 5 + i) * 0.08;
      const rx = p.radius * 2 * pulse;
      const ry = p.radius * 1.55 * pulse;
      g.fillStyle(0x0284c7, 0.24 * fade);
      g.fillEllipse(p.x, p.y, rx, ry);
      g.fillStyle(0x38bdf8, 0.22 * fade);
      g.fillEllipse(p.x, p.y, rx * 0.68, ry * 0.68);
      g.lineStyle(2.5, 0xbae6fd, 0.55 * fade);
      g.strokeEllipse(p.x, p.y, rx * 0.86, ry * 0.86);
    }
    if (!puddles.length) g.clear();
  }

  private launchBomberStrafe(tx: number, ty: number, ang: number, dmg: number, halfWidth: number, evolved: boolean) {
    const L = 760;
    const x1 = tx - Math.cos(ang) * L;
    const y1 = ty - Math.sin(ang) * L;
    const x2 = tx + Math.cos(ang) * L;
    const y2 = ty + Math.sin(ang) * L;
    const right = Math.cos(ang) >= 0;
    const hasArt = this.s.textures.exists('fire_water_bomber');
    const plane = hasArt
      ? this.s.add.image(x1, y1, 'fire_water_bomber').setScale(evolved ? 1.12 : 1.05).setDepth(88).setFlipX(right).setRotation(right ? ang : ang - Math.PI)
      : this.s.add.image(x1, y1, '__WHITE').setDisplaySize(70, 30).setTint(0xef4444).setDepth(88).setRotation(ang);
    const hit = new Set<number>();
    let dropAcc = 0;
    let puddleAcc = 0;
    let lastX = x1;
    let lastY = y1;
    const puddleR = Math.round(halfWidth * 0.78);
    this.s.tweens.add({
      targets: plane,
      x: x2,
      y: y2,
      duration: 1000,
      ease: 'Linear',
      onUpdate: () => {
        if (!this.s.running || this.s.paused) return;
        const px = plane.x;
        const py = plane.y;
        const stepDist = Math.hypot(px - lastX, py - lastY);
        dropAcc += stepDist;
        puddleAcc += stepDist;
        lastX = px;
        lastY = py;
        if (dropAcc >= 80) {
          dropAcc = 0;
          if (this.s.textures.exists('fire_water_curtain')) {
            const curtain = this.s.add
              .image(px, py, 'fire_water_curtain')
              .setRotation(ang)
              .setDisplaySize(120, halfWidth * 2.2)
              .setDepth(30)
              .setAlpha(0.85);
            this.s.tweens.add({ targets: curtain, alpha: 0, duration: 650, onComplete: () => curtain.destroy() });
          } else {
            this.s.fx.spawnRing(px, py, halfWidth, 0x7dd3fc, 300);
          }
          this.s.fire.extinguishAround(px, py, halfWidth + 30, true);
        }
        if (evolved && puddleAcc >= 135) {
          puddleAcc = 0;
          if (this.s.rainPuddles.length >= 48) this.s.rainPuddles.shift();
          this.s.rainPuddles.push({
            x: px,
            y: py,
            radius: puddleR,
            lifeMs: 4000,
            maxLifeMs: 4000,
            extAccMs: 0,
          });
          this.s.fire.extinguishAround(px, py, puddleR + 16, true);
          if (this.s.textures.exists('fire_water_splash')) {
            const splash = this.s.add
              .image(px, py, 'fire_water_splash')
              .setDisplaySize(puddleR * 1.4, puddleR * 1.4)
              .setDepth(29)
              .setAlpha(0.8);
            const targetScale = splash.scale * 1.3;
            this.s.tweens.add({
              targets: splash,
              scale: targetScale,
              alpha: 0,
              duration: 340,
              ease: 'Sine.easeOut',
              onComplete: () => splash.destroy(),
            });
          }
        }
        const prevSource = this.s.dmgSource;
        this.s.dmgSource = 'aviao_tanque';
        for (let i = this.s.enemies.length - 1; i >= 0; i--) {
          const e = this.s.enemies[i];
          if (hit.has(e.id)) continue;
          if (Math.hypot(e.sprite.x - px, e.sprite.y - py) <= halfWidth + e.radius) {
            hit.add(e.id);
            e.vxKnock += Math.cos(ang) * 160;
            e.vyKnock += Math.sin(ang) * 160;
            this.s.enemySys.damageEnemy(e, i, dmg);
          }
        }
        this.s.dmgSource = prevSource;
      },
      onComplete: () => plane.destroy(),
    });
  }

  updateAviaoTanque(dtMs: number, rate: number) {
    this.updateRainPuddles(dtMs);
    const lv = this.s.weaponLevels.aviao_tanque ?? 0;
    if (lv === 0) return;
    this.s.weaponCooldowns.aviao_tanque -= dtMs * rate;
    if (this.s.weaponCooldowns.aviao_tanque > 0) return;
    const target = this.s.enemySys.findTargetEnemy(this.s.player.x, this.s.player.y, 620);
    if (!target) {
      this.s.weaponCooldowns.aviao_tanque = 400;
      return;
    }
    const def = WEAPONS_BY_ID.aviao_tanque;
    const evolved = this.s.evolvedWeapons.has('aviao_tanque');
    this.s.weaponCooldowns.aviao_tanque = def.baseCooldownMs * Math.pow(0.9, lv - 1);
    const dmg = def.baseDamage * (1 + (lv - 1) * 0.25) * this.s.damageMult;
    const halfWidth = (58 + lv * 8) * this.s.areaMult;
    const tx = target.sprite.x;
    const ty = target.sprite.y;
    const ang = Math.atan2(ty - this.s.player.y, tx - this.s.player.x);
    soundEngine.playShot();
    if (evolved) {
      // Esquadrilha da Chuva: two water bombers cross in an X through the target, leaving 4 s rain puddles.
      this.launchBomberStrafe(tx, ty, ang - Math.PI / 4, dmg, halfWidth, true);
      this.launchBomberStrafe(tx, ty, ang + Math.PI / 4, dmg, halfWidth, true);
    } else {
      this.launchBomberStrafe(tx, ty, ang, dmg, halfWidth, false);
    }
  }
}
