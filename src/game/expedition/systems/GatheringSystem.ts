import Phaser from 'phaser';
import type { ExpeditionDef, ResourceNodeDef } from '../../../data/expeditions';
import type { Lang } from '../../../i18n/translations';
import { TEXTURE_KEYS } from '../../assetManifest';
import { EXP_TEX } from '../expeditionAssets';
import type { ExpeditionTierIndex } from '../types';

interface ActiveNode {
  tierIndex: ExpeditionTierIndex;
  def: ResourceNodeDef;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  ringGfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  pctText: Phaser.GameObjects.Text;
  progress: number;
  gathered: boolean;
  bobSeed: number;
}

export interface GatherCompleteEvent {
  node: ResourceNodeDef;
  x: number;
  y: number;
}

const GATHER_RADIUS = 86;
const BASE_GATHER_SEC = 1.55;

/**
 * Auto-gathering resource nodes & hidden Solar Chests with a cleanly lifted radial
 * progress ring above the node top (zero overlap with crystal/chest or Gabriel).
 */
export class GatheringSystem {
  private nodes: ActiveNode[] = [];
  private time = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  build(exp: ExpeditionDef, lang: Lang): void {
    this.destroy();
    let idx = 0;
    for (const tier of exp.tiers) {
      for (const n of tier.nodes) {
        const isChest = Boolean(n.isChest);
        const shadow = this.scene.add
          .image(n.x, n.y + 20, TEXTURE_KEYS.shadowOval)
          .setScale(isChest ? 1.3 : 1.15, isChest ? 1.0 : 0.9)
          .setDepth(4);
        const spriteKey = isChest && this.scene.textures.exists(EXP_TEX.iconGearBag) ? EXP_TEX.iconGearBag : EXP_TEX.node;
        const sprite = this.scene.add
          .image(n.x, n.y, spriteKey)
          .setScale(isChest ? 0.34 : 0.54)
          .setOrigin(0.5, 0.72)
          .setDepth(10 + n.y / 400);
        if (isChest) sprite.setTint(0xfef08a);

        const ringGfx = this.scene.add.graphics().setDepth(77);
        const label = this.scene.add
          .text(n.x, n.y - 68, n.name[lang], {
            fontFamily: 'Fredoka, system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: '800',
            color: isChest ? '#facc15' : '#fef08a',
            stroke: '#051410',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(79)
          .setAlpha(0.96);

        const pctText = this.scene.add
          .text(n.x, n.y - 84, '0%', {
            fontFamily: 'Fredoka, system-ui, sans-serif',
            fontSize: '13px',
            fontStyle: '900',
            color: '#ecfdf5',
            stroke: '#051410',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(79)
          .setVisible(false);

        this.nodes.push({
          tierIndex: tier.index,
          def: n,
          sprite,
          shadow,
          ringGfx,
          label,
          pctText,
          progress: 0,
          gathered: false,
          bobSeed: idx++ * 1.4,
        });
      }
    }
  }

  get counts(): { gathered: number; total: number } {
    const standard = this.nodes.filter((n) => !n.def.isChest);
    const gathered = standard.filter((n) => n.gathered).length;
    return { gathered, total: standard.length };
  }

  get chestCounts(): { opened: number; total: number } {
    const chests = this.nodes.filter((n) => n.def.isChest);
    const opened = chests.filter((n) => n.gathered).length;
    return { opened, total: chests.length };
  }

  getRemainingForRadar(tierIndex: ExpeditionTierIndex): { x: number; y: number; isChest: boolean }[] {
    return this.nodes
      .filter((n) => !n.gathered && n.tierIndex === tierIndex)
      .map((n) => ({ x: n.def.x, y: n.def.y, isChest: Boolean(n.def.isChest) }));
  }

  /** Solid crystal/chest bases so Gabriel steps cleanly alongside while channeling. */
  get colliders(): { x: number; y: number; r: number }[] {
    return this.nodes
      .filter((n) => !n.gathered)
      .map((n) => ({ x: n.def.x, y: n.def.y + 8, r: 26 }));
  }

  update(
    dtSec: number,
    px: number,
    py: number,
    gatherPctBonus: number,
    lang: Lang,
    onGather: (ev: GatherCompleteEvent) => void,
  ): void {
    this.time += dtSec;
    const speedMult = 1 + Math.max(0, gatherPctBonus) / 100;

    for (const n of this.nodes) {
      n.ringGfx.clear();
      if (n.gathered) continue;

      const isChest = Boolean(n.def.isChest);
      const bob = Math.sin(this.time * 2.8 + n.bobSeed) * (isChest ? 4 : 3);
      n.sprite.y = n.def.y + bob;

      const dist = Math.hypot(px - n.def.x, py - n.def.y);
      const inRange = dist <= GATHER_RADIUS;

      const glowPulse = 0.5 + 0.5 * Math.sin(this.time * 3.5 + n.bobSeed);
      if (isChest) {
        n.ringGfx.fillStyle(0xfacc15, 0.14 + glowPulse * 0.14);
        n.ringGfx.fillCircle(n.def.x, n.def.y + 8, 44 + glowPulse * 5);
        n.ringGfx.lineStyle(3, 0xfacc15, 0.65 + glowPulse * 0.35);
        n.ringGfx.strokeCircle(n.def.x, n.def.y + 8, 46 + glowPulse * 5);
      } else {
        n.ringGfx.lineStyle(2.5, 0x34d399, 0.35 + glowPulse * 0.3);
        n.ringGfx.strokeCircle(n.def.x, n.def.y + 8, 42 + glowPulse * 4);
      }

      if (inRange) {
        n.progress = Math.min(1, n.progress + (dtSec * speedMult) / BASE_GATHER_SEC);
        const pct = Math.round(n.progress * 100);

        const rx = n.def.x;
        const ry = n.def.y - 84;
        n.ringGfx.fillStyle(0x051410, 0.88);
        n.ringGfx.fillCircle(rx, ry, 25);
        n.ringGfx.lineStyle(4.5, 0x16382b, 1);
        n.ringGfx.strokeCircle(rx, ry, 22);
        n.ringGfx.lineStyle(5, isChest ? 0xfacc15 : 0x4ade80, 1);
        n.ringGfx.beginPath();
        n.ringGfx.arc(rx, ry, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * n.progress, false);
        n.ringGfx.strokePath();

        n.pctText.setPosition(rx, ry).setText(`${pct}%`).setVisible(true);
        n.label
          .setPosition(rx, ry - 34)
          .setText(n.def.name[lang])
          .setColor(isChest ? '#fde047' : '#4ade80');

        if (n.progress >= 1) {
          n.gathered = true;
          n.sprite.setAlpha(0.25).setTint(0x64748b);
          n.label.setVisible(false);
          n.pctText.setVisible(false);
          n.ringGfx.clear();
          onGather({ node: n.def, x: n.def.x, y: n.def.y });
        }
      } else {
        if (n.progress > 0) {
          n.progress = Math.max(0, n.progress - dtSec * 0.6);
        }
        n.pctText.setVisible(false);
        n.label
          .setPosition(n.def.x, n.def.y - 68)
          .setText(n.def.name[lang])
          .setColor(isChest ? '#facc15' : '#fef08a');
      }
    }
  }

  destroy(): void {
    for (const n of this.nodes) {
      n.sprite.destroy();
      n.shadow.destroy();
      n.ringGfx.destroy();
      n.label.destroy();
      n.pctText.destroy();
    }
    this.nodes = [];
  }
}
