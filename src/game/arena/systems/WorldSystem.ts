import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../../assetManifest';
import type { DistrictId } from '../../types';
import { getDistrictIdForPos } from '../../../data/districts';
import { createSeededRng } from '../../../data/dailyCities';
import { randFloat } from '../../../services/seed';
import { soundEngine } from '../../../services/audio';
import { haptics } from '../../../services/haptics';
import {
  WORLD_SIZE,
  BLOCK_SIZE,
  HALF_WORLD,
  EXIT_GATE_X,
  EXIT_GATE_HALF_W,
  EXIT_SANCTUARY_TOP_Y,
  EXIT_PORTAL_Y,
  CityBuilding,
  DestructibleProp,
  GREY_BUILDING_KEYS,
  SOLAR_BUILDING_KEYS,
} from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

/** City layout, buildings, plaza, light and atmosphere, destructible props. */
export class WorldSystem {
  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  drawCentralPlaza(solarRatio: number) {
    this.s.plazaGfx.clear();
    if (solarRatio < 0.25) {
      this.s.plazaMedallion.setTint(0x94a3b8).setAlpha(0.78);
    } else if (solarRatio < 0.6) {
      this.s.plazaMedallion.setTint(0xd1fae5).setAlpha(0.92);
    } else {
      this.s.plazaMedallion.clearTint().setAlpha(1);
    }
    this.s.plazaGfx.lineStyle(5, solarRatio > 0.2 ? 0xfacc15 : 0x64748b, 0.72);
    this.s.plazaGfx.strokeCircle(HALF_WORLD, HALF_WORLD, 138);

    const borderColor = solarRatio > 0.4 ? 0x34d399 : 0xef4444;
    this.s.plazaGfx.lineStyle(8, borderColor, 0.72);
    if (this.s.exitSanctuaryOpen) {
      // Leave a wide open archway at the north center leading into the Exit Sanctuary!
      const gateL = EXIT_GATE_X - EXIT_GATE_HALF_W;
      const gateR = EXIT_GATE_X + EXIT_GATE_HALF_W;
      this.s.plazaGfx.lineBetween(20, 20, gateL, 20);
      this.s.plazaGfx.lineBetween(gateR, 20, WORLD_SIZE - 20, 20);
      this.s.plazaGfx.lineBetween(20, 20, 20, WORLD_SIZE - 20);
      this.s.plazaGfx.lineBetween(WORLD_SIZE - 20, 20, WORLD_SIZE - 20, WORLD_SIZE - 20);
      this.s.plazaGfx.lineBetween(20, WORLD_SIZE - 20, WORLD_SIZE - 20, WORLD_SIZE - 20);
    } else {
      this.s.plazaGfx.strokeRect(20, 20, WORLD_SIZE - 40, WORLD_SIZE - 40);
    }
  }

  /** Opens the northern Solar Exit Sanctuary when the Final Boss falls, spawning a Boss Vault Chest + Exit Portal. */
  openExitSanctuary() {
    this.s.exitSanctuaryOpen = true;
    this.s.exitPortalTriggered = false;
    this.s.cameras.main.setBounds(0, EXIT_SANCTUARY_TOP_Y - 120, WORLD_SIZE, WORLD_SIZE - (EXIT_SANCTUARY_TOP_Y - 120));
    this.drawCentralPlaza(1);
    // Shatter the north gate seal with golden celebration bursts
    this.s.fx.spawnRing(EXIT_GATE_X, 20, 220, 0xfacc15, 520);
    this.s.fx.spawnDebrisBurst(EXIT_GATE_X, 20, 0xfde047, 18, 220);
    // Spawn Boss Vault Mandate Chest + Gratitude star arc inside the newly opened Sanctuary alcove!
    this.s.pickupSys.spawnPickup(EXIT_GATE_X, -90, 'chest', 3);
    for (let k = -2; k <= 2; k++) {
      this.s.pickupSys.spawnPickup(EXIT_GATE_X + k * 56, -45 - Math.abs(k) * 14, 'gratitude', 6);
    }
    this.updateExitGate(this.s.timeSurvivedSec);
  }

