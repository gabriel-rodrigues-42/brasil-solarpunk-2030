import Phaser from 'phaser';
import { ENEMIES, type EnemyKind } from '../../../data/enemies';
import type { ExpeditionDef, ExpeditionLieutenantDef, ExpeditionMobSpawn } from '../../../data/expeditions';
import type { MapDef } from '../../../data/maps';
import type { Lang } from '../../../i18n/translations';
import { TEXTURE_KEYS } from '../../assetManifest';
import { skinAnimKey } from '../../arena/mapArt';
import { segmentHitsCollider } from '../../shared/physics/CharacterMotor';
import { soundEngine } from '../../../services/audio';
import type { ExpeditionTierIndex } from '../types';
import type { WorldCollider } from './TerrainSystem';

export type TelegraphShape = 'cone' | 'ring' | 'line';

export interface ActiveTelegraph {
  shape: TelegraphShape;
  x: number;
  y: number;
  angle: number;
  radius: number;
  spread: number; // for cone
  width: number; // for line
  elapsedMs: number;
  durationMs: number;
  damage: number;
  sourcePt: string;
  sourceEn: string;
  attackerId: number;
  detonated: boolean;
  color?: number;
  dazzleMs?: number;
}

export interface ExpeditionEnemy {
  id: number;
  tierIndex: ExpeditionTierIndex;
  kind: EnemyKind;
  isElite: boolean;
  isLieutenant: boolean;
  optional: boolean;
  /** Optional tag linking an enemy to a Solar Relay ambush or Optional Shrine guardian. */
  tag?: string;
  phase2: boolean;
  lieutenantDef?: ExpeditionLieutenantDef;
  namePt: string;
  nameEn: string;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  eliteAura?: Phaser.GameObjects.Arc;
  hpBg: Phaser.GameObjects.Rectangle;
  hpFill: Phaser.GameObjects.Rectangle;
  staggerFill?: Phaser.GameObjects.Rectangle;
  nameText: Phaser.GameObjects.Text;
  x: number;
  y: number;
  spawnX: number;
  spawnY: number;
  baseScale: number;
  radius: number;
  hp: number;
  maxHp: number;
  stagger: number;
  maxStagger: number;
  staggeredMs: number;
  staggerImmuneMs: number;
  facingAngle: number;
  speed: number;
  baseSpeed: number;
  damage: number;
  attackCdMs: number;
  stunMs: number;
  exposedMs: number;
  shieldedMs: number;
  flashMs: number;
  hitSquashMs: number;
  strikePoseMs: number;
  chargeMs: number;
  chargeVx: number;
  chargeVy: number;
  vxKnock: number;
  vyKnock: number;
  patternIdx: number;
  lastMoveIdx: number;
  activeTelegraph: ActiveTelegraph | null;
  baseTint: number | null;
  lastTint: number | 'flash' | 'none';
  lastHpRatio: number;
  lastStaggerRatio: number;
}

export interface EnemyProjectile {
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  lifeMs: number;
  sourcePt: string;
  sourceEn: string;
}

export interface EncounterCallbacks {
  onPlayerHit: (
    damage: number,
    sourcePt: string,
    sourceEn: string,
    dazzleMs?: number,
    fromX?: number,
    fromY?: number,
  ) => void;
  onPlayerOle: () => void;
  onEnemyDied: (enemy: ExpeditionEnemy) => void;
  onBossPhase2?: (enemy: ExpeditionEnemy) => void;
  onEnemyStaggered?: (enemy: ExpeditionEnemy) => void;
  onTelegraphBurst: (x: number, y: number, radius: number, color: number) => void;
}

const KIND_ANIM: Record<Exclude<EnemyKind, 'camp'>, string> = {
  lobbyist: 'enemy_lobbyist_run',
  mercenary: 'enemy_mercenary_run',
  disinfo_bot: 'enemy_bot_hover',
  influencer: 'enemy_influencer_run',
  enforcer: 'enemy_enforcer_run',
  boss_baron: 'enemy_boss_walk',
};

/**
 * Manages 1-vs-few tactical encounters across all 4 terraces:
 * overhead nameplates + HP bars, crimson telegraphed ground AoEs (cones, lines, rings),
 * Influencer shield aura & flash cone, Enforcer frontal guard, Elite Captains, and Tier 4 Summit Lieutenant.
 */
