import Phaser from 'phaser';
import { GEAR_BY_ID, RARITY_META, type GearRarity } from '../../../data/gear';
import type { Lang } from '../../../i18n/translations';

export interface LootPillarEntity {
  id: number;
  x: number;
  y: number;
  gearId: string | null;
  rarity: GearRarity;
  shards: number;
  gratitude: number;
  label: Phaser.GameObjects.Text;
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
 * with floating item name pills and magnetic pickup when Gabriel steps nearby.
 */
export class LootSystem {
  private pillars: LootPillarEntity[] = [];
  private gfx: Phaser.GameObjects.Graphics;
  private nextId = 1;
  private time = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.gfx = scene.add.graphics().setDepth(66);
  }

  spawnGearPillar(x: number, y: number, gearId: string, lang: Lang): void {
    const def = GEAR_BY_ID[gearId];
    if (!def) return;
    const meta = RARITY_META[def.rarity];
    const label = this.scene.add
      .text(x, y - 56, `${def.icon} ${def.name[lang]}`, {
        fontFamily: 'Fredoka, system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: '800',
        color: meta.color,
        backgroundColor: 'rgba(5,20,16,0.88)',
        padding: { x: 8, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(84);

    this.pillars.push({
      id: this.nextId++,
      x,
      y,
      gearId,
      rarity: def.rarity,
      shards: 4,
      gratitude: 8,
      label,
      spawnAgeSec: 0,
      collected: false,
    });
  }

  spawnShardPillar(x: number, y: number, shards: number, gratitude: number, lang: Lang): void {
    const rarity: GearRarity = shards >= 10 ? 'rare' : 'common';
    const meta = RARITY_META[rarity];
    const label = this.scene.add
      .text(x, y - 44, `💎 +${shards} ${lang === 'pt' ? 'Fragmentos' : 'Shards'}`, {
        fontFamily: 'Fredoka, system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: '700',
        color: meta.color,
        backgroundColor: 'rgba(5,20,16,0.82)',
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(84);

    this.pillars.push({
      id: this.nextId++,
      x,
      y,
      gearId: null,
      rarity,
      shards,
      gratitude,
      label,
      spawnAgeSec: 0,
      collected: false,
    });
  }

  update(dtSec: number, px: number, py: number, onCollect: (ev: LootCollectedEvent) => void): void {
    this.time += dtSec;
    this.gfx.clear();

    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const p = this.pillars[i];
      p.spawnAgeSec += dtSec;

      const dist = Math.hypot(px - p.x, py - p.y);
      // Gentle magnetic pull once pillar settles (>0.35s) and player approaches
      if (p.spawnAgeSec > 0.35 && dist < 125) {
        const pull = (1 - dist / 125) * 280 * dtSec;
        const nx = (px - p.x) / Math.max(1, dist);
        const ny = (py - p.y) / Math.max(1, dist);
        p.x += nx * pull;
        p.y += ny * pull;
      }

      if (p.spawnAgeSec > 0.35 && dist < 40) {
        p.collected = true;
        p.label.destroy();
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

      // Ground rarity ring
      this.gfx.fillStyle(meta.hex, 0.28 + pulse * 0.18);
      this.gfx.fillEllipse(p.x, p.y + 6, 44 + pulse * 8, 20 + pulse * 4);
      this.gfx.lineStyle(2.5, meta.hex, 0.9);
      this.gfx.strokeEllipse(p.x, p.y + 6, 42, 18);

      // Vertical translucent rarity pillar beam (multi-layer additive look)
      this.gfx.fillStyle(meta.hex, 0.18 + pulse * 0.1);
      this.gfx.fillRect(p.x - beamW / 2, p.y - beamHeight, beamW, beamHeight + 6);
      this.gfx.fillStyle(meta.hex, 0.38);
      this.gfx.fillRect(p.x - beamW * 0.25, p.y - beamHeight * 0.85, beamW * 0.5, beamHeight * 0.85 + 4);
      this.gfx.fillStyle(0xffffff, 0.72);
      this.gfx.fillRect(p.x - 2, p.y - beamHeight * 0.65, 4, beamHeight * 0.65 + 4);

      // Core orb floating at base
      this.gfx.fillStyle(meta.hex, 1);
      this.gfx.fillCircle(p.x, p.y - 4 + Math.sin(this.time * 4 + p.id) * 3, p.gearId ? 9 : 6);
      this.gfx.fillStyle(0xffffff, 0.95);
      this.gfx.fillCircle(p.x, p.y - 6 + Math.sin(this.time * 4 + p.id) * 3, p.gearId ? 4 : 2.5);

      p.label.setPosition(p.x, p.y - (p.gearId ? 54 : 42) + Math.sin(this.time * 3 + p.id) * 3);
    }
  }

  clear(): void {
    for (const p of this.pillars) p.label.destroy();
    this.pillars = [];
    this.gfx.clear();
  }

  destroy(): void {
    this.clear();
    this.gfx.destroy();
  }
}
