import Phaser from 'phaser';
import type { ExpeditionDef } from '../../../data/expeditions';
import type { MapDef } from '../../../data/maps';
import { TEXTURE_KEYS } from '../../assetManifest';
import { MAP1_ATLAS_FRAMES, MAP1_ATLAS_KEY } from '../../map1Atlas';
import { EXPEDITION_BIOME_KEYS, EXP_TEX } from '../expeditionAssets';
import type { ExpeditionTierIndex } from '../types';

interface CampVisual {
  tierIndex: ExpeditionTierIndex;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  active: boolean;
}

export interface WorldCollider {
  x: number;
  y: number;
  r: number;
}

/**
 * Renders the 4-tier vertical 2.5D terrain for an Expedition chapter:
 * bespoke Solarpunk limestone courtyard tile (tinted per biome), lush canyon rim borders,
 * dynamic horizontal cliff walls with drop shadows, flanking rim scenery,
 * interior tactical cover islands forming left/center/right lanes,
 * camp checkpoint beacons, and atmospheric sunlight overlay.
 */
export class TerrainSystem {
  private objects: Phaser.GameObjects.GameObject[] = [];
  private camps: CampVisual[] = [];
  colliders: WorldCollider[] = [];
  private pulseTime = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  private resolveMapTexture(mapDef: MapDef, baseKey: string): [string, string | undefined] {
    const skinned = mapDef.skins[baseKey];
    const key = skinned && this.scene.textures.exists(skinned) ? skinned : baseKey;
    if (MAP1_ATLAS_FRAMES.has(key) && this.scene.textures.exists(MAP1_ATLAS_KEY)) {
      return [MAP1_ATLAS_KEY, key];
    }
    return [key, undefined];
  }

  private placeSceneryProp(
    x: number,
    y: number,
    kind: 'treeA' | 'treeB' | 'bldgA' | 'bldgB',
    colR: number,
    textures: {
      treeA: [string, string | undefined];
      treeB: [string, string | undefined];
      bldgA: [string, string | undefined];
      bldgB: [string, string | undefined];
    },
    isInteriorIsland = false,
  ): void {
    if (isInteriorIsland) {
      const islandBed = this.scene.add.graphics().setDepth(3);
      islandBed.fillStyle(0x0b2e21, 0.36);
      islandBed.fillEllipse(x, y + 12, colR * 2.5, colR * 1.55);
      islandBed.lineStyle(2.5, 0x34d399, 0.35);
      islandBed.strokeEllipse(x, y + 12, colR * 2.5, colR * 1.55);
      this.objects.push(islandBed);
    }

    const sh = this.scene.add
      .image(x, y + 24, TEXTURE_KEYS.shadowOval)
      .setScale(kind.startsWith('bldg') ? 2.0 : 1.5, 1.2)
      .setDepth(4);

    const [tex, frame] = textures[kind];
    const scale = kind === 'treeA' ? 0.56 : 0.54;
    if (this.scene.textures.exists(tex)) {
      const sp = this.scene.add
        .image(x, y, tex, frame)
        .setScale(scale)
        .setOrigin(0.5, 0.78)
        .setDepth(10 + y / 400);
      this.objects.push(sp);
    }
    this.objects.push(sh);
    this.colliders.push({ x, y: y + 8, r: colR });
  }

  build(exp: ExpeditionDef, mapDef: MapDef): void {
    this.destroy();
    const w = exp.worldWidth;
    const h = exp.worldHeight;

    // 1. Bespoke per-biome floor tile (extended horizontally for ultrawide monitors)
    const padX = 640;
    const fullW = w + padX * 2;
    const biomeKeys = EXPEDITION_BIOME_KEYS[exp.mapId];
    const hasDedicatedFloor = biomeKeys && this.scene.textures.exists(biomeKeys.tile);
    const stoneKey = hasDedicatedFloor
      ? biomeKeys.tile
      : this.scene.textures.exists(EXP_TEX.tileStone)
        ? EXP_TEX.tileStone
        : TEXTURE_KEYS.cityBlockSolar;
    const groundStone = this.scene.add
      .tileSprite(w / 2, h / 2, fullW, h, stoneKey)
      .setDepth(0);
    // Dedicated biome tiles carry their own rich hand-painted palette; only tint fallback stone
    if (!hasDedicatedFloor || exp.mapId === 'goiania') {
      groundStone.setTint(exp.palette.floorTint);
    }
    this.objects.push(groundStone);

    // 2. Soft grassy canyon borders & sunlit courtyard garden trails
    const pathGfx = this.scene.add.graphics().setDepth(2);

    pathGfx.fillStyle(0x0b261c, 0.42);
    pathGfx.fillRect(-padX, 0, 82 + padX, h);
    pathGfx.fillRect(w - 82, 0, 82 + padX, h);
    pathGfx.lineStyle(4, exp.palette.accentColor, 0.28);
    pathGfx.lineBetween(82, 0, 82, h);
    pathGfx.lineBetween(w - 82, 0, w - 82, h);

    for (const tier of exp.tiers) {
      const startY = tier.campPos.y;
      const endY = tier.ladderUp ? tier.ladderUp.bottomY : tier.lieutenant ? tier.lieutenant.y + 40 : tier.yMin + 120;
      const targetX = tier.ladderUp ? tier.ladderUp.x : w / 2;
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = Phaser.Math.Linear(tier.campPos.x, targetX, t) + Math.sin(t * Math.PI * 2) * 42;
        const py = Phaser.Math.Linear(startY, endY, t);
        pathGfx.fillStyle(0xfef9c3, 0.14);
        pathGfx.fillEllipse(px, py, 74, 38);
      }
    }
    this.objects.push(pathGfx);

