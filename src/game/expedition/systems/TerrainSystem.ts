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
  active: boolean;
  lastTintedActive: boolean;
}

interface CullableVisual {
  obj: Phaser.GameObjects.Components.Visible;
  x: number;
  y: number;
  visible: boolean;
}

export interface WorldCollider {
  x: number;
  y: number;
  r: number;
  blocksShots?: boolean;
}

/**
 * Renders the 4-tier vertical 2.5D terrain for an Expedition chapter:
 * bespoke Solarpunk limestone courtyard tile (tinted per biome), lush canyon rim borders,
 * dynamic horizontal cliff walls with drop shadows, flanking rim scenery,
 * interior tactical cover islands forming left/center/right lanes,
 * camp checkpoint beacons, and atmospheric sunlight overlay.
 */
interface SwayingTree {
  sprite: Phaser.GameObjects.Image;
  baseScale: number;
  phase: number;
}

export interface ExpeditionBarricade {
  x: number;
  y: number;
  r: number;
  hp: number;
  tierIndex: ExpeditionTierIndex;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  broken: boolean;
}

export class TerrainSystem {
  private objects: Phaser.GameObjects.GameObject[] = [];
  private cullables: CullableVisual[] = [];
  private swayingTrees: SwayingTree[] = [];
  private camps: CampVisual[] = [];
  barricades: ExpeditionBarricade[] = [];
  private campRingGfx: Phaser.GameObjects.Graphics | null = null;
  private groundStone: Phaser.GameObjects.TileSprite | null = null;
  private ambientRect: Phaser.GameObjects.Rectangle | null = null;
  private resizeHandler: (() => void) | null = null;
  private groundFollowHandler: (() => void) | null = null;
  private lastCullScrollY = Number.NaN;
  private lastAmbientZoom = Number.NaN;
  colliders: WorldCollider[] = [];
  private pulseTime = 0;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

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
      this.cullables.push({ obj: islandBed, x, y: y + 12, visible: true });
    }

    const sh = this.scene.add
      .image(x, y + 24, TEXTURE_KEYS.shadowOval)
      .setScale(kind.startsWith('bldg') ? 2.0 : 1.5, 1.2)
      .setDepth(4);

    // Avoid waist-high miniature multi-story buildings inside Act I lanes:
    // keep grand buildings on the canyon rims (scale 0.72) and render interior cover as lush street-scale solar groves!
    const effectiveKind =
      isInteriorIsland && (kind === 'bldgA' || kind === 'bldgB') ? (kind === 'bldgA' ? 'treeA' : 'treeB') : kind;
    const [tex, frame] = textures[effectiveKind];
    const scale = isInteriorIsland
      ? effectiveKind === 'treeA'
        ? 0.64
        : 0.62
      : effectiveKind.startsWith('bldg')
        ? 0.72
        : 0.58;
    if (this.scene.textures.exists(tex)) {
      const sp = this.scene.add
        .image(x, y, tex, frame)
        .setScale(scale)
        .setOrigin(0.5, 0.78)
        .setDepth(10 + y / 400);
      this.objects.push(sp);
      this.cullables.push({ obj: sp, x, y, visible: true });
      if (effectiveKind === 'treeA' || effectiveKind === 'treeB') {
        this.swayingTrees.push({ sprite: sp, baseScale: scale, phase: (x * 0.017 + y * 0.011) % (Math.PI * 2) });
      }
    }
    this.objects.push(sh);
    this.cullables.push({ obj: sh, x, y: y + 24, visible: true });
    this.colliders.push({ x, y: y + 8, r: colR, blocksShots: true });
  }

  build(exp: ExpeditionDef, mapDef: MapDef): void {
    this.destroy();
    const w = exp.worldWidth;
    const h = exp.worldHeight;

    // 1. Bespoke per-biome floor tile (screen-sized scrollFactor(0) TileSprite keeps VRAM ~2–8 MB even at 2× world sizes!)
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
      .tileSprite(
        this.scene.scale.width * 0.5,
        this.scene.scale.height * 0.5,
        this.scene.scale.width + 16,
        this.scene.scale.height + 16,
        stoneKey,
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(0);
    // Dedicated biome tiles carry their own rich hand-painted palette; only tint fallback stone
    if (!hasDedicatedFloor || exp.mapId === 'goiania') {
      groundStone.setTint(exp.palette.floorTint);
    }
    this.groundStone = groundStone;
    this.objects.push(groundStone);

    // 2. Organic scalloped canyon foliage/stone rim borders & sunlit courtyard garden trails
    const pathGfx = this.scene.add.graphics().setDepth(2);

    // Deep lush outer canopy backdrop well outside the scalloped edge (for 1920x1080+ ultrawide & summit headroom)
    const outerInset = 34;
    pathGfx.fillStyle(0x071c14, 0.72);
    pathGfx.fillRect(-padX, -180, outerInset + padX, h + 220);
    pathGfx.fillRect(w - outerInset, -180, outerInset + padX, h + 220);

    // Soft multi-layered dark-emerald canopy/moss verge + warm sunlit stone edging
    // (organic overlapping scalloped ellipses along full vertical height — no straight gutter lines!)
    for (let y = -160; y <= h + 40; y += 44) {
      const waveL = Math.sin(y * 0.015) * 12 + Math.cos(y * 0.039) * 6;
      const waveR = Math.sin(y * 0.017 + 1.9) * 12 + Math.cos(y * 0.043 + 0.8) * 6;
      const sizeModL = Math.sin(y * 0.029) * 10;
      const sizeModR = Math.cos(y * 0.031) * 10;

      // Layer A: Subtle warm sunlit stone rim edging along playable courtyard lip
      pathGfx.fillStyle(0x162921, 0.28);
      pathGfx.fillEllipse(84 + waveL * 0.75, y + 6, 46 + sizeModL * 0.4, 58 + sizeModL * 0.5);
      pathGfx.fillEllipse(w - 84 + waveR * 0.75, y + 6, 46 + sizeModR * 0.4, 58 + sizeModR * 0.5);

      pathGfx.fillStyle(0xfef3c7, 0.22);
      pathGfx.fillEllipse(82 + waveL * 0.75, y, 36 + sizeModL * 0.35, 50 + sizeModL * 0.4);
      pathGfx.fillEllipse(w - 82 + waveR * 0.75, y, 36 + sizeModR * 0.35, 50 + sizeModR * 0.4);

      // Layer B: Dark-emerald moss verge outside x < 86 and x > w - 86
      pathGfx.fillStyle(0x0b2e20, 0.68);
      pathGfx.fillEllipse(44 + waveL, y + 8, 92 + sizeModL, 74 + sizeModL * 0.6);
      pathGfx.fillEllipse(w - 44 + waveR, y + 8, 92 + sizeModR, 74 + sizeModR * 0.6);

      // Layer C: Layered emerald canopy scallops & subtle sunlit leaf tufts
      pathGfx.fillStyle(0x114530, 0.56);
      pathGfx.fillEllipse(24 + waveL * 0.85, y - 4, 86 + sizeModL * 0.7, 68 + sizeModL * 0.5);
      pathGfx.fillEllipse(w - 24 + waveR * 0.85, y - 4, 86 + sizeModR * 0.7, 68 + sizeModR * 0.5);

      if (Math.round(y / 44) % 2 === 0) {
        pathGfx.fillStyle(exp.palette.accentColor, 0.14);
        pathGfx.fillEllipse(66 + waveL * 0.7, y - 6, 30, 42);
        pathGfx.fillEllipse(w - 66 + waveR * 0.7, y + 6, 30, 42);
      }

      // Outer ultrawide canopy depth puffs so wide viewports look lush and organic
      if (Math.round(y / 44) % 3 === 0) {
        pathGfx.fillStyle(0x0d3625, 0.42);
        pathGfx.fillEllipse(-58 + waveL * 1.4, y + 12, 148, 108);
        pathGfx.fillEllipse(w + 58 + waveR * 1.4, y - 12, 148, 108);
        pathGfx.fillStyle(0x092419, 0.48);
        pathGfx.fillEllipse(-175 + waveL * 1.8, y - 8, 190, 128);
        pathGfx.fillEllipse(w + 175 + waveR * 1.8, y + 8, 190, 128);
      }
    }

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
      const shadow = this.scene.add.rectangle(w / 2, yTop + cliffH + 12, fullW, 36, 0x051410, 0.46).setDepth(3);
      const cliff = this.scene.add.tileSprite(w / 2, yTop + cliffH / 2, fullW, cliffH, cliffKey).setDepth(4);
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
      const isActive = tier.index === 1;
      if (!isActive) campSprite.setTint(0x94a3b8);
      this.objects.push(campSh, campSprite);
      this.cullables.push(
        { obj: campSh, x: tier.campPos.x, y: tier.campPos.y + 18, visible: true },
        { obj: campSprite, x: tier.campPos.x, y: tier.campPos.y, visible: true },
      );
      this.camps.push({
        tierIndex: tier.index,
        x: tier.campPos.x,
        y: tier.campPos.y,
        sprite: campSprite,
        active: isActive,
        lastTintedActive: isActive,
      });
      // Register solid pylon hubs for rotating Brasília security lasers so Gabriel cannot stand inside the emitter
      for (const h of tier.hazards) {
        if (h.kind === 'laser_pillar') {
          this.colliders.push({ x: h.x, y: h.y, r: 18, blocksShots: true });
        }
      }

      // Warm dappled sunlit canopy pools across the wide terrace so floors have atmospheric depth
      if (this.scene.textures.exists(TEXTURE_KEYS.lampGlow)) {
        const sunX = [w * 0.25, w * 0.5, w * 0.75];
        const midY = (tier.yMin + tier.yMax) * 0.5;
        for (let si = 0; si < sunX.length; si++) {
          const glow = this.scene.add
            .image(sunX[si], midY + (si % 2 === 0 ? -120 : 120), TEXTURE_KEYS.lampGlow)
            .setDepth(3.2)
            .setScale(2.6)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setAlpha(0.14);
          this.objects.push(glow);
          this.cullables.push({ obj: glow, x: sunX[si], y: midY, visible: true });
        }
      }

      // Destructible Act I lobby barricades guarding side-clearing flanks (smash with Dash or Skills for +4 Shards!)
      if (tier.index <= 3) {
        const bPositions = [
          { x: Math.round(w * 0.27), y: Math.round((tier.yMin + tier.yMax) * 0.5) },
          { x: Math.round(w * 0.73), y: Math.round((tier.yMin + tier.yMax) * 0.5 - 60) },
        ];
        const [barTex, barFrame] = this.resolveMapTexture(mapDef, TEXTURE_KEYS.propBarricade);
        for (const bp of bPositions) {
          const bSh = this.scene.add
            .image(bp.x, bp.y + 18, TEXTURE_KEYS.shadowOval)
            .setScale(1.15, 0.9)
            .setDepth(4);
          const bSp = this.scene.add
            .image(bp.x, bp.y, barTex, barFrame)
            .setScale(0.56)
            .setOrigin(0.5, 0.72)
            .setDepth(10 + bp.y / 400);
          this.objects.push(bSh, bSp);
          this.cullables.push(
            { obj: bSh, x: bp.x, y: bp.y + 18, visible: true },
            { obj: bSp, x: bp.x, y: bp.y, visible: true },
          );
          this.barricades.push({
            x: bp.x,
            y: bp.y,
            r: 28,
            hp: 45,
            tierIndex: tier.index,
            sprite: bSp,
            shadow: bSh,
            broken: false,
          });
        }
      }
    }

    // Shared camp pulse ring graphics across all 4 tiers
    this.campRingGfx = this.scene.add.graphics().setDepth(5);
    this.objects.push(this.campRingGfx);

    // 6. Warm atmospheric tint layer (viewport-sized, fixed to screen)
    this.ambientRect = this.scene.add
      .rectangle(
        0,
        0,
        this.scene.scale.width,
        this.scene.scale.height,
        exp.palette.ambientColor,
        exp.palette.ambientAlpha,
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(82);
    this.objects.push(this.ambientRect);
    this.syncAmbientRect();

    this.resizeHandler = () => this.syncAmbientRect();
    this.scene.scale.on('resize', this.resizeHandler);
    this.groundFollowHandler = () => this.syncGroundPosition();
    this.scene.cameras?.main?.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this.groundFollowHandler);
  }

  private syncAmbientRect(): void {
    const sw = this.scene.scale.width;
    const sh = this.scene.scale.height;
    const zoom = Math.max(0.1, this.scene.cameras?.main?.zoom ?? 1);
    this.lastAmbientZoom = zoom;
    const vw = Math.ceil(sw / zoom) + 16;
    const vh = Math.ceil(sh / zoom) + 16;
    if (this.ambientRect?.scene) {
      this.ambientRect.setPosition(sw * 0.5, sh * 0.5).setSize(vw, vh);
    }
    if (this.groundStone?.scene) {
      this.groundStone.setPosition(sw * 0.5, sh * 0.5).setSize(vw, vh);
      this.syncGroundPosition();
    }
  }

  syncGroundPosition(): void {
    const cam = this.scene.cameras?.main;
    if (!cam || !this.groundStone?.scene) return;
    this.groundStone.tilePositionX = cam.midPoint.x - this.groundStone.width * 0.5;
    this.groundStone.tilePositionY = cam.midPoint.y - this.groundStone.height * 0.5;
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
    const cam = this.scene.cameras?.main;
    const view = cam?.worldView;

    if (cam && (this.ambientRect || this.groundStone) && cam.zoom !== this.lastAmbientZoom) {
      this.syncAmbientRect();
    } else {
      this.syncGroundPosition();
    }

    // Vertical frustum culling for static scenery props (only when camera scrollY moves > 24px)
    if (cam && view && (Number.isNaN(this.lastCullScrollY) || Math.abs(cam.scrollY - this.lastCullScrollY) > 24)) {
      this.lastCullScrollY = cam.scrollY;
      const minY = view.y - 240;
      const maxY = view.bottom + 240;
      for (let i = 0; i < this.cullables.length; i++) {
        const item = this.cullables[i];
        const shouldShow = item.y >= minY && item.y <= maxY;
        if (item.visible !== shouldShow) {
          item.visible = shouldShow;
          item.obj.setVisible(shouldShow);
        }
      }
    }

    // Living foliage wind-sway on visible trees (zero extra draw calls!)
    for (let i = 0; i < this.swayingTrees.length; i++) {
      const tr = this.swayingTrees[i];
      if (!tr.sprite.visible) continue;
      const sway = Math.sin(this.pulseTime * 1.9 + tr.phase);
      tr.sprite.rotation = sway * 0.032;
      tr.sprite.scaleX = tr.baseScale * (1 + sway * 0.014);
    }

    const ringGfx = this.campRingGfx;
    if (ringGfx) ringGfx.clear();

    const campMinX = view ? view.x - 120 : -Infinity;
    const campMaxX = view ? view.right + 120 : Infinity;
    const campMinY = view ? view.y - 120 : -Infinity;
    const campMaxY = view ? view.bottom + 120 : Infinity;

    for (let i = 0; i < this.camps.length; i++) {
      const c = this.camps[i];
      if (c.lastTintedActive !== c.active) {
        c.lastTintedActive = c.active;
        if (c.active) c.sprite.clearTint();
        else c.sprite.setTint(0x94a3b8);
      }
      if (!ringGfx) continue;
      if (c.x < campMinX || c.x > campMaxX || c.y < campMinY || c.y > campMaxY) continue;

      const pulse = 0.5 + 0.5 * Math.sin(this.pulseTime * 3.2 + c.tierIndex);
      if (c.active) {
        ringGfx.lineStyle(3, 0x34d399, 0.45 + pulse * 0.35);
        ringGfx.strokeCircle(c.x, c.y + 8, 56 + pulse * 6);
      } else {
        ringGfx.lineStyle(2, 0x94a3b8, 0.25);
        ringGfx.strokeCircle(c.x, c.y + 8, 50);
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

  /** Destroys a barricade hit by Dash/Skills, returning true if shattered. */
  damageBarricade(b: ExpeditionBarricade, dmg: number): boolean {
    if (b.broken) return false;
    b.hp -= dmg;
    if (b.hp <= 0) {
      b.broken = true;
      b.sprite.setVisible(false);
      b.shadow.setVisible(false);
      // Remove destroyed barricade & shadow from frustum culling so scrolling away/back never restores them
      this.cullables = this.cullables.filter((c) => c.obj !== b.sprite && c.obj !== b.shadow);
      return true;
    }
    b.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(75, () => {
      if (b.sprite.scene && !b.broken) b.sprite.clearTint();
    });
    return false;
  }

  /** Returns active solid colliders including unbroken destructible barricades on the active tier. */
  getCollidersForTier(tierIndex: ExpeditionTierIndex): WorldCollider[] {
    const extra: WorldCollider[] = [];
    for (let i = 0; i < this.barricades.length; i++) {
      const b = this.barricades[i];
      if (!b.broken && b.tierIndex === tierIndex) {
        extra.push({ x: b.x, y: b.y, r: b.r, blocksShots: true });
      }
    }
    return extra.length > 0 ? [...this.colliders, ...extra] : this.colliders;
  }

  destroy(): void {
    if (this.resizeHandler) {
      this.scene.scale.off('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.groundFollowHandler && this.scene.cameras?.main) {
      this.scene.cameras.main.off(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this.groundFollowHandler);
      this.groundFollowHandler = null;
    }
    this.objects.forEach((o) => o.destroy());
    this.objects = [];
    this.cullables = [];
    this.swayingTrees = [];
    this.barricades = [];
    this.camps = [];
    this.campRingGfx = null;
    this.groundStone = null;
    this.ambientRect = null;
    this.lastCullScrollY = Number.NaN;
    this.lastAmbientZoom = Number.NaN;
    this.colliders = [];
  }
}
