import { skinAnimKey } from '../mapArt';
import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../../assetManifest';

import { ENEMIES, type EnemyKind } from '../../../data/enemies';
import { getBossTriggerDistrictThresholds } from '../../../data/mapRegistry';
import type { MedalId } from '../../../data/medals';
import { rand, randFloat, randInt } from '../../../services/seed';
import { GABRIEL_BARKS_BOSS } from '../../../data/barks';
import { gameBus } from '../../eventBus';
import { soundEngine } from '../../../services/audio';
import { haptics } from '../../../services/haptics';
import {
  WORLD_SIZE,
  AIM_TELEGRAPH_MS,
  MAX_ACTIVE_SHOOTERS,
  LUNGE_WINDUP_MS,
  OLE_MELEE_WINDOW_MS,
  BOSS_MIN_AT_SEC,
  SCORE_KILL_MULT,
  SCORE_BOSS,
  HORDE_INTERVAL_SEC,
  MAX_OPEN_HOTSPOTS,
  HOTSPOT_EMPTY_GAP_SEC,
  EnemyEntity,
} from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

/** Enemy spawning, AI, damage, separation and enemy bullets. */
export class EnemySystem {
  private readonly spatialGrid = new Map<number, EnemyEntity[]>();
  private readonly usedGridKeys: number[] = [];
  private readonly shooterCandidates: { id: number; d: number }[] = [];
  private readonly activeShooters = new Set<number>();
  private readonly stepDustTimers = new Map<number, number>();
  private aimDrawn = false;

  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  spawnEnemy(kind: EnemyKind, isElite = false, customPos?: { x: number; y: number }) {
    const def = ENEMIES[kind];
    const cam = this.s.cameras.main;
    const visMax = Math.max(cam.width / cam.zoom, cam.height / cam.zoom);
    const spawnDist = visMax * 0.56 + 75;
    const angle = randFloat(0, Math.PI * 2);
    const x = customPos
      ? Phaser.Math.Clamp(customPos.x, 70, WORLD_SIZE - 70)
      : Phaser.Math.Clamp(this.s.player.x + Math.cos(angle) * spawnDist, 70, WORLD_SIZE - 70);
    const y = customPos
      ? Phaser.Math.Clamp(customPos.y, 70, WORLD_SIZE - 70)
      : Phaser.Math.Clamp(this.s.player.y + Math.sin(angle) * spawnDist, 70, WORLD_SIZE - 70);

    const minutes = this.s.threatSec / 60;
    // Quadratic enemy HP scaling matches multiplicative player power!
    const hpScale = (1 + 0.24 * minutes + 0.055 * minutes * minutes) * (isElite ? 3.8 : 1);
    const speedScale = 1 + Math.min(0.45, minutes * 0.055);
    const slowMult = 1 - this.s.enemySlowPct;

    const scaleMap: Record<EnemyKind, number> = {
      lobbyist: 0.27,
      mercenary: 0.29,
      disinfo_bot: 0.24,
      influencer: 0.27,
      enforcer: 0.31,
      boss_baron: 0.46,
      camp: 0.78,
    };
    const animMap: Record<EnemyKind, string> = {
      lobbyist: 'enemy_lobbyist_run',
      mercenary: 'enemy_mercenary_run',
      disinfo_bot: 'enemy_bot_hover',
      influencer: 'enemy_influencer_run',
      enforcer: 'enemy_enforcer_run',
      boss_baron: 'enemy_boss_walk',
      camp: '',
    };
    const baseScale = scaleMap[kind] * (isElite ? 1.32 : 1);
    const resolveWalk4f = (baseAnim: string): string | null => {
      const suffixKey = `${baseAnim}_walk_4f`;
      if (this.s.anims.exists(suffixKey)) return suffixKey;
      const replacedKey = baseAnim.replace(/_(run|walk|hover)$/, '_walk_4f');
      if (replacedKey !== baseAnim && this.s.anims.exists(replacedKey)) return replacedKey;
      return null;
    };
    // Phase-pack enemies fall back to a tinted lobbyist/mercenary only if neither base nor 4-frame sheet exists.
    let textureKey = def.textureKey;
    let animKey = animMap[kind];
    let baseTint: number | null = null;
    const baseWalk4f = resolveWalk4f(animKey);
    if ((!this.s.textures.exists(textureKey) || !this.s.anims.exists(animKey)) && !baseWalk4f) {
      const fallback = kind === 'enforcer' ? 'mercenary' : 'lobbyist';
      textureKey = ENEMIES[fallback].textureKey;
      animKey = animMap[fallback];
      baseTint = kind === 'enforcer' ? 0x93c5fd : 0xe9a8ff;
    }
    // Map skin: the map's own sheet if it landed (preferring 4-frame walk if registered),
    // else the Map 1 sprite (preferring 4-frame walk if registered) with the map's tint.
    const skinned = this.s.skin(textureKey);
    const skin4fA = skinned !== textureKey ? skinAnimKey(skinned, `${animKey}_walk_4f`) : '';
    const replaced4f = animKey.replace(/_(run|walk|hover)$/, '_walk_4f');
    const skin4fB = skinned !== textureKey && replaced4f !== animKey ? skinAnimKey(skinned, replaced4f) : '';
    const skinBase = skinned !== textureKey ? skinAnimKey(skinned, animKey) : '';
    if (skin4fA && this.s.anims.exists(skin4fA)) {
      animKey = skin4fA;
      textureKey = skinned;
      baseTint = null;
    } else if (skin4fB && this.s.anims.exists(skin4fB)) {
      animKey = skin4fB;
      textureKey = skinned;
      baseTint = null;
    } else if (skinBase && this.s.anims.exists(skinBase)) {
      animKey = skinBase;
      textureKey = skinned;
      baseTint = null;
    } else {
      const walk4f = resolveWalk4f(animKey);
      if (walk4f) {
        animKey = walk4f;
        if (this.s.textures.exists(walk4f)) textureKey = walk4f;
      }
      if (baseTint === null) {
        baseTint = this.s.skinTint(def.textureKey);
      }
    }

    const shadow = this.s.add
      .image(x, y + 20, TEXTURE_KEYS.shadowOval)
      .setScale(isElite ? 1.0 : 0.72)
      .setDepth(5);
    const sprite = this.s.add
      .sprite(x, y, textureKey, 0)
      .setScale(baseScale)
      .setOrigin(0.5, 0.78)
      .setDepth(10 + y / 400);
    sprite.play(animKey);

    if (isElite) {
      sprite.setTint(0xfde047);
    } else if (baseTint !== null) {
      sprite.setTint(baseTint);
    }

    const maxHp = Math.round(def.baseHp * hpScale);

    this.s.enemies.push({
      id: this.s.nextId++,
      kind,
      sprite,
      shadow,
      baseScale,
      hp: maxHp,
      maxHp,
      speed: def.baseSpeed * speedScale * slowMult * (isElite ? 1.08 : 1) * this.s.enemySpeedPactMult,
      damage: Math.round(
        def.contactDamage * (this.s.threatSec < 45 ? 0.72 : 1) * (1 + minutes * 0.14) * (isElite ? 1.35 : 1),
      ),
      radius: (def.radius + 4) * (isElite ? 1.25 : 1),
      shootTimer: def.shootCooldownMs ? randInt(900, def.shootCooldownMs) : 99999,
      shootAnimTimerMs: 0,
      flashTimer: 0,
      vxKnock: 0,
      vyKnock: 0,
      wobbleSeed: randFloat(0, Math.PI * 2),
      isBoss: false,
      isElite,
      bossPatternIdx: 0,
      bossChargeTimer: 0,
      bossChargeVx: 0,
      bossChargeVy: 0,
      exposedSec: 0,
      rootedMs: 0,
      shieldedMs: 0,
      pulseTimerMs: randInt(800, 1800),
      baseTint,
      windupMs: 0,
      lungeCdMs: randInt(1500, 4000),
      pendingDmg: 0,
      dmgPopTimerMs: 0,
    });
  }