    // 3. Dynamic 2.5D Horizontal Cliff Walls separating consecutive terraces (1->2, 2->3, 3->4)
    const hasDedicatedCliff = biomeKeys && this.scene.textures.exists(biomeKeys.cliff);
    const cliffKey = hasDedicatedCliff ? biomeKeys.cliff : EXP_TEX.cliff;
    for (let i = 0; i < exp.tiers.length - 1; i++) {
      const lower = exp.tiers[i];
      const upper = exp.tiers[i + 1];
      const yTop = upper.yMax;
      const cliffH = Math.max(120, lower.yMin - upper.yMax + 8);
      const shadow = this.scene.add
        .rectangle(w / 2, yTop + cliffH + 12, fullW, 36, 0x051410, 0.46)
        .setDepth(3);
      const cliff = this.scene.add
        .tileSprite(w / 2, yTop + cliffH / 2, fullW, cliffH, cliffKey)
        .setDepth(4);
      if (!hasDedicatedCliff || exp.mapId === 'goiania') {
        cliff.setTint(exp.palette.cliffTint);
      }
      this.objects.push(shadow, cliff);
    }

    // 4. Flanking Biome Scenery + Interior Tactical Cover Islands
    const textures = {
      treeA: this.resolveMapTexture(mapDef, TEXTURE_KEYS.treeIpeYellow),
      treeB: this.resolveMapTexture(mapDef, TEXTURE_KEYS.treeIpePink),
      bldgA: this.resolveMapTexture(mapDef, TEXTURE_KEYS.buildingSolarA),
      bldgB: this.resolveMapTexture(mapDef, TEXTURE_KEYS.buildingSolarB),
    };

    for (const tier of exp.tiers) {
      const span = tier.yMax - tier.yMin;
      const flankSpots = [
        { x: 60, y: tier.yMax - 115, kind: 'treeA' as const, colR: 46 },
        { x: w - 60, y: tier.yMax - 135, kind: 'treeB' as const, colR: 46 },
        { x: 66, y: tier.yMax - span * 0.42, kind: 'bldgA' as const, colR: 58 },
        { x: w - 66, y: tier.yMax - span * 0.45, kind: 'bldgB' as const, colR: 58 },
        { x: 62, y: tier.yMin + span * 0.28, kind: 'treeB' as const, colR: 46 },
        { x: w - 62, y: tier.yMin + span * 0.26, kind: 'treeA' as const, colR: 46 },
        { x: 64, y: tier.yMin + 86, kind: 'bldgB' as const, colR: 54 },
        { x: w - 64, y: tier.yMin + 86, kind: 'bldgA' as const, colR: 54 },
      ];
      for (const spot of flankSpots) {
        this.placeSceneryProp(spot.x, spot.y, spot.kind, spot.colR, textures, false);
      }

      // Interior cover islands creating left/center/right tactical lanes
      for (const lm of tier.landmarks) {
        this.placeSceneryProp(lm.x, lm.y, lm.kind, lm.colR, textures, true);
      }

      // 5. Solarpunk Camp Checkpoint Beacon (walkable ground mosaic pad — refills Solar Flask to 3/3!)
      const campSh = this.scene.add
        .image(tier.campPos.x, tier.campPos.y + 18, TEXTURE_KEYS.shadowOval)
        .setScale(1.75, 1.3)
        .setDepth(4);
      const campSprite = this.scene.add
        .image(tier.campPos.x, tier.campPos.y, EXP_TEX.camp)
        .setScale(0.58)
        .setOrigin(0.5, 0.65)
        .setDepth(6);
      const ring = this.scene.add.graphics().setDepth(5);
      this.objects.push(campSh, campSprite, ring);
      this.camps.push({
        tierIndex: tier.index,
        x: tier.campPos.x,
        y: tier.campPos.y,
        sprite: campSprite,
        ring,
        active: tier.index === 1,
      });
    }

    // 6. Warm atmospheric tint layer (fixed to screen)
    const ambient = this.scene.add
      .rectangle(0, 0, 4096, 4096, exp.palette.ambientColor, exp.palette.ambientAlpha)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(82);
    this.objects.push(ambient);
  }

  activateCamp(tierIndex: ExpeditionTierIndex): void {
    for (const c of this.camps) {
      if (c.tierIndex <= tierIndex) c.active = true;
    }
  }

  isNearActiveCamp(px: number, py: number): boolean {
    for (const c of this.camps) {
      if (c.active && Math.hypot(px - c.x, py - c.y) <= 92) return true;
    }
    return false;
  }

  update(dtSec: number): void {
    this.pulseTime += dtSec;
    for (const c of this.camps) {
      c.ring.clear();
      const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * 3.2 + c.tierIndex);
      if (c.active) {
        c.ring.lineStyle(3, 0x34d399, 0.45 + pulse * 0.35);
        c.ring.strokeCircle(c.x, c.y + 8, 56 + pulse * 6);
        c.sprite.clearTint();
      } else {
        c.ring.lineStyle(2, 0x94a3b8, 0.25);
        c.ring.strokeCircle(c.x, c.y + 8, 50);
        c.sprite.setTint(0x94a3b8);
      }
    }
  }

  /** Clamps free movement inside the active terrace bounds. */
  clampToTier(x: number, y: number, tierIndex: ExpeditionTierIndex, exp: ExpeditionDef): { x: number; y: number } {
    const tier = exp.tiers[tierIndex - 1];
    const clampedX = Phaser.Math.Clamp(x, 108, exp.worldWidth - 108);
    const clampedY = Phaser.Math.Clamp(y, tier.yMin + 14, tier.yMax - 14);
    return { x: clampedX, y: clampedY };
  }

  destroy(): void {
    this.objects.forEach((o) => o.destroy());
    this.objects = [];
    this.camps = [];
    this.colliders = [];
  }
}
