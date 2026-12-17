import Phaser from 'phaser';
import { GEAR_BY_ID, RARITY_META, type GearRarity } from '../../../data/gear';
import type { Lang } from '../../../i18n/translations';
import { EXP_TEX } from '../expeditionAssets';

export interface LootPillarEntity {
  id: number;
  x: number;
  y: number;
  gearId: string | null;
  rarity: GearRarity;
  shards: number;
  gratitude: number;
  pill: Phaser.GameObjects.Container;
  /** Persistent vertical offset computed by de-overlapper so animated bobbing never re-stacks labels. */
  labelOffsetY: number;
  spawnAgeSec: number;
  collected: boolean;
}

export interface LootCollectedEvent {
  gearId: string | null;
  rarity: GearRarity;
  shards: number;
  gratitude: number;
  x: number;
  y: number;
}

/**
 * Renders glowing vertical rarity loot pillars (Common emerald, Rare sky, Epic violet, Solar gold)
 * with custom Solarpunk WebP icon pills (zero generic emojis!) and magnetic pickup.
 */
export class LootSystem {
  private pillars: LootPillarEntity[] = [];
  private gfx: Phaser.GameObjects.Graphics;
  private nextId = 1;
  private time = 0;
  private vacuumActive = false;
  private vacuumElapsedSec = 0;
  private gfxDirty = false;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setDepth(66);
  }

  private createPill(
    x: number,
    y: number,
    text: string,
    color: string,
    hex: number,
    iconKey: string,
  ): Phaser.GameObjects.Container {
    const label = this.scene.add
      .text(0, 0, text, {
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: '800',
        color,
      })
      .setOrigin(0, 0.5);
    const totalW = label.width + 34;
    const h = 24;
    const bg = this.scene.add.graphics();
    bg.fillStyle(0x051410, 0.9);
    bg.fillRoundedRect(-totalW / 2, -h / 2, totalW, h, 8);
    bg.lineStyle(2, hex, 0.92);
    bg.strokeRoundedRect(-totalW / 2, -h / 2, totalW, h, 8);

    const icon = this.scene.add
      .image(-totalW / 2 + 13, 0, this.scene.textures.exists(iconKey) ? iconKey : EXP_TEX.iconShard)
      .setDisplaySize(16, 16);
    label.setPosition(-totalW / 2 + 25, 0);

    return this.scene.add.container(x, y, [bg, icon, label]).setDepth(84);
  }

  private resolveDeoverlappedPillY(x: number, baseY: number): number {
    let py = baseY;
    for (let pass = 0; pass < 4; pass++) {
      let shifted = false;
      for (const existing of this.pillars) {
        if (Math.abs(existing.pill.x - x) < 96 && Math.abs(existing.pill.y - py) < 26) {
          py -= 28;
          shifted = true;
        }
      }
      if (!shifted) break;
    }
    return py;
  }

  spawnGearPillar(x: number, y: number, gearId: string, lang: Lang): void {
    const def = GEAR_BY_ID[gearId];
    if (!def) return;
    const meta = RARITY_META[def.rarity];
    const pillY = this.resolveDeoverlappedPillY(x, y - 56);
    const pill = this.createPill(x, pillY, def.name[lang], meta.color, meta.hex, EXP_TEX.iconGearBag);

    this.pillars.push({
      id: this.nextId++,
      x,
      y,
      gearId,
      rarity: def.rarity,
      shards: 4,
      gratitude: 8,
      pill,
      labelOffsetY: pillY - y,
      spawnAgeSec: 0,
      collected: false,
    });
  }

  spawnShardPillar(x: number, y: number, shards: number, gratitude: number, lang: Lang): void {
    const rarity: GearRarity = shards >= 10 ? 'rare' : 'common';
    const meta = RARITY_META[rarity];
    const text = `+${shards} ${lang === 'pt' ? 'Frag.' : 'Shards'}`;
    const pillY = this.resolveDeoverlappedPillY(x, y - 44);
    const pill = this.createPill(x, pillY, text, meta.color, meta.hex, EXP_TEX.iconShard);

    this.pillars.push({
      id: this.nextId++,
      x,
      y,
      gearId: null,
      rarity,
      shards,
      gratitude,
      pill,
      labelOffsetY: pillY - y,
      spawnAgeSec: 0,
      collected: false,
    });
  }

  startVacuumAll(): void {
    if (!this.vacuumActive) {
      this.vacuumActive = true;
      this.vacuumElapsedSec = 0;
    }
  }

  get pendingCount(): number {
    return this.pillars.length;
  }

  update(dtSec: number, px: number, py: number, onCollect: (ev: LootCollectedEvent) => void): void {
    this.time += dtSec;
    if (this.vacuumActive) {
      this.vacuumElapsedSec += dtSec;
    }

    if (this.pillars.length === 0) {
      if (this.gfxDirty) {
        this.gfx.clear();
        this.gfxDirty = false;
      }
      return;
    }

    this.gfx.clear();
    let drewAny = false;

    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const p = this.pillars[i];
      p.spawnAgeSec += dtSec;

      const dist = Math.hypot(px - p.x, py - p.y);
      let shouldCollect = false;

      if (this.vacuumActive) {
        if (p.spawnAgeSec > 0.25) {
          const activeAge = Math.min(this.vacuumElapsedSec, p.spawnAgeSec - 0.25);
          const ramp = Math.min(1, Math.max(0, activeAge / 0.75));
          const speed = 520 + (980 - 520) * ramp;
          const step = Math.min(dist, speed * dtSec);
          if (dist > 0.001) {
            p.x += ((px - p.x) / dist) * step;
            p.y += ((py - p.y) / dist) * step;
          }
          const nextDist = Math.max(0, dist - step);
          shouldCollect = nextDist < 46;
        }
      } else {
        if (p.spawnAgeSec > 0.35 && dist < 130) {
          const pull = (1 - dist / 130) * 290 * dtSec;
          const nx = (px - p.x) / Math.max(1, dist);
          const ny = (py - p.y) / Math.max(1, dist);
          p.x += nx * pull;
          p.y += ny * pull;
        }
        shouldCollect = p.spawnAgeSec > 0.35 && dist < 42;
      }

      if (shouldCollect) {
        p.collected = true;
        p.pill.destroy(true);
        this.pillars.splice(i, 1);
        onCollect({
          gearId: p.gearId,
          rarity: p.rarity,
          shards: p.shards,
          gratitude: p.gratitude,
          x: p.x,
          y: p.y,
        });
        continue;
      }

      const meta = RARITY_META[p.rarity];
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 5 + p.id);
      const beamHeight = p.gearId ? 135 : 85;
      const beamW = p.gearId ? 24 : 14;

      this.gfx.fillStyle(meta.hex, 0.28 + pulse * 0.18);
      this.gfx.fillEllipse(p.x, p.y + 6, 44 + pulse * 8, 20 + pulse * 4);
      this.gfx.lineStyle(2.5, meta.hex, 0.9);
      this.gfx.strokeEllipse(p.x, p.y + 6, 42, 18);

      this.gfx.fillStyle(meta.hex, 0.18 + pulse * 0.1);
      this.gfx.fillRect(p.x - beamW / 2, p.y - beamHeight, beamW, beamHeight + 6);
      this.gfx.fillStyle(meta.hex, 0.38);
      this.gfx.fillRect(p.x - beamW * 0.25, p.y - beamHeight * 0.85, beamW * 0.5, beamHeight * 0.85 + 4);
      this.gfx.fillStyle(0xffffff, 0.72);
      this.gfx.fillRect(p.x - 2, p.y - beamHeight * 0.65, 4, beamHeight * 0.65 + 4);

      this.gfx.fillStyle(meta.hex, 1);
      this.gfx.fillCircle(p.x, p.y - 4 + Math.sin(this.time * 4 + p.id) * 3, p.gearId ? 9 : 6);
      this.gfx.fillStyle(0xffffff, 0.95);
      this.gfx.fillCircle(p.x, p.y - 6 + Math.sin(this.time * 4 + p.id) * 3, p.gearId ? 4 : 2.5);

      p.pill.setPosition(p.x, p.y + p.labelOffsetY + Math.sin(this.time * 3 + p.id) * 3);
      drewAny = true;
    }
    this.gfxDirty = drewAny;
  }

  clear(): void {
    for (const p of this.pillars) p.pill.destroy(true);
    this.pillars = [];
    this.vacuumActive = false;
    this.vacuumElapsedSec = 0;
    if (this.gfxDirty) {
      this.gfx.clear();
      this.gfxDirty = false;
    }
  }

  destroy(): void {
    this.clear();
    this.gfx.destroy();
  }
}
