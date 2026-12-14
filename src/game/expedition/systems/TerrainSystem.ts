import Phaser from 'phaser';
import type { ExpeditionDef } from '../../../data/expeditions';
import type { MapDef } from '../../../data/maps';
import { TEXTURE_KEYS } from '../../assetManifest';
import { MAP1_ATLAS_FRAMES, MAP1_ATLAS_KEY } from '../../map1Atlas';
import { EXP_TEX } from '../expeditionAssets';

interface CampVisual {
  tierIndex: 1 | 2 | 3;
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
 * Renders the 3-tier vertical 2.5D terrain for an Expedition chapter:
 * bespoke Solarpunk limestone courtyard tile (tinted per biome), lush canyon rim borders,
 * 2 horizontal cliff walls with drop shadows, flanking trees/buildings with real collision,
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

  build(exp: ExpeditionDef, mapDef: MapDef): void {
    this.destroy();
    const w = exp.worldWidth;
    const h = exp.worldHeight;

    // 1. Bespoke Solarpunk cobblestone & mossy limestone courtyard tile (harmonizes with cliff walls!)
    const stoneKey = this.scene.textures.exists(EXP_TEX.tileStone) ? EXP_TEX.tileStone : TEXTURE_KEYS.cityBlockSolar;
    const groundStone = this.scene.add
      .tileSprite(w / 2, h / 2, w, h, stoneKey)
      .setDepth(0)
      .setTint(exp.palette.floorTint);
    this.objects.push(groundStone);

    // 2. Soft grassy canyon borders, subtle terrace lighting & winding garden trail
    const pathGfx = this.scene.add.graphics().setDepth(2);

    // Lush side-rim grassy verges framing the walkable corridor (gives a grounded 2.5D gorge feel)
    pathGfx.fillStyle(0x0b261c, 0.34);
    pathGfx.fillRect(0, 0, 74, h);
    pathGfx.fillRect(w - 74, 0, 74, h);
    pathGfx.lineStyle(4, exp.palette.accentColor, 0.25);
    pathGfx.lineBetween(74, 0, 74, h);
    pathGfx.lineBetween(w - 74, 0, w - 74, h);

    for (const tier of exp.tiers) {
      // Soft golden sunlit trail leading from camp -> encounter -> ladder
      const startY = tier.campPos.y;
      const endY = tier.ladderUp ? tier.ladderUp.bottomY : tier.lieutenant ? tier.lieutenant.y + 40 : tier.yMin + 120;
      const targetX = tier.ladderUp ? tier.ladderUp.x : w / 2;
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const px = Phaser.Math.Linear(tier.campPos.x, targetX, t) + Math.sin(t * Math.PI * 2) * 32;
        const py = Phaser.Math.Linear(startY, endY, t);
        pathGfx.fillStyle(0xfef9c3, 0.14);
        pathGfx.fillEllipse(px, py, 66, 34);
      }
    }
    this.objects.push(pathGfx);

    // 3. Two 2.5D Horizontal Cliff Walls separating Tiers 1->2 (y 1570..1710) and Tiers 2->3 (y 790..930)
    const cliffBands = [
      { yTop: 1570, height: 148 },
      { yTop: 790, height: 148 },
    ];
    for (const band of cliffBands) {
      const shadow = this.scene.add
        .rectangle(w / 2, band.yTop + band.height + 12, w, 36, 0x051410, 0.44)
        .setDepth(3);
      const cliff = this.scene.add
        .tileSprite(w / 2, band.yTop + band.height / 2, w, band.height, EXP_TEX.cliff)
        .setDepth(4)
        .setTint(exp.palette.cliffTint);
      this.objects.push(shadow, cliff);
    }

    // 4. Flanking Biome Scenery (trees & buildings along left/right rims with solid collision!)
    const [treeKeyA, treeFrameA] = this.resolveMapTexture(mapDef, TEXTURE_KEYS.treeIpeYellow);
    const [treeKeyB, treeFrameB] = this.resolveMapTexture(mapDef, TEXTURE_KEYS.treeIpePink);
    const [bldgKeyA, bldgFrameA] = this.resolveMapTexture(mapDef, TEXTURE_KEYS.buildingSolarA);
    const [bldgKeyB, bldgFrameB] = this.resolveMapTexture(mapDef, TEXTURE_KEYS.buildingSolarB);