  /** Map 3: a stationary mining camp. It's an enemy so every weapon can wear it down; it never moves or touches. */
  spawnCamp(x: number, y: number): number {
    const def = ENEMIES.camp;
    const [campTex, campFrame] = this.s.textures.exists(def.textureKey)
      ? [def.textureKey, undefined]
      : this.s.resolveTexture(TEXTURE_KEYS.propBarricade);
    const shadow = this.s.add
      .image(x, y + 30, TEXTURE_KEYS.shadowOval)
      .setScale(2.2, 1.4)
      .setDepth(5);
    const baseScale = campTex === def.textureKey ? 0.78 : 1.4;
    const sprite = this.s.add
      .sprite(x, y, campTex, campFrame)
      .setScale(baseScale)
      .setOrigin(0.5, 0.62)
      .setDepth(9 + y / 400);
    const id = this.s.nextId++;
    this.s.enemies.push({
      id,
      kind: 'camp',
      sprite,
      shadow,
      baseScale,
      hp: def.baseHp,
      maxHp: def.baseHp,
      speed: 0,
      damage: 0,
      radius: def.radius,
      shootTimer: 99999,
      shootAnimTimerMs: 0,
      flashTimer: 0,
      vxKnock: 0,
      vyKnock: 0,
      wobbleSeed: 0,
      isBoss: false,
      isElite: false,
      bossPatternIdx: 0,
      bossChargeTimer: 0,
      bossChargeVx: 0,
      bossChargeVy: 0,
      exposedSec: 0,
      rootedMs: 0,
      shieldedMs: 0,
      pulseTimerMs: 99999,
      baseTint: null,
      windupMs: 0,
      lungeCdMs: 99999,
      pendingDmg: 0,
      dmgPopTimerMs: 0,
    });
    return id;
  }

  /** Tint an enemy rests at between hit flashes (elite > shielded > exposed > placeholder). */
  applyEnemyRestTint(e: EnemyEntity) {
    if (e.isElite) e.sprite.setTint(0xfde047);
    else if (e.shieldedMs > 0) e.sprite.setTint(0xc084fc);
    else if (e.exposedSec > 0) e.sprite.setTint(0x7dd3fc);
    else if (e.baseTint !== null) e.sprite.setTint(e.baseTint);
    else e.sprite.clearTint();
  }