export class EncounterSystem {
  enemies: ExpeditionEnemy[] = [];
  projectiles: EnemyProjectile[] = [];
  private telegraphs: ActiveTelegraph[] = [];
  private telegraphGfx: Phaser.GameObjects.Graphics;
  private nextId = 1;
  private heroic = false;
  private readonly linePts: [
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
    { x: number; y: number },
  ] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.telegraphGfx = scene.add.graphics().setDepth(6);
  }

  private resolveEnemyTexture(mapDef: MapDef, baseKey: string): string {
    const skinned = mapDef.skins[baseKey];
    return skinned && this.scene.textures.exists(skinned) ? skinned : baseKey;
  }

  build(exp: ExpeditionDef, mapDef: MapDef, lang: Lang, heroic = false): void {
    this.clear();
    this.heroic = heroic;
    const hpScale = heroic ? 1.35 : 1;
    const dmgScale = heroic ? 1.15 : 1;

    for (const tier of exp.tiers) {
      // Standard 1-vs-few mobs + Elite Captains guarding ladders/chests
      for (const m of tier.mobs) {
        const def = ENEMIES[m.kind];
        const tex = this.resolveEnemyTexture(mapDef, def.textureKey);
        const nameObj = mapDef.enemyNames?.[m.kind] ?? def.name;
        const isElite = Boolean(m.isElite);
        const hp = Math.round(def.baseHp * 2.2 * (m.hpMult ?? 1) * (isElite ? 1.85 : 1) * hpScale);
        const baseScale = m.kind === 'enforcer' ? 0.44 : 0.38;
        this.spawnEnemy({
          tierIndex: tier.index,
          kind: m.kind,
          isElite,
          isLieutenant: false,
          optional: Boolean(m.optional),
          namePt: isElite ? `★ ${nameObj.pt}` : nameObj.pt,
          nameEn: isElite ? `★ ${nameObj.en}` : nameObj.en,
          texKey: tex,
          x: m.x,
          y: m.y,
          scale: baseScale * (isElite ? 1.2 : 1),
          radius: def.radius + (isElite ? 11 : 7),
          hp,
          speed: def.baseSpeed * (isElite ? 1.12 : 1.05) * (heroic ? 1.06 : 1),
          damage: Math.round(def.contactDamage * 1.15 * (isElite ? 1.22 : 1) * dmgScale),
          baseTint: tex === def.textureKey ? mapDef.fallbackTint : null,
          lang,
        });
      }

      // Tier 4 Summit Lieutenant mini-boss
      if (tier.lieutenant) {
        const lt = tier.lieutenant;
        const tex = this.scene.textures.exists(lt.textureKey) ? lt.textureKey : TEXTURE_KEYS.enemyBoss;
        this.spawnEnemy({
          tierIndex: tier.index,
          kind: 'boss_baron',
          isElite: false,
          isLieutenant: true,
          optional: false,
          lieutenantDef: lt,
          namePt: lt.name.pt,
          nameEn: lt.name.en,
          texKey: tex,
          x: lt.x,
          y: lt.y,
          scale: 0.5,
          radius: 38,
          hp: Math.round(lt.maxHp * hpScale),
          speed: Math.round(lt.speed * (heroic ? 1.06 : 1)),
          damage: Math.round(lt.damage * dmgScale),
          baseTint: tex === TEXTURE_KEYS.enemyBoss ? (lt.tint ?? null) : null,
          lang,
        });
      }
    }
  }

  /** Spawns a dynamic ambush wave enemy (Solar Relay) or optional Shrine Guardian mid-run! */
  spawnDynamicMob(
    tierIndex: ExpeditionTierIndex,
    m: ExpeditionMobSpawn,
    mapDef: MapDef,
    lang: Lang,
    tag?: string,
  ): ExpeditionEnemy {
    const def = ENEMIES[m.kind];
    const tex = this.resolveEnemyTexture(mapDef, def.textureKey);
    const nameObj = mapDef.enemyNames?.[m.kind] ?? def.name;
    const isElite = Boolean(m.isElite);
    const hpScale = this.heroic ? 1.35 : 1;
    const dmgScale = this.heroic ? 1.15 : 1;
    const hp = Math.round(def.baseHp * 2.2 * (m.hpMult ?? 1) * (isElite ? 1.85 : 1) * hpScale);
    const baseScale = m.kind === 'enforcer' ? 0.44 : 0.38;
    this.spawnEnemy({
      tierIndex,
      kind: m.kind,
      isElite,
      isLieutenant: false,
      optional: Boolean(m.optional),
      tag,
      namePt: isElite ? `★ ${nameObj.pt}` : nameObj.pt,
      nameEn: isElite ? `★ ${nameObj.en}` : nameObj.en,
      texKey: tex,
      x: m.x,
      y: m.y,
      scale: baseScale * (isElite ? 1.2 : 1),
      radius: def.radius + (isElite ? 11 : 7),
      hp,
      speed: def.baseSpeed * (isElite ? 1.12 : 1.05) * (this.heroic ? 1.06 : 1),
      damage: Math.round(def.contactDamage * 1.15 * (isElite ? 1.22 : 1) * dmgScale),
      baseTint: tex === def.textureKey ? mapDef.fallbackTint : null,
      lang,
    });
    return this.enemies[this.enemies.length - 1];
  }

  countAliveByTag(tag: string): number {
    let count = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].tag === tag && this.enemies[i].hp > 0) count++;
    }
    return count;
  }

  private spawnEnemy(opts: {
    tierIndex: ExpeditionTierIndex;
    kind: Exclude<EnemyKind, 'camp'>;
    isElite: boolean;
    isLieutenant: boolean;
    optional: boolean;
    tag?: string;
    lieutenantDef?: ExpeditionLieutenantDef;
    namePt: string;
    nameEn: string;
    texKey: string;
    x: number;
    y: number;
    scale: number;
    radius: number;
    hp: number;
    speed: number;
    damage: number;
    baseTint: number | null;
    lang: Lang;
  }): void {
    const tex = this.scene.textures.exists(opts.texKey) ? opts.texKey : TEXTURE_KEYS.enemyLobbyist;
    const shadow = this.scene.add
      .image(opts.x, opts.y + (opts.isLieutenant ? 34 : 20), TEXTURE_KEYS.shadowOval)
      .setScale(
        opts.isLieutenant ? 1.85 : opts.isElite ? 1.35 : 1.05,
        opts.isLieutenant ? 1.35 : opts.isElite ? 1.0 : 0.8,
      )
      .setDepth(5);
    const eliteAura = opts.isElite
      ? this.scene.add
          .circle(opts.x, opts.y + 18, 34, 0xfacc15, 0.16)
          .setStrokeStyle(2.5, 0xfacc15, 0.8)
          .setDepth(6)
      : undefined;
    const sprite = this.scene.add
      .sprite(opts.x, opts.y, tex, 0)
      .setScale(opts.scale)
      .setOrigin(0.5, 0.72)
      .setDepth(10 + opts.y / 400);

    if (opts.baseTint !== null) sprite.setTint(opts.baseTint);

    const baseAnim = KIND_ANIM[opts.kind];
    const walk4fAnim = baseAnim.replace(/_(run|walk|hover)$/, '_walk_4f');
    const skinnedAnim = skinAnimKey(tex, baseAnim);
    if (this.scene.anims.exists(skinnedAnim)) {
      sprite.play(skinnedAnim);
    } else if (walk4fAnim !== baseAnim && this.scene.anims.exists(walk4fAnim)) {
      sprite.play(walk4fAnim);
    } else if (this.scene.anims.exists(baseAnim)) {
      sprite.play(baseAnim);
    }

    const barW = opts.isLieutenant ? 96 : opts.isElite ? 68 : 52;
    const barY = opts.y - (opts.isLieutenant ? 118 : opts.isElite ? 96 : 80);
    const hasStagger = opts.isLieutenant || opts.isElite;
    const maxStagger = opts.isLieutenant ? (this.heroic ? 220 : 160) : opts.isElite ? 100 : 0;
    const hpBg = this.scene.add.rectangle(opts.x, barY, barW + 4, hasStagger ? 13 : 9, 0x051410, 0.88).setDepth(72);
    const hpFill = this.scene.add
      .rectangle(
        opts.x - barW / 2,
        hasStagger ? barY - 2 : barY,
        barW,
        5,
        opts.isLieutenant ? 0xfacc15 : opts.isElite ? 0xf59e0b : 0xf43f5e,
        1,
      )
      .setOrigin(0, 0.5)
      .setDepth(73);
    const staggerFill = hasStagger
      ? this.scene.add
          .rectangle(opts.x - barW / 2, barY + 3.5, 1, 3, 0x38bdf8, 0.95)
          .setOrigin(0, 0.5)
          .setDepth(73)
      : undefined;

    const nameText = this.scene.add
      .text(opts.x, barY - 14, opts.lang === 'pt' ? opts.namePt : opts.nameEn, {
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
        fontSize: opts.isLieutenant ? '13px' : opts.isElite ? '12px' : '11px',
        fontStyle: '800',
        color: opts.isLieutenant || opts.isElite ? '#fde047' : '#f8fafc',
        stroke: '#051410',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(74);

    this.enemies.push({
      id: this.nextId++,
      tierIndex: opts.tierIndex,
      kind: opts.kind,
      isElite: opts.isElite,
      isLieutenant: opts.isLieutenant,
      optional: opts.optional,
      tag: opts.tag,
      phase2: false,
      lieutenantDef: opts.lieutenantDef,
      namePt: opts.namePt,
      nameEn: opts.nameEn,
      sprite,
      shadow,
      eliteAura,
      hpBg,
      hpFill,
      staggerFill,
      nameText,
      x: opts.x,
      y: opts.y,
      spawnX: opts.x,
      spawnY: opts.y,
      baseScale: opts.scale,
      radius: opts.radius,
      hp: opts.hp,
      maxHp: opts.hp,
      stagger: 0,
      maxStagger,
      staggeredMs: 0,
      staggerImmuneMs: 0,
      facingAngle: Math.PI / 2,
      speed: opts.speed,
      baseSpeed: opts.speed,
      damage: opts.damage,
      attackCdMs: 900 + (this.nextId % 4) * 350,
      stunMs: 0,
      exposedMs: 0,
      shieldedMs: 0,
      flashMs: 0,
      hitSquashMs: 0,
      strikePoseMs: 0,
      chargeMs: 0,
      chargeVx: 0,
      chargeVy: 0,
      vxKnock: 0,
      vyKnock: 0,
      patternIdx: 0,
      lastMoveIdx: -1,
      activeTelegraph: null,
      baseTint: opts.baseTint,
      lastTint: opts.baseTint !== null ? opts.baseTint : 'none',
      lastHpRatio: 1,
      lastStaggerRatio: 0,
    });
  }

  countAliveInTier(tierIndex: ExpeditionTierIndex): number {
    let count = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.tierIndex === tierIndex && e.hp > 0 && !e.optional) count++;
    }
    return count;
  }

  getActiveLieutenant(tierIndex: ExpeditionTierIndex): ExpeditionEnemy | null {
    return this.enemies.find((e) => e.tierIndex === tierIndex && e.isLieutenant && e.hp > 0) ?? null;
  }

  findNearestInTier(tierIndex: ExpeditionTierIndex, px: number, py: number, maxRange: number): ExpeditionEnemy | null {
    let best: ExpeditionEnemy | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.tierIndex !== tierIndex || e.hp <= 0) continue;
      const d = Math.hypot(e.x - px, e.y - py);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  damageEnemy(
    e: ExpeditionEnemy,
    rawDmg: number,
    opts: {
      pierceShield?: boolean;
      knockX?: number;
      knockY?: number;
      stunMs?: number;
      exposeMs?: number;
      stagger?: number;
      attackerX?: number;
      attackerY?: number;
    },
    callbacks: EncounterCallbacks,
  ): number {
    if (e.hp <= 0) return 0;

    let dmg = rawDmg;
    // Staggered elites & bosses take +40% bonus damage!
    if (e.staggeredMs > 0) dmg *= 1.4;
    // Exposed enemies take +30% damage
    if (e.exposedMs > 0) dmg *= 1.3;
    // Influencer shield cuts damage unless pierced by Transparency Lance
    if (e.shieldedMs > 0 && !opts.pierceShield) dmg *= 0.6;
    // Real 120° directional Enforcer shield: only blocks frontal attacks (flanking behind deals 100%!)
    if (e.kind === 'enforcer' && !opts.pierceShield && e.stunMs <= 0 && e.staggeredMs <= 0) {
      let isFrontal = true;
      if (opts.attackerX !== undefined && opts.attackerY !== undefined) {
        const toAtkAng = Math.atan2(opts.attackerY - e.y, opts.attackerX - e.x);
        let diff = toAtkAng - e.facingAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        isFrontal = Math.abs(diff) <= Math.PI / 3; // 120° frontal cone (±60°)
      }
      if (isFrontal) dmg *= 0.65;
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    e.hp = Math.max(0, e.hp - finalDmg);
    e.flashMs = 95;
    e.hitSquashMs = 140;
    // Immediate impact squash so every hit visibly dents the target (matching Act II feel)
    e.sprite.setScale(e.baseScale * 1.18, e.baseScale * 0.84);

    if (opts.exposeMs) e.exposedMs = Math.max(e.exposedMs, opts.exposeMs);
    if (opts.stunMs && !e.isLieutenant) {
      e.stunMs = Math.max(e.stunMs, opts.stunMs);
      // Stun interrupts any charging telegraph!
      if (e.activeTelegraph) {
        e.activeTelegraph.detonated = true;
        e.activeTelegraph = null;
      }
    }

    // Pressure / Stagger buildup on Elites & Summit Lieutenants -> 2.5s Staggered (+40% dmg & telegraph cancel!)
    if (
      e.maxStagger > 0 &&
      opts.stagger &&
      opts.stagger > 0 &&
      e.staggeredMs <= 0 &&
      e.staggerImmuneMs <= 0 &&
      e.hp > 0
    ) {
      e.stagger = Math.min(e.maxStagger, e.stagger + opts.stagger);
      if (e.stagger >= e.maxStagger) {
        e.stagger = 0;
        e.staggeredMs = 2500;
        e.staggerImmuneMs = 4200;
        if (e.activeTelegraph) {
          e.activeTelegraph.detonated = true;
          e.activeTelegraph = null;
        }
        callbacks.onTelegraphBurst(e.x, e.y, e.isLieutenant ? 165 : 115, 0x38bdf8);
        callbacks.onEnemyStaggered?.(e);
      }
    }

    const kbResist = e.isLieutenant ? 0.15 : e.isElite ? 0.3 : e.kind === 'enforcer' ? 0.35 : 1;
    if (opts.knockX) e.vxKnock += opts.knockX * kbResist;
    if (opts.knockY) e.vyKnock += opts.knockY * kbResist;

    // Trigger Summit Boss enraged Phase 2 at 50% HP!
    if (e.isLieutenant && !e.phase2 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.phase2 = true;
      e.speed = Math.round(e.speed * 1.15);
      callbacks.onTelegraphBurst(e.x, e.y, 175, 0xfacc15);
      callbacks.onBossPhase2?.(e);
    }

    if (e.hp <= 0) {
      if (e.activeTelegraph) {
        e.activeTelegraph.detonated = true;
        e.activeTelegraph = null;
      }
      e.sprite.destroy();
      e.shadow.destroy();
      e.eliteAura?.destroy();
      e.hpBg.destroy();
      e.hpFill.destroy();
      e.staggerFill?.destroy();
      e.nameText.destroy();
      callbacks.onEnemyDied(e);
    }
    return finalDmg;
  }

  /** Applies stagger pressure to nearby Elites/Bosses (e.g., on an OLÉ! perfect dodge). */
  applyStaggerPulse(
    tierIndex: ExpeditionTierIndex,
    x: number,
    y: number,
    radius: number,
    staggerAmount: number,
    callbacks: EncounterCallbacks,
  ): void {
    for (const e of this.enemies) {
      if (e.tierIndex !== tierIndex || e.hp <= 0 || e.maxStagger <= 0) continue;
      if (e.staggeredMs > 0 || e.staggerImmuneMs > 0) continue;
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
        e.stagger = Math.min(e.maxStagger, e.stagger + staggerAmount);
        if (e.stagger >= e.maxStagger) {
          e.stagger = 0;
          e.staggeredMs = 2500;
          e.staggerImmuneMs = 4200;
          if (e.activeTelegraph) {
            e.activeTelegraph.detonated = true;
            e.activeTelegraph = null;
          }
          callbacks.onTelegraphBurst(e.x, e.y, e.isLieutenant ? 165 : 115, 0x38bdf8);
          callbacks.onEnemyStaggered?.(e);
        }
      }
    }
  }

  /** Fair failure rule: retrying after death resets living Lieutenants and Elites to full HP & spawn positions. */
  resetLivingBossesAndElitesForRetry(fromTier: ExpeditionTierIndex): void {
    // Clear active telegraphs and in-flight enemy projectiles so the player never respawns into stale damage
    this.telegraphs = [];
    this.telegraphGfx?.clear();
    for (const p of this.projectiles) p.sprite.destroy();
    this.projectiles = [];

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.activeTelegraph) {
        e.activeTelegraph.detonated = true;
        e.activeTelegraph = null;
      }
      if (e.tierIndex >= fromTier && (e.isLieutenant || e.isElite)) {
        e.hp = e.maxHp;
        e.stagger = 0;
        e.staggeredMs = 0;
        e.staggerImmuneMs = 0;
        e.phase2 = false;
        e.lastMoveIdx = -1;
        e.speed = e.baseSpeed;
        e.stunMs = 0;
        e.exposedMs = 0;
        e.shieldedMs = 0;
        e.flashMs = 0;
        e.hitSquashMs = 0;
        e.strikePoseMs = 0;
        e.chargeMs = 0;
        e.chargeVx = 0;
        e.chargeVy = 0;
        e.vxKnock = 0;
        e.vyKnock = 0;
        e.attackCdMs = 1200;
        e.patternIdx = 0;
        e.x = e.spawnX;
        e.y = e.spawnY;
        e.lastTint = 'none';
        e.sprite.clearTint();
        if (e.baseTint !== null) {
          e.sprite.setTint(e.baseTint);
          e.lastTint = e.baseTint;
        }
        e.sprite.setPosition(e.x, e.y).setScale(e.baseScale).setRotation(0);
        e.shadow.setPosition(e.x, e.y + (e.isLieutenant ? 34 : 22));
        const barW = e.isLieutenant ? 96 : 68;
        const barY = e.y - (e.isLieutenant ? 118 : 96);
        e.hpBg.setPosition(e.x, barY);
        e.hpFill.setPosition(e.x - barW / 2, barY).setSize(barW, 5);
        e.lastHpRatio = 1;
        e.nameText.setPosition(e.x, barY - 14);
      }
    }
  }

  /** Checks if a player Dash occurred inside an active telegraph right before detonation -> OLÉ! */
  checkDashOle(px: number, py: number): boolean {
    for (const t of this.telegraphs) {
      if (t.detonated) continue;
      const ratio = t.elapsedMs / t.durationMs;
      if (ratio >= 0.42 && this.isPointInsideTelegraph(px, py, t)) {
        return true;
      }
    }
    for (const p of this.projectiles) {
      if (Math.hypot(px - p.x, py - p.y) <= 58) return true;
    }
    return false;
  }

  private isPointInsideTelegraph(px: number, py: number, t: ActiveTelegraph): boolean {
    const dx = px - t.x;
    const dy = py - t.y;
    const dist = Math.hypot(dx, dy);

    if (t.shape === 'ring') {
      return dist <= t.radius;
    }
    if (t.shape === 'cone') {
      if (dist > t.radius) return false;
      const ang = Math.atan2(dy, dx);
      let diff = ang - t.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return Math.abs(diff) <= t.spread / 2;
    }
    // 'line' rush/laser rectangle along t.angle
    const cos = Math.cos(-t.angle);
    const sin = Math.sin(-t.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    return lx >= -12 && lx <= t.radius && Math.abs(ly) <= t.width / 2;
  }

  update(
    dtSec: number,
    dtMs: number,
    activeTier: ExpeditionTierIndex,
    exp: ExpeditionDef,
    px: number,
    py: number,
    isDashing: boolean,
    callbacks: EncounterCallbacks,
    colliders: readonly WorldCollider[] = [],
    getEnemySpeedMult?: (x: number, y: number) => number,
  ): void {
    const tierDef = exp.tiers[activeTier - 1];

    // 1. Update enemies in the active tier
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (e.tierIndex !== activeTier) continue;

      if (e.stunMs > 0) e.stunMs = Math.max(0, e.stunMs - dtMs);
      if (e.staggeredMs > 0) e.staggeredMs = Math.max(0, e.staggeredMs - dtMs);
      if (e.staggerImmuneMs > 0) e.staggerImmuneMs = Math.max(0, e.staggerImmuneMs - dtMs);
      if (e.exposedMs > 0) e.exposedMs = Math.max(0, e.exposedMs - dtMs);
      if (e.shieldedMs > 0) e.shieldedMs = Math.max(0, e.shieldedMs - dtMs);
      if (e.hitSquashMs > 0) e.hitSquashMs = Math.max(0, e.hitSquashMs - dtMs);
      if (e.strikePoseMs > 0) e.strikePoseMs = Math.max(0, e.strikePoseMs - dtMs);
      let desiredTint: number | 'flash' | 'none';
      if (e.flashMs > 0) {
        e.flashMs -= dtMs;
        desiredTint = 'flash';
      } else if (e.staggeredMs > 0) {
        desiredTint = 0x38bdf8;
      } else if (e.stunMs > 0) {
        desiredTint = 0xfde047;
      } else if (e.exposedMs > 0) {
        desiredTint = 0x7dd3fc;
      } else if (e.shieldedMs > 0) {
        desiredTint = 0xc084fc;
      } else if (e.baseTint !== null) {
        desiredTint = e.baseTint;
      } else {
        desiredTint = 'none';
      }
      if (desiredTint !== e.lastTint) {
        e.lastTint = desiredTint;
        e.sprite.clearTint();
        if (desiredTint === 'flash') e.sprite.setTintFill(0xffffff);
        else if (desiredTint !== 'none') e.sprite.setTint(desiredTint);
      }

      const prevX = e.x;
      const prevY = e.y;

      // Apply swept charge (disinfo bot lunge stops cleanly at cover instead of 1-frame teleporting!)
      if (e.chargeMs > 0) {
        e.chargeMs = Math.max(0, e.chargeMs - dtMs);
        const nextX = e.x + e.chargeVx * dtSec;
        const nextY = e.y + e.chargeVy * dtSec;
        const wallHit = segmentHitsCollider(e.x, e.y, nextX, nextY, colliders, e.radius * 0.85, false);
        if (wallHit) {
          e.x = wallHit.hitX - Math.sign(e.chargeVx || 1) * 2;
          e.y = wallHit.hitY - Math.sign(e.chargeVy || 1) * 2;
          e.chargeMs = 0;
          e.chargeVx = 0;
          e.chargeVy = 0;
          callbacks.onTelegraphBurst(e.x, e.y, 34, 0xfde047);
        } else {
          e.x = nextX;
          e.y = nextY;
        }
      }

      // Apply knockback decay
      e.x += e.vxKnock * dtSec;
      e.y += e.vyKnock * dtSec;
      e.vxKnock *= Math.pow(0.05, dtSec);
      e.vyKnock *= Math.pow(0.05, dtSec);

      const dx = px - e.x;
      const dy = py - e.y;
      const dist = Math.hypot(dx, dy);
      const angToPlayer = Math.atan2(dy, dx);

      // Only engage once player approaches the pack (gives tactical 1-vs-few pacing across large terraces!)
      const aggroRange = e.isLieutenant ? 620 : e.isElite ? 480 : 410;
      const incapacitated = e.stunMs > 0 || e.staggeredMs > 0;

      // Smoothly turn facingAngle (Enforcers turn at 140°/s so players can flank their 120° shield!)
      if (!incapacitated && !e.activeTelegraph && dist < aggroRange) {
        const turnRate = e.kind === 'enforcer' ? 2.44 : 6.0;
        let angleDelta = angToPlayer - e.facingAngle;
        while (angleDelta > Math.PI) angleDelta -= Math.PI * 2;
        while (angleDelta < -Math.PI) angleDelta += Math.PI * 2;
        e.facingAngle += Phaser.Math.Clamp(angleDelta, -turnRate * dtSec, turnRate * dtSec);
      }

      // Squad attack slots: max 2 non-boss mobs attack simultaneously (3 in heroic); excess flank cleanly!
      const maxSimultaneousMobs = this.heroic ? 3 : 2;
      let activeNonBossTelegraphs = 0;
      for (let ti = 0; ti < this.enemies.length; ti++) {
        const other = this.enemies[ti];
        if (other.tierIndex === activeTier && other.hp > 0 && !other.isLieutenant && other.activeTelegraph) {
          activeNonBossTelegraphs++;
        }
      }

      if (!incapacitated && !e.activeTelegraph && dist < aggroRange) {
        e.attackCdMs -= dtMs;
        const desiredDist = e.kind === 'mercenary' ? 210 : e.kind === 'influencer' ? 150 : e.isLieutenant ? 120 : 88;

        const terrainSpeedMult = getEnemySpeedMult ? getEnemySpeedMult(e.x, e.y) : 1;
        const canAttackSlot = e.isLieutenant || activeNonBossTelegraphs < maxSimultaneousMobs;
        if (dist > desiredDist) {
          // Excess mobs orbit/flank at ±42° instead of stacking directly on top of the front attacker
          const flankOffset = !canAttackSlot ? (e.id % 2 === 0 ? 0.72 : -0.72) : 0;
          const moveAng = angToPlayer + flankOffset;
          e.x += Math.cos(moveAng) * e.speed * terrainSpeedMult * dtSec;
          e.y += Math.sin(moveAng) * e.speed * terrainSpeedMult * dtSec;
        } else if (e.kind === 'mercenary' && dist < 130) {
          e.x -= (dx / Math.max(1, dist)) * e.speed * terrainSpeedMult * 0.55 * dtSec;
          e.y -= (dy / Math.max(1, dist)) * e.speed * terrainSpeedMult * 0.55 * dtSec;
        }

        // Start telegraphed attack when ready and an attack slot is open
        if (e.attackCdMs <= 0 && canAttackSlot) {
          this.startEnemyAttack(e, angToPlayer, dist, activeTier, callbacks);
        }
      }

      // Gentle enemy-enemy separation so packs stay crisp and readable
      for (const other of this.enemies) {
        if (other === e || other.tierIndex !== activeTier || other.hp <= 0) continue;
        const sx = e.x - other.x;
        const sy = e.y - other.y;
        const sd = Math.hypot(sx, sy);
        const minSep = e.radius + other.radius + 8;
        if (sd > 0.1 && sd < minSep) {
          const push = (minSep - sd) * 3.5 * dtSec;
          e.x += (sx / sd) * push;
          e.y += (sy / sd) * push;
        }
      }

      // Slide cleanly around interior cover islands
      for (const col of colliders) {
        const cx = e.x - col.x;
        const cy = e.y - col.y;
        const cd = Math.hypot(cx, cy);
        const minD = e.radius + col.r;
        if (cd > 0.01 && cd < minD) {
          e.x += (cx / cd) * (minD - cd);
          e.y += (cy / cd) * (minD - cd);
        }
      }

      // Clamp to terrace
      e.x = Phaser.Math.Clamp(e.x, 114, exp.worldWidth - 114);
      e.y = Phaser.Math.Clamp(e.y, tierDef.yMin + 24, tierDef.yMax - 24);

      // Anti-sliding animation juice: true Anticipation -> Strike on impact -> Stride recovery!
      const movedDist = Math.hypot(e.x - prevX, e.y - prevY);
      const tNow = this.scene.time.now * 0.001;
      const is2FrameAttackSheet = e.sprite.texture.frameTotal === 3; // Phaser adds __BASE, so 2 frames = frameTotal 3
      if (e.activeTelegraph) {
        // Anticipation coil: stay on neutral frame 0 (never freeze post-impact Frame 1 during windup!)
        if (!e.sprite.anims.isPaused) {
          e.sprite.anims.pause();
          e.sprite.setFrame(0);
        }
        const charge = Math.min(1, e.activeTelegraph.elapsedMs / Math.max(1, e.activeTelegraph.durationMs));
        const pullBack = charge * 7;
        const drawX = e.x - Math.cos(e.activeTelegraph.angle) * pullBack;
        const drawY = e.y - Math.sin(e.activeTelegraph.angle) * pullBack;
        if (e.hitSquashMs > 0) {
          e.sprite.scaleX = Phaser.Math.Linear(e.sprite.scaleX, e.baseScale * (1 + charge * 0.14), 0.25);
          e.sprite.scaleY = Phaser.Math.Linear(e.sprite.scaleY, e.baseScale * (1 - charge * 0.12), 0.25);
        } else {
          e.sprite.setScale(e.baseScale * (1 + charge * 0.14), e.baseScale * (1 - charge * 0.12));
        }
        e.sprite.setRotation(Math.sin(tNow * 28) * 0.04 * charge);
        e.sprite.setPosition(drawX, drawY);
      } else if (e.strikePoseMs > 0) {
        // Follow-through strike pose right on detonation!
        if (!e.sprite.anims.isPaused) e.sprite.anims.pause();
        if (is2FrameAttackSheet) e.sprite.setFrame(1);
        e.sprite.scaleX = Phaser.Math.Linear(e.sprite.scaleX, e.baseScale * 1.14, 0.35);
        e.sprite.scaleY = Phaser.Math.Linear(e.sprite.scaleY, e.baseScale * 0.9, 0.35);
        e.sprite.setPosition(e.x, e.y);
      } else {
        if (e.sprite.anims.isPaused) e.sprite.anims.resume();
        const isMoving = movedDist > 0.25;
        const phase = tNow * (isMoving ? 11.5 : 3.2) + e.id * 1.3;
        const stepWave = Math.sin(phase);
        const bobAmp = isMoving ? 0.065 : 0.022;
        const hopY = isMoving ? -Math.abs(stepWave) * 5.5 : 0;
        e.sprite.scaleX = Phaser.Math.Linear(e.sprite.scaleX, e.baseScale * (1 - stepWave * bobAmp), 0.28);
        e.sprite.scaleY = Phaser.Math.Linear(e.sprite.scaleY, e.baseScale * (1 + stepWave * bobAmp), 0.28);
        e.sprite.setRotation(isMoving ? stepWave * (e.isLieutenant ? 0.04 : 0.065) : 0);
        e.sprite.setPosition(e.x, e.y + hopY);
      }

      // Sync visuals & overhead nameplate cleanly above sprite top (never clipping heads!)
      e.sprite.setDepth(10 + e.y / 400).setFlipX(dx < 0);
      e.shadow.setPosition(e.x, e.y + (e.isLieutenant ? 34 : 22));
      if (e.eliteAura) {
        e.eliteAura.setPosition(e.x, e.y + 18).setScale(0.94 + Math.sin(tNow * 4 + e.id) * 0.08);
      }

      const barW = e.isLieutenant ? 96 : e.isElite ? 68 : 52;
      const barY = e.y - (e.isLieutenant ? 118 : e.isElite ? 96 : 80);
      e.hpBg.setPosition(e.x, barY);
      e.hpFill.setPosition(e.x - barW / 2, e.staggerFill ? barY - 2 : barY);
      const hpRatio = e.hp / e.maxHp;
      if (hpRatio !== e.lastHpRatio) {
        e.lastHpRatio = hpRatio;
        e.hpFill.setSize(Math.max(1, barW * hpRatio), 5);
      }
      if (e.staggerFill && e.maxStagger > 0) {
        e.staggerFill.setPosition(e.x - barW / 2, barY + 3.5);
        const stRatio = e.staggeredMs > 0 ? e.staggeredMs / 2500 : e.stagger / e.maxStagger;
        if (Math.abs(stRatio - e.lastStaggerRatio) > 0.01) {
          e.lastStaggerRatio = stRatio;
          e.staggerFill.setSize(Math.max(1, barW * stRatio), 3);
          e.staggerFill.setFillStyle(e.staggeredMs > 0 ? 0xfacc15 : 0x38bdf8, 0.95);
        }
      }
      e.nameText.setPosition(e.x, barY - 14);
    }

    // 2. Update & draw crimson ground telegraphs
    this.telegraphGfx.clear();
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      if (t.detonated) {
        this.telegraphs.splice(i, 1);
        continue;
      }
      t.elapsedMs += dtMs;
      const p = Math.min(1, t.elapsedMs / t.durationMs);
      this.drawTelegraph(t, p);

      if (t.elapsedMs >= t.durationMs) {
        t.detonated = true;
        const owner = this.enemies.find((e) => e.id === t.attackerId);
        if (owner) {
          owner.activeTelegraph = null;
          owner.strikePoseMs = 190;
          // Swept charge (180 ms) instead of 1-frame teleport so disinfo bots stop cleanly at cover/walls
          if (t.shape === 'line' && owner.kind === 'disinfo_bot') {
            const chargeDist = Math.min(140, t.radius * 0.65);
            const chargeDurSec = 0.18;
            owner.chargeMs = 180;
            owner.chargeVx = (Math.cos(t.angle) * chargeDist) / chargeDurSec;
            owner.chargeVy = (Math.sin(t.angle) * chargeDist) / chargeDurSec;
          }
          // Mercenary fires projectile along sniper sightline
          if (t.shape === 'line' && owner.kind === 'mercenary') {
            this.spawnProjectile(owner.x, owner.y - 10, t.angle, 390, t.damage, t.sourcePt, t.sourceEn);
            callbacks.onTelegraphBurst(owner.x, owner.y, 28, 0xff2a55);
            this.telegraphs.splice(i, 1);
            continue;
          }
        }

        callbacks.onTelegraphBurst(t.x, t.y, t.shape === 'ring' ? t.radius : 76, t.color ?? 0xff2a55);
        if (this.isPointInsideTelegraph(px, py, t)) {
          // Solid cover blocks line-of-sight cone/line attacks (ground shockwave rings opt out)
          const blockedByCover =
            t.shape !== 'ring' && segmentHitsCollider(t.x, t.y, px, py, colliders, 0, true) !== null;
          if (!blockedByCover) {
            if (isDashing) {
              callbacks.onPlayerOle();
            } else {
              callbacks.onPlayerHit(t.damage, t.sourcePt, t.sourceEn, t.dazzleMs, t.x, t.y);
            }
          }
        }
        this.telegraphs.splice(i, 1);
      }
    }

    // 3. Update enemy projectiles (blocked cleanly by solid interior cover!)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.lifeMs -= dtMs;
      const prevPx = pr.x;
      const prevPy = pr.y;
      pr.x += pr.vx * dtSec;
      pr.y += pr.vy * dtSec;
      pr.sprite.setPosition(pr.x, pr.y);

      const coverHit = segmentHitsCollider(prevPx, prevPy, pr.x, pr.y, colliders, 5, true);
      if (coverHit) {
        callbacks.onTelegraphBurst(coverHit.hitX, coverHit.hitY, 22, 0x94a3b8);
        pr.sprite.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }

      const d = Math.hypot(px - pr.x, py - pr.y);
      if (d <= 26) {
        pr.sprite.destroy();
        this.projectiles.splice(i, 1);
        if (isDashing) {
          callbacks.onPlayerOle();
        } else {
          callbacks.onPlayerHit(pr.damage, pr.sourcePt, pr.sourceEn, undefined, prevPx, prevPy);
        }
        continue;
      }

      if (pr.lifeMs <= 0 || pr.x < 40 || pr.x > exp.worldWidth - 40) {
        pr.sprite.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private startEnemyAttack(
    e: ExpeditionEnemy,
    angle: number,
    dist: number,
    activeTier: ExpeditionTierIndex,
    callbacks: EncounterCallbacks,
  ): void {
    const hMult = this.heroic ? 0.85 : 1;
    if (e.kind === 'influencer') {
      const nearbyAllies = this.enemies.filter(
        (ally) =>
          ally !== e && ally.tierIndex === activeTier && ally.hp > 0 && Math.hypot(ally.x - e.x, ally.y - e.y) <= 230,
      );
      const shouldShield = nearbyAllies.length > 0 && e.patternIdx % 2 === 0;
      e.patternIdx += 1;

      if (shouldShield) {
        // Pulses a protective shield onto nearby allies in the same terrace
        e.attackCdMs = Math.round(2600 * hMult);
        for (const ally of nearbyAllies) {
          ally.shieldedMs = 3200;
        }
        e.shieldedMs = 2400;
        callbacks.onTelegraphBurst(e.x, e.y, 175, 0xc084fc);
        return;
      }

      // Ring-Light Flash Cone: dazzling magenta-white cone attack that deals damage + brief dazzle slow!
      if (dist <= 235) {
        const t: ActiveTelegraph = {
          shape: 'cone',
          x: e.x,
          y: e.y + 4,
          angle,
          radius: 195,
          spread: Math.PI * 0.62,
          width: 0,
          elapsedMs: 0,
          durationMs: Math.round(820 * hMult),
          damage: Math.max(12, e.damage),
          sourcePt: e.namePt,
          sourceEn: e.nameEn,
          attackerId: e.id,
          detonated: false,
          color: 0xd946ef,
          dazzleMs: 1300,
        };
        e.activeTelegraph = t;
        this.telegraphs.push(t);
        e.attackCdMs = Math.round(2350 * hMult);
      }
      return;
    }

    if (e.isLieutenant) {
      soundEngine.playTelegraphWarn();
      const cdMult = (e.phase2 ? 0.76 : 1) * hMult;
      const sig = e.lieutenantDef?.bossSignature ?? 'goiania';
      // Data-driven multi-phase rotation: 4 moves (5 in Phase 2) with unique biome-signature attacks!
      const poolSize = e.phase2 ? 5 : 4;
      let moveIdx = (e.patternIdx + 1) % poolSize;
      if (moveIdx === e.lastMoveIdx) moveIdx = (moveIdx + 1) % poolSize;
      e.patternIdx = moveIdx;
      e.lastMoveIdx = moveIdx;

      // Move 3 (and Move 4 in Phase 2): Biome-Signature Boss Attack!
      if (moveIdx === 3 || moveIdx === 4) {
        if (sig === 'river' || sig === 'pantanal') {
          // Tidal Wave Corridor + flanking hydro volley
          const t: ActiveTelegraph = {
            shape: 'line',
            x: e.x,
            y: e.y + 6,
            angle,
            radius: e.phase2 ? 390 : 330,
            spread: 0,
            width: e.phase2 ? 96 : 74,
            elapsedMs: 0,
            durationMs: Math.round(900 * cdMult),
            damage: Math.round(e.damage * 1.25),
            sourcePt: e.namePt,
            sourceEn: e.nameEn,
            attackerId: e.id,
            detonated: false,
            color: 0x06b6d4,
          };
          e.activeTelegraph = t;
          this.telegraphs.push(t);
          for (const off of [-0.55, 0.55]) {
            this.spawnProjectile(e.x, e.y - 6, angle + off, 325, Math.round(e.damage * 0.75), e.namePt, e.nameEn);
          }
          e.attackCdMs = Math.round(2150 * cdMult);
          return;
        }
        if (sig === 'fire') {
          // Volcanic Magma Cascade: twin offset ember rings + flame burst!
          const distOff = e.phase2 ? 125 : 105;
          for (const dir of [-1, 1]) {
            const rx = e.x + Math.cos(angle + dir * 0.55) * distOff;
            const ry = e.y + Math.sin(angle + dir * 0.55) * distOff;
            const t: ActiveTelegraph = {
              shape: 'ring',
              x: rx,
              y: ry,
              angle: 0,
              radius: e.phase2 ? 132 : 112,
              spread: 0,
              width: 0,
              elapsedMs: 0,
              durationMs: Math.round(920 * cdMult),
              damage: Math.round(e.damage * 1.2),
              sourcePt: e.namePt,
              sourceEn: e.nameEn,
              attackerId: e.id,
              detonated: false,
              color: 0xf97316,
            };
            if (dir === -1) e.activeTelegraph = t;
            this.telegraphs.push(t);
          }
          e.attackCdMs = Math.round(2200 * cdMult);
          return;
        }
        if (sig === 'congress' || sig === 'araucaria') {
          // Plenary / Summit Cross-Laser Barrage: perpendicular sweeping beams!
          const baseAng = moveIdx === 4 ? angle + Math.PI / 4 : angle;
          const beamCount = e.phase2 ? 4 : 2;
          for (let k = 0; k < beamCount; k++) {
            const t: ActiveTelegraph = {
              shape: 'line',
              x: e.x,
              y: e.y + 4,
              angle: baseAng + (k * Math.PI) / (beamCount / 2),
              radius: 360,
              spread: 0,
              width: 42,
              elapsedMs: 0,
              durationMs: Math.round(960 * cdMult),
              damage: Math.round(e.damage * 1.22),
              sourcePt: e.namePt,
              sourceEn: e.nameEn,
              attackerId: e.id,
              detonated: false,
              color: sig === 'araucaria' ? 0x38bdf8 : 0xf43f5e,
            };
            if (k === 0) e.activeTelegraph = t;
            this.telegraphs.push(t);
          }
          e.attackCdMs = Math.round(2300 * cdMult);
          return;
        }
        if (sig === 'caatinga' || sig === 'atlantica') {
          // Dust-Devil / Electric Spiral Volley + Ring Slam!
          const count = e.phase2 ? 8 : 6;
          for (let k = 0; k < count; k++) {
            const a = angle + (k * Math.PI * 2) / count;
            this.spawnProjectile(e.x, e.y - 8, a, 320, Math.round(e.damage * 0.72), e.namePt, e.nameEn);
          }
          const t: ActiveTelegraph = {
            shape: 'ring',
            x: e.x,
            y: e.y + 8,
            angle: 0,
            radius: e.phase2 ? 215 : 175,
            spread: 0,
            width: 0,
            elapsedMs: 0,
            durationMs: Math.round(940 * cdMult),
            damage: Math.round(e.damage * 1.2),
            sourcePt: e.namePt,
            sourceEn: e.nameEn,
            attackerId: e.id,
            detonated: false,
            color: sig === 'caatinga' ? 0xf59e0b : 0x10b981,
          };
          e.activeTelegraph = t;
          this.telegraphs.push(t);
          e.attackCdMs = Math.round(2250 * cdMult);
          return;
        }
        // Goiânia Signature: Red-Tape Stamp (Wide Cone + 5-way Volley!)
        const t: ActiveTelegraph = {
          shape: 'ring',
          x: e.x,
          y: e.y + 8,
          angle: 0,
          radius: 225,
          spread: 0,
          width: 0,
          elapsedMs: 0,
          durationMs: Math.round(980 * cdMult),
          damage: Math.round(e.damage * 1.25),
          sourcePt: e.namePt,
          sourceEn: e.nameEn,
          attackerId: e.id,
          detonated: false,
          color: 0xf97316,
        };
        e.activeTelegraph = t;
        this.telegraphs.push(t);
        for (let k = -2; k <= 2; k++) {
          this.spawnProjectile(e.x, e.y - 8, angle + k * 0.28, 330, Math.round(e.damage * 0.7), e.namePt, e.nameEn);
        }
        e.attackCdMs = Math.round(2350 * cdMult);
        return;
      }
      if (moveIdx === 0) {
        const t: ActiveTelegraph = {
          shape: 'cone',
          x: e.x,
          y: e.y + 8,
          angle,
          radius: e.phase2 ? 195 : 175,
          spread: Math.PI * (e.phase2 ? 0.76 : 0.68),
          width: 0,
          elapsedMs: 0,
          durationMs: Math.round(920 * cdMult),
          damage: e.damage,
          sourcePt: e.namePt,
          sourceEn: e.nameEn,
          attackerId: e.id,
          detonated: false,
        };
        e.activeTelegraph = t;
        this.telegraphs.push(t);
        e.attackCdMs = Math.round(2050 * cdMult);
      } else if (moveIdx === 1) {
        const t: ActiveTelegraph = {
          shape: 'ring',
          x: e.x,
          y: e.y + 8,
          angle: 0,
          radius: e.phase2 ? 168 : 148,
          spread: 0,
          width: 0,
          elapsedMs: 0,
          durationMs: Math.round(1020 * cdMult),
          damage: Math.round(e.damage * 1.15),
          sourcePt: e.namePt,
          sourceEn: e.nameEn,
          attackerId: e.id,
          detonated: false,
        };
        e.activeTelegraph = t;
        this.telegraphs.push(t);
        e.attackCdMs = Math.round(2200 * cdMult);
      } else {
        const offsets = e.phase2 ? [-0.46, -0.23, 0, 0.23, 0.46] : [-0.28, 0, 0.28];
        for (const offset of offsets) {
          this.spawnProjectile(
            e.x,
            e.y - 6,
            angle + offset,
            e.phase2 ? 340 : 310,
            Math.round(e.damage * 0.8),
            e.namePt,
            e.nameEn,
          );
        }
        callbacks.onTelegraphBurst(e.x, e.y, 48, 0xfacc15);
        e.attackCdMs = Math.round(1850 * cdMult);
      }
      return;
    }

    // Elite Captains alternate a radial shockwave slam every 2nd attack!
    if (e.isElite && dist <= 185) {
      e.patternIdx = (e.patternIdx + 1) % 2;
      if (e.patternIdx === 1) {
        const t: ActiveTelegraph = {
          shape: 'ring',
          x: e.x,
          y: e.y + 8,
          angle: 0,
          radius: 132,
          spread: 0,
          width: 0,
          elapsedMs: 0,
          durationMs: Math.round(920 * hMult),
          damage: Math.round(e.damage * 1.15),
          sourcePt: e.namePt,
          sourceEn: e.nameEn,
          attackerId: e.id,
          detonated: false,
        };
        e.activeTelegraph = t;
        this.telegraphs.push(t);
        e.attackCdMs = Math.round(2250 * hMult);
        return;
      }
    }

    if (e.kind === 'mercenary') {
      const t: ActiveTelegraph = {
        shape: 'line',
        x: e.x,
        y: e.y,
        angle,
        radius: 310,
        spread: 0,
        width: 24,
        elapsedMs: 0,
        durationMs: Math.round(720 * hMult),
        damage: e.damage,
        sourcePt: e.namePt,
        sourceEn: e.nameEn,
        attackerId: e.id,
        detonated: false,
      };
      e.activeTelegraph = t;
      this.telegraphs.push(t);
      e.attackCdMs = Math.round(2400 * hMult);
      return;
    }

    if (e.kind === 'disinfo_bot' && dist <= 240) {
      const t: ActiveTelegraph = {
        shape: 'line',
        x: e.x,
        y: e.y + 6,
        angle,
        radius: 200,
        spread: 0,
        width: 44,
        elapsedMs: 0,
        durationMs: Math.round(760 * hMult),
        damage: e.damage,
        sourcePt: e.namePt,
        sourceEn: e.nameEn,
        attackerId: e.id,
        detonated: false,
      };
      e.activeTelegraph = t;
      this.telegraphs.push(t);
      e.attackCdMs = Math.round(2200 * hMult);
      return;
    }

    // Lobbyist & Enforcer melee cone telegraph
    if (dist <= 165) {
      const t: ActiveTelegraph = {
        shape: 'cone',
        x: e.x,
        y: e.y + 8,
        angle,
        radius: e.kind === 'enforcer' ? 142 : 124,
        spread: e.kind === 'enforcer' ? Math.PI * 0.65 : Math.PI * 0.55,
        width: 0,
        elapsedMs: 0,
        durationMs: Math.round((e.kind === 'enforcer' ? 920 : 780) * hMult),
        damage: e.damage,
        sourcePt: e.namePt,
        sourceEn: e.nameEn,
        attackerId: e.id,
        detonated: false,
      };
      e.activeTelegraph = t;
      this.telegraphs.push(t);
      e.attackCdMs = Math.round((e.kind === 'enforcer' ? 2350 : 1950) * hMult);
    }
  }

  private spawnProjectile(
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    sourcePt: string,
    sourceEn: string,
  ): void {
    const sprite = this.scene.add.image(x, y, TEXTURE_KEYS.projEnemy).setDepth(45).setScale(1.05);
    this.projectiles.push({
      sprite,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      lifeMs: 2100,
      sourcePt,
      sourceEn,
    });
  }

  private drawTelegraph(t: ActiveTelegraph, progress: number): void {
    const g = this.telegraphGfx;
    const borderColor = t.color ?? 0xff2a55;
    const isFlash = t.color === 0xd946ef;
    const fillAlpha = isFlash ? 0.2 + progress * 0.42 : 0.16 + progress * 0.28;

    if (t.shape === 'ring') {
      g.fillStyle(borderColor, 0.12);
      g.fillCircle(t.x, t.y, t.radius);
      g.fillStyle(borderColor, fillAlpha);
      g.fillCircle(t.x, t.y, t.radius * progress);
      g.lineStyle(3, borderColor, 0.92);
      g.strokeCircle(t.x, t.y, t.radius);
      return;
    }

    if (t.shape === 'cone') {
      const a0 = t.angle - t.spread / 2;
      const a1 = t.angle + t.spread / 2;
      // Full telegraph outline sector
      g.fillStyle(borderColor, 0.14);
      g.beginPath();
      g.moveTo(t.x, t.y);
      g.arc(t.x, t.y, t.radius, a0, a1, false);
      g.closePath();
      g.fillPath();

      // Expanding inner fill showing exact detonation timing
      g.fillStyle(isFlash ? 0xf5d0fe : borderColor, fillAlpha);
      g.beginPath();
      g.moveTo(t.x, t.y);
      g.arc(t.x, t.y, t.radius * progress, a0, a1, false);
      g.closePath();
      g.fillPath();

      g.lineStyle(3, isFlash ? 0xf5d0fe : borderColor, 0.96);
      g.beginPath();
      g.moveTo(t.x, t.y);
      g.arc(t.x, t.y, t.radius, a0, a1, false);
      g.closePath();
      g.strokePath();
      return;
    }

    // 'line' shape: rotated rectangle
    const cos = Math.cos(t.angle);
    const sin = Math.sin(t.angle);
    const hw = t.width / 2;
    const px = -sin * hw;
    const py = cos * hw;
    const ex = t.x + cos * t.radius;
    const ey = t.y + sin * t.radius;
    const fx = t.x + cos * (t.radius * progress);
    const fy = t.y + sin * (t.radius * progress);

    const pts = this.linePts;
    pts[0].x = t.x + px;
    pts[0].y = t.y + py;
    pts[1].x = ex + px;
    pts[1].y = ey + py;
    pts[2].x = ex - px;
    pts[2].y = ey - py;
    pts[3].x = t.x - px;
    pts[3].y = t.y - py;

    g.fillStyle(borderColor, 0.14);
    g.fillPoints(pts, true);

    pts[1].x = fx + px;
    pts[1].y = fy + py;
    pts[2].x = fx - px;
    pts[2].y = fy - py;
    g.fillStyle(borderColor, fillAlpha);
    g.fillPoints(pts, true);

    pts[1].x = ex + px;
    pts[1].y = ey + py;
    pts[2].x = ex - px;
    pts[2].y = ey - py;
    g.lineStyle(2.5, borderColor, 0.92);
    g.strokePoints(pts, true);
  }

  clear(): void {
    for (const e of this.enemies) {
      e.sprite.destroy();
      e.shadow.destroy();
      e.eliteAura?.destroy();
      e.hpBg.destroy();
      e.hpFill.destroy();
      e.staggerFill?.destroy();
      e.nameText.destroy();
    }
    this.enemies = [];
    for (const p of this.projectiles) p.sprite.destroy();
    this.projectiles = [];
    this.telegraphs = [];
    this.telegraphGfx.clear();
  }

  destroy(): void {
    this.clear();
    this.telegraphGfx.destroy();
  }
}