    for (const tier of exp.tiers) {
      const midY = (tier.yMin + tier.yMax) / 2;
      const flankSpots = [
        { x: 58, y: tier.yMax - 110, kind: 'treeA' as const, colR: 46 },
        { x: w - 58, y: tier.yMax - 130, kind: 'treeB' as const, colR: 46 },
        { x: 64, y: midY, kind: 'bldgA' as const, colR: 58 },
        { x: w - 64, y: midY - 30, kind: 'bldgB' as const, colR: 58 },
        { x: 60, y: tier.yMin + 95, kind: 'treeB' as const, colR: 46 },
        { x: w - 60, y: tier.yMin + 90, kind: 'treeA' as const, colR: 46 },
      ];
      for (const spot of flankSpots) {
        const sh = this.scene.add
          .image(spot.x, spot.y + 24, TEXTURE_KEYS.shadowOval)
          .setScale(spot.kind.startsWith('bldg') ? 2.0 : 1.5, 1.2)
          .setDepth(4);
        let tex = treeKeyA;
        let frame = treeFrameA;
        let scale = 0.56;
        if (spot.kind === 'treeB') {
          tex = treeKeyB;
          frame = treeFrameB;
          scale = 0.54;
        } else if (spot.kind === 'bldgA') {
          tex = bldgKeyA;
          frame = bldgFrameA;
          scale = 0.54;
        } else if (spot.kind === 'bldgB') {
          tex = bldgKeyB;
          frame = bldgFrameB;
          scale = 0.54;
        }
        if (this.scene.textures.exists(tex)) {
          const sp = this.scene.add
            .image(spot.x, spot.y, tex, frame)
            .setScale(scale)
            .setOrigin(0.5, 0.78)
            .setDepth(10 + spot.y / 400);
          this.objects.push(sp);
        }
        this.objects.push(sh);
        this.colliders.push({ x: spot.x, y: spot.y + 8, r: spot.colR });
      }

      // 5. Solarpunk Camp Checkpoint Beacon (with solid lantern-post center collider so Gabriel stands around it cleanly!)
      const campSh = this.scene.add
        .image(tier.campPos.x, tier.campPos.y + 18, TEXTURE_KEYS.shadowOval)
        .setScale(1.75, 1.3)
        .setDepth(4);
      const campSprite = this.scene.add
        .image(tier.campPos.x, tier.campPos.y, EXP_TEX.camp)
        .setScale(0.58)
        .setOrigin(0.5, 0.65)
        .setDepth(10 + tier.campPos.y / 400);
      const ring = this.scene.add.graphics().setDepth(5);
      this.objects.push(campSh, campSprite, ring);
      this.colliders.push({ x: tier.campPos.x, y: tier.campPos.y + 6, r: 22 });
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

  activateCamp(tierIndex: 1 | 2 | 3): void {
    for (const c of this.camps) {
      if (c.tierIndex <= tierIndex) c.active = true;
    }
  }

  isNearActiveCamp(px: number, py: number): boolean {
    for (const c of this.camps) {
      if (c.active && Math.hypot(px - c.x, py - c.y) <= 84) return true;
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
        c.ring.strokeCircle(c.x, c.y + 8, 54 + pulse * 6);
        c.sprite.clearTint();
      } else {
        c.ring.lineStyle(2, 0x94a3b8, 0.25);
        c.ring.strokeCircle(c.x, c.y + 8, 48);
        c.sprite.setTint(0x94a3b8);
      }
    }
  }

  /** Clamps free movement inside the active terrace bounds (cliff walls block walking until climbing a ladder). */
  clampToTier(x: number, y: number, tierIndex: 1 | 2 | 3, exp: ExpeditionDef): { x: number; y: number } {
    const tier = exp.tiers[tierIndex - 1];
    const clampedX = Phaser.Math.Clamp(x, 96, exp.worldWidth - 96);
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