  damageEnemy(enemy: EnemyEntity, index: number, rawDamage: number) {
    const exposedMult = enemy.exposedSec > 0 ? 1.3 : 1;
    const shieldMult = enemy.shieldedMs > 0 ? 0.6 : 1;
    const campMult = enemy.kind === 'camp' ? this.s.campDamageMult : 1;
    const dmg = Math.max(1, Math.round(rawDamage * exposedMult * shieldMult * campMult));
    this.s.damageBySource[this.s.dmgSource] =
      (this.s.damageBySource[this.s.dmgSource] ?? 0) + Math.min(dmg, Math.max(0, enemy.hp));
    enemy.hp -= dmg;
    enemy.flashTimer = 90;
    enemy.sprite.setTintFill(0xffffff);
    enemy.sprite.setScale(enemy.baseScale * 1.2, enemy.baseScale * 0.82);
    soundEngine.playHit();

    if (dmg >= 60 || enemy.isBoss) {
      haptics.trigger('crit');
    } else {
      haptics.trigger('hit');
    }

    // Merge damage numbers per enemy over a 220ms window so dense swarms stay crisp!
    enemy.pendingDmg += dmg;
    if (enemy.dmgPopTimerMs <= 0) {
      enemy.dmgPopTimerMs = 220;
    }

    if (enemy.hp <= 0) {
      const ex = enemy.sprite.x;
      const ey = enemy.sprite.y;
      const def = ENEMIES[enemy.kind];
      const totalPop = enemy.pendingDmg;
      this.stepDustTimers.delete(enemy.id);
      enemy.sprite.destroy();
      enemy.shadow.destroy();
      this.s.enemies.splice(index, 1);
      if (enemy.kind === 'camp') {
        this.s.fx.spawnDebrisBurst(ex, ey, 0x78716c, 18, 220);
        this.s.pickupSys.spawnPickup(ex, ey, 'xp', def.xpValue);
        this.s.fire.onCampDestroyed(enemy.id, ex, ey);
        return;
      }
      this.s.vote.onEnemyKilled(enemy);
      // Map 3: a wrecked excavator sometimes leaves its cell burning.
      if (enemy.kind === 'lobbyist' && rand() < 0.12) this.s.fire.igniteAt(ex, ey);

      if (totalPop >= 45 || enemy.isBoss || enemy.isElite) {
        this.s.fx.spawnFloatingText(ex, ey - enemy.radius - 12, `${totalPop}!`, '#fde047', enemy.isBoss ? 20 : 15);
      }

      this.s.enemiesDefeated++;
      this.s.addScore(
        enemy.isBoss ? SCORE_BOSS : Math.round(def.scoreValue * SCORE_KILL_MULT * (enemy.isElite ? 4 : 1)),
      );
      soundEngine.playEnemyDefeat();

      const debrisColor =
        enemy.kind === 'lobbyist'
          ? 0x475569
          : enemy.kind === 'mercenary'
            ? 0xef4444
            : enemy.kind === 'disinfo_bot'
              ? 0xc084fc
              : 0xfacc15;
      this.s.fx.spawnDebrisBurst(
        ex,
        ey,
        debrisColor,
        enemy.isBoss ? 24 : enemy.isElite ? 12 : 6,
        enemy.isBoss ? 270 : 155,
      );
      this.s.fx.spawnRing(ex, ey, enemy.isBoss ? 210 : enemy.isElite ? 90 : 34, debrisColor, 260);
      this.s.pickupSys.spawnPickup(ex, ey, 'xp', def.xpValue * (enemy.isElite ? 3 : 1));
      if (this.s.enemyGratDropChance > 0 && rand() < this.s.enemyGratDropChance) {
        this.s.pickupSys.spawnPickup(ex + 10, ey - 8, 'gratitude', 3);
      }

      if (enemy.isElite) {
        // Elite drops a juicy +10 Gratitude chest!
        this.s.pickupSys.spawnPickup(ex + 14, ey, 'gratitude', 5);
        this.s.pickupSys.spawnPickup(ex - 14, ey, 'gratitude', 5);
        this.s.fx.spawnFloatingText(ex, ey - 30, 'ELITE +10 ✦!', '#fde047', 17);
        soundEngine.playGratitudeBurst();
      }

      if (enemy.isBoss) {
        this.s.fx.triggerHitStop(48);
        this.s.fx.safeShake(280, 0.011);
        haptics.trigger('law');
        this.s.bosses.endArenaLock(true);
        this.s.lastBossDefeatedAtSec = this.s.timeSurvivedSec;
        this.s.bossesDefeated++;

        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          this.s.pickupSys.spawnPickup(ex + Math.cos(a) * 38, ey + Math.sin(a) * 38, 'gratitude', 6);
        }
        this.s.pickupSys.spawnPickup(ex, ey, 'chest', 3);
        this.s.mandate.advancePhase();

        const isFinal = Boolean(enemy.bossDef?.isFinalBoss);
        if (isFinal) this.s.checkMedal(`boss_${this.s.mapDef.id}` as MedalId);
        gameBus.emit('arena:boss_loot', { mapId: this.s.mapDef.id, isFinalBoss: isFinal });
        this.s.fx.spawnFloatingText(ex, ey - 44, `+${isFinal ? 12 : 6} 💎`, '#38bdf8', 18);
        this.s.playerSys.triggerPose('victory', 750);
        const bark = Phaser.Utils.Array.GetRandom(GABRIEL_BARKS_BOSS);
        this.s.fx.showVignette(bark[this.s.lang]);
        this.s.mandate.addSolarpunkProgress(isFinal ? 15 : 8, ex, ey, 540, isFinal);
        if (!isFinal) {
          this.s.fx.showBanner(
            this.s.lang === 'pt'
              ? `${enemy.bossDef?.name.pt ?? 'CHEFE'} DERROTADO! +36 ✦`
              : `${enemy.bossDef?.name.en ?? 'BOSS'} DEFEATED! +36 ✦`,
            '🏆',
          );
          soundEngine.playGratitudeBurst();
        }
      }
    }
  }

  updateSpawners(dtMs: number) {
    this.s.fx.updateHints(dtMs);
    if (this.s.endlessMode) {
      this.s.mandate.updateOvertime();
      if (!this.s.running) return;
    }
    const incompleteCount = this.s.mapDef.districts.length - this.s.mandate.completedDistrictCount();
    const desiredHotspots = incompleteCount > 0 ? Math.min(MAX_OPEN_HOTSPOTS, incompleteCount) : 3;
    // Always keep at least one deed on the map; the pacing gap only delays the second.
    const emptyReady =
      this.s.hotspots.length === 0 &&
      this.s.timeSurvivedSec >= this.s.nextHotspotAtSec - (this.s.mandate.hotspotGapSec() - HOTSPOT_EMPTY_GAP_SEC);
    if (emptyReady || (this.s.hotspots.length < desiredHotspots && this.s.timeSurvivedSec >= this.s.nextHotspotAtSec)) {
      let preferred = this.s.hotspotRefillQueue.shift();
      while (preferred && this.s.districtProgress[preferred].completed) preferred = this.s.hotspotRefillQueue.shift();
      this.s.mandate.spawnCivicHotspot(false, preferred);
      this.s.nextHotspotAtSec = this.s.timeSurvivedSec + this.s.mandate.hotspotGapSec();
    }

    // 3 Escalating Mandato Bosses (triggered by District milestones OR timer!) + Endless Bosses
    const completedDistricts = this.s.mandate.completedDistrictCount();
    const hasBoss = Boolean(this.s.pendingBoss) || this.s.enemies.some((e) => e.isBoss);
    if (!hasBoss) {
      if (this.s.nextBossStageIdx < this.s.mapDef.bosses.length) {
        const nextBoss = this.s.mapDef.bosses[this.s.nextBossStageIdx];
        const idx = this.s.nextBossStageIdx;
        const scale = this.s.bossTimeScale;
        const thresholds = getBossTriggerDistrictThresholds(this.s.mapDef.districts.length);
        const districtTrigger =
          this.s.timeSurvivedSec >= BOSS_MIN_AT_SEC[idx] * scale &&
          idx < thresholds.length &&
          completedDistricts >= thresholds[idx];
        if (
          this.s.bosses.bossGapElapsed() &&
          (districtTrigger || this.s.timeSurvivedSec >= nextBoss.spawnAtSec * scale)
        ) {
          this.s.nextBossStageIdx++;
          this.s.bosses.queueTelegraphedBoss(nextBoss);
        }
      } else if (this.s.endlessMode) {
        this.s.endlessBossTimerSec -= dtMs / 1000;
        if (this.s.endlessBossTimerSec <= 0 && this.s.bosses.bossGapElapsed()) {
          this.s.endlessBossTimerSec = 60;
          const idx = Math.floor(this.s.timeSurvivedSec / 95) % this.s.mapDef.bosses.length;
          this.s.bosses.queueTelegraphedBoss({ ...this.s.mapDef.bosses[idx], isFinalBoss: false });
        }
      }
    }

    // Ring Horde Wave every HORDE_INTERVAL_SEC for survivor-like tension.
    if (this.s.timeSurvivedSec >= this.s.nextHordeAtSec) {
      this.s.nextHordeAtSec += HORDE_INTERVAL_SEC;
      const count = Math.min(22, 12 + Math.floor(this.s.threatSec / 45) * 2);
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const r = 340;
        const kind: EnemyKind = i % 4 === 0 && this.s.threatSec > 40 ? 'mercenary' : 'lobbyist';
        this.spawnEnemy(kind, false, {
          x: this.s.player.x + Math.cos(ang) * r,
          y: this.s.player.y + Math.sin(ang) * r,
        });
      }
      this.s.fx.showBanner(
        this.s.lang === 'pt' ? 'CERCO DE LOBISTAS! Rompa o bloqueio!' : 'LOBBYIST RING WAVE! Break through!',
        '⚠️',
      );
    }

    // Elite Enemy every 60s (drops +10 Gratitude!)
    if (this.s.timeSurvivedSec >= this.s.nextEliteAtSec) {
      this.s.nextEliteAtSec += 60;
      const kind: EnemyKind = this.s.threatSec > 90 ? 'mercenary' : 'lobbyist';
      this.spawnEnemy(kind, true);
    }

    // Energetic opening melee density (18–24 lobbyists by 0:30, Mercenary shooters still delayed until 0:45!)
    const swarmMult = this.s.hasPact('elite_swarm') ? 1.3 : 1;
    const maxEnemies = Math.min(115, Math.round((30 + Math.floor(this.s.threatSec / 5)) * swarmMult));
    this.s.enemySpawnTimerMs -= dtMs * swarmMult;
    if (this.s.enemySpawnTimerMs <= 0 && this.s.enemies.length < maxEnemies) {
      const interval = Math.max(200, 740 - this.s.threatSec * 3.8);
      this.s.enemySpawnTimerMs = interval;

      const batch = this.s.threatSec > 90 ? 3 : this.s.threatSec > 12 ? 2 : 1;
      for (let i = 0; i < batch; i++) {
        const roll = rand();
        let kind: EnemyKind = 'lobbyist';
        if (this.s.threatSec > 65 && roll < 0.22) kind = 'disinfo_bot';
        else if (this.s.threatSec > 45 && roll < 0.38) kind = 'mercenary';
        // Phase escalation: each boss kill adds a new enemy type to the mix.
        else if (this.s.bossesDefeated >= 1 && roll < 0.46) kind = 'influencer';
        else if (this.s.bossesDefeated >= 2 && roll < 0.56) kind = 'enforcer';
        this.spawnEnemy(kind, false);
      }
    }
  }

  findTargetEnemy(fromX: number, fromY: number, maxDist = 560): EnemyEntity | null {
    // 35% Boss Priority Targeting when a boss is within 650px so bosses never hide behind mobs!
    const boss = this.s.enemies.find((e) => e.isBoss);
    if (boss && rand() < 0.35 && Math.hypot(boss.sprite.x - fromX, boss.sprite.y - fromY) <= 650) {
      return boss;
    }

    let best: EnemyEntity | null = null;
    let bestD = maxDist;
    for (const e of this.s.enemies) {
      let d = Math.hypot(e.sprite.x - fromX, e.sprite.y - fromY);
      // Camps are objectives: shot only when close and nothing nearer is threatening.
      if (e.kind === 'camp') {
        if (d > 330) continue;
        d *= 1.6;
      }
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  /** Spatial hash grid so EVERY pair of nearby enemies separates cleanly (zero stacking towers, zero per-frame allocations!) */
  applyEnemySpatialSeparation() {
    const cellSize = 64;
    const grid = this.spatialGrid;
    const used = this.usedGridKeys;
    for (let k = 0; k < used.length; k++) {
      const b = grid.get(used[k]);
      if (b) b.length = 0;
    }
    used.length = 0;

    for (const e of this.s.enemies) {
      const cx = Math.floor(e.sprite.x / cellSize);
      const cy = Math.floor(e.sprite.y / cellSize);
      const key = (cx << 16) ^ cy;
      let bucket = grid.get(key);
      if (!bucket) {
        bucket = [];
        grid.set(key, bucket);
      }
      if (bucket.length === 0) used.push(key);
      bucket.push(e);
    }

    for (const e of this.s.enemies) {
      const cx = Math.floor(e.sprite.x / cellSize);
      const cy = Math.floor(e.sprite.y / cellSize);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const bucket = grid.get(((cx + ox) << 16) ^ (cy + oy));
          if (!bucket || bucket.length === 0) continue;
          for (const other of bucket) {
            if (other.id <= e.id) continue;
            const sdx = e.sprite.x - other.sprite.x;
            const sdy = e.sprite.y - other.sprite.y;
            const minD = e.radius + other.radius;
            const sdSq = sdx * sdx + sdy * sdy;
            if (sdSq < minD * minD) {
              const sd = Math.sqrt(sdSq);
              const nx = sd > 0.01 ? sdx / sd : Math.cos(e.id);
              const ny = sd > 0.01 ? sdy / sd : Math.sin(e.id);
              const push = (minD - sd) * 0.45;
              if (!e.isBoss && e.kind !== 'camp') {
                e.sprite.x += nx * push;
                e.sprite.y += ny * push;
              }
              if (!other.isBoss && other.kind !== 'camp') {
                other.sprite.x -= nx * push;
                other.sprite.y -= ny * push;
              }
            }
          }
        }
      }
    }
  }

  updateEnemies(dtMs: number, dtSec: number) {
    if (this.aimDrawn) {
      this.s.aimGfx.clear();
      this.aimDrawn = false;
    }
    if (this.s.enemies.length === 0 && this.stepDustTimers.size > 0) {
      this.stepDustTimers.clear();
    }
    // Shooter cap: only the nearest on-screen mercenaries get to fire (reused containers, zero per-frame allocations).
    const view = this.s.cameras.main.worldView;
    const cands = this.shooterCandidates;
    cands.length = 0;
    const px = this.s.player.x;
    const py = this.s.player.y;
    for (const e of this.s.enemies) {
      if (!e.isBoss && ENEMIES[e.kind].shoots && view.contains(e.sprite.x, e.sprite.y)) {
        const dx = e.sprite.x - px;
        const dy = e.sprite.y - py;
        cands.push({ id: e.id, d: dx * dx + dy * dy });
      }
    }
    if (cands.length > MAX_ACTIVE_SHOOTERS) cands.sort((a, b) => a.d - b.d);
    const shooters = this.activeShooters;
    shooters.clear();
    const limit = Math.min(cands.length, MAX_ACTIVE_SHOOTERS);
    for (let k = 0; k < limit; k++) shooters.add(cands[k].id);
    const bulletDmg = 7 + Math.floor((this.s.threatSec / 60) * 1.1);
    const activeEscort = this.s.eventSys.getEscortTarget();

    for (let i = this.s.enemies.length - 1; i >= 0; i--) {
      const e = this.s.enemies[i];
      if (!e) continue;

      if (e.exposedSec > 0) e.exposedSec = Math.max(0, e.exposedSec - dtSec);
      if (e.shieldedMs > 0) {
        e.shieldedMs -= dtMs;
        if (e.shieldedMs <= 0 && e.flashTimer <= 0) this.applyEnemyRestTint(e);
      }

      // Influencer: pulses a shield onto every enemy nearby (purple ring = shielded crowd).
      if (e.kind === 'influencer') {
        e.pulseTimerMs -= dtMs;
        if (e.pulseTimerMs <= 0) {
          e.pulseTimerMs = 3200;
          e.shootAnimTimerMs = 420;
          const R = 210;
          this.s.fx.spawnRing(e.sprite.x, e.sprite.y, R, 0xc084fc, 420);
          for (const o of this.s.enemies) {
            if (o === e || o.isBoss) continue;
            if (Math.hypot(o.sprite.x - e.sprite.x, o.sprite.y - e.sprite.y) <= R) {
              o.shieldedMs = 3600;
              if (o.flashTimer <= 0) this.applyEnemyRestTint(o);
            }
          }
        }
      }

      // Flush merged damage numbers cleanly
      if (e.pendingDmg > 0) {
        e.dmgPopTimerMs -= dtMs;
        if (e.dmgPopTimerMs <= 0) {
          this.s.fx.spawnFloatingText(
            e.sprite.x + randInt(-8, 8),
            e.sprite.y - e.radius - 14,
            e.pendingDmg >= 55 ? `${e.pendingDmg}!` : `${e.pendingDmg}`,
            e.isBoss || e.pendingDmg >= 55 ? '#fde047' : '#ffffff',
            e.isBoss || e.pendingDmg >= 55 ? 16 : 13,
          );
          e.pendingDmg = 0;
        }
      }

      if (e.flashTimer > 0) {
        e.flashTimer -= dtMs;
        if (e.flashTimer <= 0) {
          this.applyEnemyRestTint(e);
        }
      }

      if (e.kind === 'camp') {
        e.sprite.scaleX = Phaser.Math.Linear(e.sprite.scaleX, e.baseScale, 0.22);
        e.sprite.scaleY = Phaser.Math.Linear(e.sprite.scaleY, e.baseScale, 0.22);
        continue; // structures don't move, shoot or touch
      }

      // Map 4: a Lobista de mala heads for its caucus zone (and waits there) instead of chasing you.
      // Escolta do Baú: nearby non-boss enemies target the supply cart instead of the player.
      const zt = e.zoneTarget;
      let targetX = zt ? zt.x : px;
      let targetY = zt ? zt.y : py;
      let targetingCart = false;
      if (activeEscort && !zt && !e.isBoss) {
        const cdx = activeEscort.x - e.sprite.x;
        const cdy = activeEscort.y - e.sprite.y;
        const dCartSq = cdx * cdx + cdy * cdy;
        if (dCartSq < 360 * 360) {
          const pdx = px - e.sprite.x;
          const pdy = py - e.sprite.y;
          if (dCartSq < (pdx * pdx + pdy * pdy) * 1.5625) {
            targetX = activeEscort.x;
            targetY = activeEscort.y;
            targetingCart = true;
          }
        }
      }
      const dx = targetX - e.sprite.x;
      const dy = targetY - e.sprite.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      let nx = zt && dist < 40 ? 0 : dx / dist;
      let ny = zt && dist < 40 ? 0 : dy / dist;

      if (e.kind === 'disinfo_bot') {
        const wave = Math.sin(this.s.timeSurvivedSec * 6.5 + e.wobbleSeed) * 0.58;
        nx += -ny * wave;
        ny += nx * wave;
      }

      const wade =
        this.s.hazard.speedMult(e.sprite.x, e.sprite.y, false) * this.s.weapons.rainSlowMult(e.sprite.x, e.sprite.y);
      let moveVx = nx * e.speed * wade;
      let moveVy = ny * e.speed * wade;
      if (e.rootedMs > 0) {
        e.rootedMs -= dtMs;
        const hold = e.isBoss ? 0.6 : 0;
        moveVx *= hold;
        moveVy *= hold;
      }

      if (e.shootAnimTimerMs > 0) e.shootAnimTimerMs = Math.max(0, e.shootAnimTimerMs - dtMs);

      // Melee threats: lobbyists wind up and lunge, bots dash in bursts (phase pressure beyond bullets).
      if (!e.isBoss && !e.zoneTarget && (e.kind === 'lobbyist' || e.kind === 'disinfo_bot') && e.rootedMs <= 0) {
        e.lungeCdMs -= dtMs;
        const lunger = e.kind === 'lobbyist';
        const minThreat = lunger ? 50 : 70;
        if (e.windupMs > 0) {
          e.windupMs -= dtMs;
          moveVx *= 0.15;
          moveVy *= 0.15;
          if (e.windupMs <= 0) {
            const spd = lunger ? 300 : 330;
            e.bossChargeTimer = lunger ? 300 : 420;
            e.bossChargeVx = nx * spd;
            e.bossChargeVy = ny * spd;
          }
        } else if (
          e.bossChargeTimer <= 0 &&
          e.lungeCdMs <= 0 &&
          this.s.threatSec > minThreat &&
          dist > 70 &&
          dist < (lunger ? 170 : 260)
        ) {
          e.lungeCdMs = lunger ? randInt(3800, 5600) : randInt(3000, 4500);
          e.windupMs = lunger ? LUNGE_WINDUP_MS : 220;
          if (e.flashTimer <= 0) {
            e.sprite.setTint(0xfca5a5);
            e.flashTimer = e.windupMs;
          }
        }
      }

      if (e.bossChargeTimer > 0) {
        e.bossChargeTimer -= dtMs;
        moveVx = e.bossChargeVx;
        moveVy = e.bossChargeVy;
      } else if (e.kind === 'mercenary' && dist < 175) {
        // Keep mercenaries well inside portrait screen width!
        moveVx *= 0.25;
        moveVy *= 0.25;
      } else if (e.kind === 'influencer' && dist < 240) {
        // Influencers hang back behind their crowd and back off when approached.
        const back = dist < 170 ? -0.7 : 0.1;
        moveVx *= back;
        moveVy *= back;
      }

      // Boss lunge charge, melee windup & shooter firing pose overrides (safe across 1-, 2- and 4-frame sheets!)
      const attackPose = e.shootAnimTimerMs > 0 || e.windupMs > 0 || e.bossChargeTimer > 0;
      if (attackPose) {
        if (e.sprite.anims.currentAnim && !e.sprite.anims.isPaused) {
          e.sprite.anims.pause();
          e.sprite.setFrame(Math.max(0, Math.min(1, e.sprite.texture.frameTotal - 2)));
        }
      } else if (e.sprite.anims.isPaused) {
        e.sprite.anims.resume();
      }

      e.sprite.x += (moveVx + e.vxKnock) * dtSec;
      e.sprite.y += (moveVy + e.vyKnock) * dtSec;
      e.sprite.setFlipX(dx < 0);

      const knockSpeed = Math.hypot(e.vxKnock, e.vyKnock);

      // Accurate building collision footprint so enemies NEVER stand on rooftops! (fast AABB/sq-dist early-out)
      const minD = 76 + e.radius * 0.55;
      const minDSq = minD * minD;
      for (const b of this.s.buildings) {
        const bdx = e.sprite.x - b.x;
        if (bdx >= minD || bdx <= -minD) continue;
        const bdy = e.sprite.y - b.y;
        if (bdy >= minD || bdy <= -minD) continue;
        const bdSq = bdx * bdx + bdy * bdy;
        if (bdSq > 0.01 && bdSq < minDSq) {
          const bd = Math.sqrt(bdSq);
          const bnx = bdx / bd;
          const bny = bdy / bd;
          e.sprite.x = b.x + bnx * minD;
          e.sprite.y = b.y + bny * minD;
          if (!e.isBoss && knockSpeed > 145) {
            const dot = e.vxKnock * bnx + e.vyKnock * bny;
            if (dot < 0) {
              e.vxKnock = (e.vxKnock - 2 * dot * bnx) * 0.7;
              e.vyKnock = (e.vyKnock - 2 * dot * bny) * 0.7;
              soundEngine.playRicochet();
              this.s.fx.spawnDebrisBurst(e.sprite.x, e.sprite.y, 0xfde047, 4, 120);
              this.damageEnemy(e, i, 12);
              if (!this.s.enemies[i] || this.s.enemies[i].id !== e.id) break;
            }
          }
        }
      }
      if (!this.s.enemies[i] || this.s.enemies[i].id !== e.id) continue;

      e.vxKnock *= Math.pow(0.05, dtSec);
      e.vyKnock *= Math.pow(0.05, dtSec);
      e.sprite.setDepth(10 + e.sprite.y / 400);
      e.shadow.setPosition(e.sprite.x, e.sprite.y + (e.isBoss ? 36 : 18));

      // Anti-sliding locomotion juice: vertical stride hop via originY (preserves physics y & anchored shadow),
      // squash-and-stretch, rhythmic waddle lean, and sharp attack windup/firing anticipation!
      const moveSpeed = Math.hypot(moveVx, moveVy);
      const isMoving = moveSpeed > 18;
      const isFloating = e.kind === 'disinfo_bot';
      const cadence = isFloating ? 6.5 : isMoving ? (e.isBoss ? 9.5 : 11.5) : 3.4;
      const walkCycle = Math.sin(this.s.timeSurvivedSec * cadence + e.wobbleSeed);

      if (attackPose) {
        e.sprite.scaleX = Phaser.Math.Linear(e.sprite.scaleX, e.baseScale * 1.14, 0.35);
        e.sprite.scaleY = Phaser.Math.Linear(e.sprite.scaleY, e.baseScale * 0.88, 0.35);
        const attackOriginY = isFloating ? 0.78 + walkCycle * 0.05 : e.bossChargeTimer > 0 ? 0.78 + 0.035 : 0.78;
        e.sprite.setOrigin(0.5, attackOriginY);
        e.sprite.rotation =
          knockSpeed > 70
            ? Phaser.Math.Clamp(e.vxKnock * 0.0014, -0.35, 0.35)
            : Math.sin(this.s.timeSurvivedSec * 34 + e.wobbleSeed) * 0.055;
      } else {
        const walkBob = isFloating ? walkCycle * 0.035 : walkCycle * (isMoving ? (e.isBoss ? 0.058 : 0.062) : 0.022);
        e.sprite.scaleX = Phaser.Math.Linear(e.sprite.scaleX, e.baseScale * (1 - walkBob), 0.25);
        e.sprite.scaleY = Phaser.Math.Linear(e.sprite.scaleY, e.baseScale * (1 + walkBob), 0.25);
        const hopOriginOffset = isFloating
          ? walkCycle * 0.05
          : isMoving
            ? Math.abs(walkCycle) * (e.isBoss ? 0.05 : 0.065)
            : 0;
        e.sprite.setOrigin(0.5, 0.78 + hopOriginOffset);
        e.sprite.rotation =
          knockSpeed > 70
            ? Phaser.Math.Clamp(e.vxKnock * 0.0014, -0.35, 0.35)
            : isFloating
              ? walkCycle * 0.055
              : isMoving
                ? walkCycle * (e.isBoss ? 0.042 : 0.062)
                : 0;
      }

      // Subtle footstep dust decals for Bosses & Elites as they stride across streets
      if ((e.isBoss || e.isElite) && !isFloating && isMoving && view.contains(e.sprite.x, e.sprite.y)) {
        const remaining = (this.stepDustTimers.get(e.id) ?? 0) - dtMs;
        if (remaining <= 0) {
          const isCharging = e.bossChargeTimer > 0;
          this.stepDustTimers.set(e.id, e.isBoss ? (isCharging ? 110 : 210) : 230);
          this.s.fx.spawnDecal(
            e.sprite.x + randInt(e.isBoss ? -10 : -6, e.isBoss ? 10 : 6),
            e.sprite.y + (e.isBoss ? 34 : 18),
            e.isBoss ? (isCharging ? 9.5 : 7.2) : 5,
            e.isBoss ? 0xd6d3d1 : 0xfef08a,
            e.isBoss ? 0.36 : 0.3,
            4,
            e.isBoss ? 360 : 280,
          );
        } else {
          this.stepDustTimers.set(e.id, remaining);
        }
      }

      if (targetingCart && activeEscort) {
        const cdx = activeEscort.x - e.sprite.x;
        const cdy = activeEscort.y - e.sprite.y;
        const touchR = e.radius + activeEscort.radius;
        if (cdx * cdx + cdy * cdy < touchR * touchR && e.damage > 0) {
          this.s.eventSys.damageCart(e.damage, e.id);
        }
      }
      const touchPlayerR = e.radius + 17;
      const pdxNow = px - e.sprite.x;
      const pdyNow = py - e.sprite.y;
      if (pdxNow * pdxNow + pdyNow * pdyNow < touchPlayerR * touchPlayerR) {
        if (!zt && this.s.dashTimerMs > 0 && this.s.dashElapsedMs <= OLE_MELEE_WINDOW_MS && e.damage > 0) {
          this.s.playerSys.triggerOle();
        } else {
          const label =
            e.bossDef?.name ??
            (this.s.mapDef.enemyNames as Record<string, { pt: string; en: string }> | undefined)?.[e.kind] ??
            ENEMIES[e.kind].name;
          this.s.playerSys.damagePlayer(e.damage, label.pt, label.en);
        }
      }

      // Shooting & 3 Telegraphed Boss Attack Patterns!
      const def = ENEMIES[e.kind];
      if (def.shoots && def.shootCooldownMs) {
        const mayShoot = e.isBoss || shooters.has(e.id);
        // Capped/off-screen mercenaries hold their shot (timer parks just above the telegraph window).
        if (mayShoot) e.shootTimer -= dtMs;
        else e.shootTimer = Math.max(e.shootTimer, AIM_TELEGRAPH_MS + 300);
        if (!e.isBoss && mayShoot && e.shootTimer > 0 && e.shootTimer <= AIM_TELEGRAPH_MS && dist < 560) {
          // Fair mercenaries: a red aim line for the last 0.4 s before each shot.
          const k = 1 - e.shootTimer / AIM_TELEGRAPH_MS;
          if (!this.s.hintsSeen.has('aim')) this.s.fx.showHintOnce('aim');
          const len = Math.min(dist, 340);
          this.s.aimGfx.lineStyle(1.5 + k * 2, 0xef4444, 0.25 + k * 0.55);
          this.s.aimGfx.lineBetween(e.sprite.x, e.sprite.y - 14, e.sprite.x + nx * len, e.sprite.y - 14 + ny * len);
          this.aimDrawn = true;
        }
        if (e.shootTimer <= 0 && dist < 560) {
          const baseAng = Math.atan2(dy, dx);
          if (e.isBoss) {
            e.shootTimer = 2100;
            const pattern = e.bossPatternIdx % 3;
            e.bossPatternIdx++;
            if (pattern === 0) {
              // Pattern 1: Mala de Dinheiro lunge charge + red shock ring!
              e.bossChargeTimer = 550;
              e.bossChargeVx = Math.cos(baseAng) * 320;
              e.bossChargeVy = Math.sin(baseAng) * 320;
              this.s.fx.spawnRing(e.sprite.x, e.sprite.y, 95, 0xef4444, 300);
            } else if (pattern === 1) {
              // Pattern 2: Fake News 3-arm rotating spiral volley
              for (let k = 0; k < 9; k++) {
                const ang = baseAng + (k / 9) * Math.PI * 2;
                this.fireEnemyBullet(e.sprite.x, e.sprite.y, ang, 225, bulletDmg + 3);
              }
            } else {
              // Pattern 3: Contrato Superfaturado — summons 2 mercenary escorts
              for (let s = -1; s <= 1; s += 2) {
                this.spawnEnemy('mercenary', false, {
                  x: e.sprite.x + s * 65,
                  y: e.sprite.y + 30,
                });
              }
              this.s.fx.spawnRing(e.sprite.x, e.sprite.y, 120, 0xfacc15, 360);
            }
          } else {
            e.shootTimer = def.shootCooldownMs;
            e.shootAnimTimerMs = 240;
            this.fireEnemyBullet(e.sprite.x, e.sprite.y, baseAng, 185, bulletDmg);
          }
        }
      }
    }

    this.applyEnemySpatialSeparation();
  }

  fireEnemyBullet(x: number, y: number, angle: number, speed: number, damage: number) {
    const sprite = this.s.add.image(x, y, TEXTURE_KEYS.projEnemy).setDepth(30);
    this.s.projectiles.push({
      sprite,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      radius: 8,
      lifeMs: 2600,
      pierceLeft: 1,
      explosiveRadius: 0,
      fromEnemy: true,
      hitIds: new Set(),
      trailTimer: 0,
      source: 'other',
    });
  }
}