  /** Renders the Sealed North Gate (before boss defeat) or the open Solar Sanctuary & Exit Portal (after boss defeat). */
  updateExitGate(timeSec: number) {
    const g = this.s.exitGateGfx;
    if (!g?.scene) return;
    g.clear();

    const gateL = EXIT_GATE_X - EXIT_GATE_HALF_W;
    const gateR = EXIT_GATE_X + EXIT_GATE_HALF_W;
    const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4.2);

    if (!this.s.exitSanctuaryOpen) {
      if (this.s.exitPortalLabel?.scene) this.s.exitPortalLabel.setVisible(false);
      // Only draw sealed gate details when camera is near the north edge
      const view = this.s.cameras?.main?.worldView;
      const nearNorth = !view || view.y < 360;
      if (this.s.exitGateLabel?.scene) {
        this.s.exitGateLabel
          .setVisible(nearNorth && !this.s.isDaily && !this.s.freeMandate)
          .setPosition(EXIT_GATE_X, 46)
          .setText(
            this.s.lang === 'pt'
              ? 'PORTAL NORTE SELADO • DERROTE O CHEFE FINAL'
              : 'NORTH GATE SEALED • DEFEAT THE FINAL BOSS',
          );
      }
      if (!nearNorth || this.s.isDaily || this.s.freeMandate) return;

      // Crimson energy barrier spanning the sealed north archway
      g.fillStyle(0x7f1d1d, 0.48);
      g.fillRoundedRect(gateL, 4, EXIT_GATE_HALF_W * 2, 26, 8);
      g.lineStyle(4, 0xf43f5e, 0.72 + pulse * 0.25);
      g.lineBetween(gateL + 8, 17, gateR - 8, 17);
      g.lineStyle(2, 0xfde047, 0.65);
      g.strokeRoundedRect(gateL, 4, EXIT_GATE_HALF_W * 2, 26, 8);
      // Twin stone gateposts
      for (const px of [gateL, gateR]) {
        g.fillStyle(0x1e293b, 1);
        g.fillCircle(px, 20, 22);
        g.lineStyle(3, 0xfacc15, 0.9);
        g.strokeCircle(px, 20, 22);
      }
      return;
    }

    // Open Solar Sanctuary courtyard extending north of y = 20
    const alcW = EXIT_GATE_HALF_W * 2 + 80;
    const alcLeft = EXIT_GATE_X - alcW / 2;
    const alcTop = EXIT_SANCTUARY_TOP_Y - 16;
    const alcH = 26 - alcTop;

    // Warm sunlit limestone sanctuary terrace + emerald garden framing
    g.fillStyle(0x064e3b, 0.92);
    g.fillRoundedRect(alcLeft - 14, alcTop - 14, alcW + 28, alcH + 20, 26);
    g.fillStyle(0xecfdf5, 0.92);
    g.fillRoundedRect(alcLeft, alcTop, alcW, alcH + 14, 18);
    g.fillStyle(0xfef9c3, 0.45);
    g.fillRoundedRect(alcLeft + 18, alcTop + 16, alcW - 36, alcH - 18, 14);
    g.lineStyle(5, 0x34d399, 0.9);
    g.strokeRoundedRect(alcLeft, alcTop, alcW, alcH + 14, 18);

    // Golden sun carpet guiding from gate up to the Exit Portal
    g.fillStyle(0xfacc15, 0.22 + pulse * 0.1);
    g.fillRoundedRect(EXIT_GATE_X - 54, EXIT_PORTAL_Y, 108, 22 - EXIT_PORTAL_Y, 16);

    // Twin illuminated solar gateposts flanking the open archway
    for (const px of [gateL, gateR]) {
      g.fillStyle(0x065f46, 1);
      g.fillCircle(px, 20, 24);
      g.lineStyle(3.5, 0xfacc15, 0.95);
      g.strokeCircle(px, 20, 24);
      g.fillStyle(0xfde047, 0.85);
      g.fillCircle(px, 20, 8 + pulse * 2.5);
    }

    // Swirling Radiant Exit Portal at (EXIT_GATE_X, EXIT_PORTAL_Y)
    g.fillStyle(0x10b981, 0.25 + pulse * 0.16);
    g.fillCircle(EXIT_GATE_X, EXIT_PORTAL_Y, 72 + pulse * 10);
    g.fillStyle(0xfacc15, 0.35 + pulse * 0.2);
    g.fillCircle(EXIT_GATE_X, EXIT_PORTAL_Y, 48 + pulse * 6);
    g.fillStyle(0xfef9c3, 0.88);
    g.fillCircle(EXIT_GATE_X, EXIT_PORTAL_Y, 22 + pulse * 4);
    g.lineStyle(4, 0x34d399, 0.95);
    g.strokeCircle(EXIT_GATE_X, EXIT_PORTAL_Y, 64 + pulse * 6);
    g.lineStyle(3, 0xfde047, 0.95);
    g.strokeCircle(EXIT_GATE_X, EXIT_PORTAL_Y, 44);

    // Upward chevrons beckoning inside the gate
    for (let i = 0; i < 2; i++) {
      const cy = 6 - i * 32 - pulse * 10;
      g.lineStyle(4, 0xfacc15, 0.85 - i * 0.2);
      g.beginPath();
      g.moveTo(EXIT_GATE_X - 20, cy + 12);
      g.lineTo(EXIT_GATE_X, cy);
      g.lineTo(EXIT_GATE_X + 20, cy + 12);
      g.strokePath();
    }

    if (this.s.exitGateLabel?.scene) {
      this.s.exitGateLabel
        .setVisible(true)
        .setPosition(EXIT_GATE_X, 46)
        .setText(
          this.s.lang === 'pt'
            ? 'SANTUÁRIO NORTE ABERTO ↑ COLETE SEUS TESOUROS'
            : 'NORTH SANCTUARY OPEN ↑ COLLECT YOUR TREASURES',
        );
    }
    if (this.s.exitPortalLabel?.scene) {
      const chestsLeft = this.s.pickups.filter((p) => p.kind === 'chest').length;
      const hint =
        chestsLeft > 0
          ? this.s.lang === 'pt'
            ? `✦ SAÍDA DO MANDATO (${chestsLeft} baú${chestsLeft > 1 ? 's' : ''} no mapa) ✦`
            : `✦ MANDATE EXIT (${chestsLeft} chest${chestsLeft > 1 ? 's' : ''} left) ✦`
          : this.s.lang === 'pt'
            ? '✦ ENTRE AQUI PARA CONCLUIR O MANDATO ✦'
            : '✦ STEP HERE TO FINISH MANDATE ✦';
      this.s.exitPortalLabel
        .setVisible(true)
        .setPosition(EXIT_GATE_X, EXIT_PORTAL_Y - 82)
        .setText(hint);
    }
  }

  buildCityLayout(seed: number) {
    this.s.buildings.forEach((b) => {
      b.sprite.destroy();
      b.shadow.destroy();
    });
    this.s.buildings = [];
    this.s.trees.forEach((t) => {
      t.sprite.destroy();
      t.shadow.destroy();
    });
    this.s.trees = [];
    this.s.props.forEach((p) => {
      p.sprite.destroy();
      p.shadow.destroy();
    });
    this.s.props = [];
    this.s.lastCullX = -9999;
    this.s.lastCullY = -9999;

    const rng = createSeededRng(seed);
    let idx = 0;
    // Track 1 unique landmark centerpiece (variant 0) per district on landmark maps like Brasília so Congress domes never clone!
    const uniqueLandmarkDistricts = new Set<string>();
    const useUniqueVariant0 = this.s.mapDef.id === 'congress';

    for (let bx = 180; bx < WORLD_SIZE - 140; bx += BLOCK_SIZE) {
      for (let by = 180; by < WORLD_SIZE - 140; by += BLOCK_SIZE) {
        if (Math.hypot(bx - HALF_WORLD, by - HALF_WORLD) < 280) continue;

        let variant = Math.floor(rng() * 3) as 0 | 1 | 2;
        if (useUniqueVariant0 && variant === 0) {
          const dId = getDistrictIdForPos(bx, by, HALF_WORLD);
          const nearDistrictCore =
            Math.abs(Math.abs(bx - HALF_WORLD) - 720) <= 360 && Math.abs(Math.abs(by - HALF_WORLD) - 720) <= 360;
          if (!uniqueLandmarkDistricts.has(dId) && nearDistrictCore) {
            uniqueLandmarkDistricts.add(dId);
          } else {
            variant = (1 + (idx % 2)) as 1 | 2;
          }
        }
        const x = bx + (rng() - 0.5) * 18;
        const y = by + (rng() - 0.5) * 18;
        const scale = useUniqueVariant0 && variant === 0 ? 0.82 : variant === 2 ? 0.64 : 0.68;

        const shadow = this.s.add
          .image(x + 6, y + 34, TEXTURE_KEYS.shadowOval)
          .setScale(2.3, 1.8)
          .setDepth(4);
        const [bTex, bFrame] = this.s.resolveTexture(GREY_BUILDING_KEYS[variant]);
        const sprite = this.s.add
          .image(x, y, bTex, bFrame)
          .setScale(scale)
          .setOrigin(0.5, 0.72)
          .setDepth(10 + y / 400);
        const bTint = this.s.skinTint(GREY_BUILDING_KEYS[variant]);
        if (bTint !== null) sprite.setTint(bTint);

        this.s.buildings.push({
          x,
          y,
          variant,
          sprite,
          shadow,
          transformed: false,
          thresholdPct: Math.min(94, 5 + Math.floor(rng() * 88)),
        });

        if (idx % 2 === 0 && this.s.props.length < 40) {
          const px = x - 118;
          const py = y + 34;
          if (Math.hypot(px - HALF_WORLD, py - HALF_WORLD) > 220) {
            const pShadow = this.s.add
              .image(px, py + 18, TEXTURE_KEYS.shadowOval)
              .setScale(1.05, 0.85)
              .setDepth(4);
            const [pTex, pFrame] = this.s.resolveTexture(TEXTURE_KEYS.propBarricade);
            const pSprite = this.s.add
              .image(px, py, pTex, pFrame)
              .setScale(0.54)
              .setOrigin(0.5, 0.72)
              .setDepth(10 + py / 400);
            this.s.props.push({
              id: this.s.nextId++,
              x: px,
              y: py,
              hp: 42,
              radius: 26,
              sprite: pSprite,
              shadow: pShadow,
              flashTimer: 0,
            });
          }
        }
        idx++;
      }
    }
  }

  /** Gentle staggered wind-sway on visible trees (0 extra draw calls) so liberated blocks feel alive. */
  updateLivingWorld(timeSec: number) {
    const trees = this.s.trees;
    for (let i = 0; i < trees.length; i++) {
      const sp = trees[i].sprite;
      if (!sp.visible) continue;
      sp.rotation = Math.sin(timeSec * 1.85 + i * 0.9) * 0.032;
    }
  }

  /**
   * Light = time of day by phase (dawn → noon → golden hour), deepened by the city's darkness
   * early and warmed by Solarpunk progress late.
   */
  applyLightOverlay(ratio: number) {
    // Multiply-blend light: a pale tint shades the scene without washing colours toward grey.
    const PHASE_LIGHT: Record<number, { color: number; alpha: number }> = {
      1: { color: 0xb9cde6, alpha: 0.28 }, // cool blue dawn
      2: { color: 0xfff7e6, alpha: 0.08 }, // bright, flat noon
      3: { color: 0xffd08a, alpha: 0.3 }, // amber golden hour
    };
    const phase = Math.min(3, this.s.bossesDefeated + 1);
    const base = PHASE_LIGHT[phase];
    const dark = ratio < 0.45 ? 0.1 * (1 - ratio / 0.45) : 0;
    this.s.lightOverlay.setFillStyle(base.color, Math.min(0.38, base.alpha + dark));
  }

  updateAtmosphere(pct: number) {
    const ratio = Math.min(1, Math.max(0, pct / 100));
    this.s.groundSolar.setAlpha(ratio);
    this.drawCentralPlaza(ratio);
    soundEngine.setSolarpunkPct(pct);

    this.applyLightOverlay(ratio);

    const petalAlpha = 0.06 + ratio * 0.78;
    for (const p of this.s.petals) {
      p.sprite.setAlpha(petalAlpha);
    }
  }

  transformBuildingsNear(cx: number, cy: number, radius: number) {
    for (const b of this.s.buildings) {
      if (b.transformed) continue;
      if (Math.hypot(b.x - cx, b.y - cy) <= radius || this.s.solarpunkPct >= b.thresholdPct) {
        this.transformBuilding(b);
      }
    }
  }

  transformBuilding(b: CityBuilding) {
    if (b.transformed) return;
    b.transformed = true;
    const baseScale = b.variant === 2 ? 0.64 : 0.68;
    const [sTex, sFrame] = this.s.resolveTexture(SOLAR_BUILDING_KEYS[b.variant]);
    b.sprite.setTexture(sTex, sFrame);

    this.s.tweens.add({
      targets: b.sprite,
      scaleX: { from: baseScale * 0.72, to: baseScale },
      scaleY: { from: baseScale * 1.25, to: baseScale },
      duration: 400,
      ease: 'Back.easeOut',
    });
    this.s.fx.spawnDebrisBurst(b.x, b.y - 20, 0xfacc15, 6, 130);

    const [tTex, tFrame] = this.s.resolveTexture(
      this.s.trees.length % 2 === 0 ? TEXTURE_KEYS.treeIpeYellow : TEXTURE_KEYS.treeIpePink,
    );
    if (!this.s.textures.exists(tTex)) return;
    const angle = randFloat(0.4, 2.7);
    const tx = Phaser.Math.Clamp(b.x + Math.cos(angle) * 92, 80, WORLD_SIZE - 80);
    const ty = Phaser.Math.Clamp(b.y + Math.sin(angle) * 74, 80, WORLD_SIZE - 80);
    const shadow = this.s.add
      .image(tx, ty + 20, TEXTURE_KEYS.shadowOval)
      .setScale(1.2, 0.9)
      .setDepth(4);
    const sprite = this.s.add
      .image(tx, ty, tTex, tFrame)
      .setOrigin(0.5, 0.78)
      .setScale(0.05)
      .setDepth(10 + ty / 400);
    this.s.trees.push({ sprite, shadow });
    this.s.lastCullX = -9999;

    this.s.tweens.add({
      targets: sprite,
      scale: 0.56,
      duration: 480,
      ease: 'Back.easeOut',
    });
  }

  transformDistrictBuildings(districtId: DistrictId) {
    for (const b of this.s.buildings) {
      if (b.transformed) continue;
      if (getDistrictIdForPos(b.x, b.y, HALF_WORLD) === districtId) {
        this.transformBuilding(b);
      }
    }
  }

  damageProp(prop: DestructibleProp, index: number, dmg: number) {
    prop.hp -= dmg;
    prop.flashTimer = 85;
    prop.sprite.setTintFill(0xffffff);
    prop.sprite.setScale(0.6, 0.48);
    this.s.fx.spawnDebrisBurst(prop.x, prop.y - 6, 0xef4444, 4, 110);

    if (prop.hp <= 0) {
      const px = prop.x;
      const py = prop.y;
      prop.sprite.destroy();
      prop.shadow.destroy();
      this.s.props.splice(index, 1);

      soundEngine.playShatter();
      haptics.trigger('shatter');
      this.s.fx.triggerHitStop(24);
      this.s.fx.safeShake(120, 0.005);
      this.s.fx.spawnDebrisBurst(px, py, 0x94a3b8, 8, 200);
      this.s.fx.spawnDebrisBurst(px, py, 0xef4444, 5, 175);
      this.s.fx.spawnRing(px, py, 56, 0xfacc15, 250);
      this.s.pickupSys.spawnPickup(px - 10, py, 'xp', 16);
      this.s.pickupSys.spawnPickup(px + 10, py, 'gratitude', 3);
      this.s.addScore(65);
      this.s.fx.spawnFloatingText(px, py - 20, '+3 ✦', '#fde047', 16);
    }
  }

  /** Hides off-screen static buildings, trees, props and ADD-blended lamps so WebGL skips offscreen draws & blend switches. */
  cullStaticWorld(force = false) {
    const view = this.s.cameras.main.worldView;
    const cx = view.centerX;
    const cy = view.centerY;
    if (!force && Math.abs(cx - this.s.lastCullX) < 64 && Math.abs(cy - this.s.lastCullY) < 64) return;
    this.s.lastCullX = cx;
    this.s.lastCullY = cy;
    const pad = 240;
    const minX = view.x - pad;
    const maxX = view.right + pad;
    const minY = view.y - pad;
    const maxY = view.bottom + pad;

    for (const b of this.s.buildings) {
      const vis = b.x >= minX && b.x <= maxX && b.y >= minY && b.y <= maxY;
      if (b.sprite.visible !== vis) {
        b.sprite.setVisible(vis);
        b.shadow.setVisible(vis);
      }
    }
    for (const t of this.s.trees) {
      const vis = t.sprite.x >= minX && t.sprite.x <= maxX && t.sprite.y >= minY && t.sprite.y <= maxY;
      if (t.sprite.visible !== vis) {
        t.sprite.setVisible(vis);
        t.shadow.setVisible(vis);
      }
    }
    for (const p of this.s.props) {
      const vis = p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY;
      if (p.sprite.visible !== vis) {
        p.sprite.setVisible(vis);
        p.shadow.setVisible(vis);
      }
    }
    for (const l of this.s.lampGlows) {
      const vis = l.x >= minX && l.x <= maxX && l.y >= minY && l.y <= maxY;
      if (l.visible !== vis) l.setVisible(vis);
    }
  }

  /** Prevents Gabriel from ever vanishing behind isometric building roofs! */
  updateBuildingOcclusion() {
    let occluded = false;
    const px = this.s.player.x;
    const py = this.s.player.y;
    for (const b of this.s.buildings) {
      if (!b.sprite.visible) continue;
      const behind = Math.abs(px - b.x) < 76 && py < b.y + 10 && py > b.y - 115;
      if (behind) {
        b.sprite.alpha = Phaser.Math.Linear(b.sprite.alpha, 0.42, 0.18);
        occluded = true;
      } else if (b.sprite.alpha < 1) {
        const next = Phaser.Math.Linear(b.sprite.alpha, 1, 0.18);
        b.sprite.alpha = next > 0.992 ? 1 : next;
      }
    }

    if (!occluded) {
      if (this.s.playerSilhouette.alpha !== 0) this.s.playerSilhouette.setAlpha(0);
      return;
    }
    this.s.playerSilhouette
      .setFrame(this.s.player.frame.name)
      .setPosition(this.s.player.x, this.s.player.y)
      .setScale(this.s.player.scaleX, this.s.player.scaleY)
      .setFlipX(this.s.player.flipX)
      .setRotation(this.s.player.rotation)
      .setAlpha(0.42);
  }
}
