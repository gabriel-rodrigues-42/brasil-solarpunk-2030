import Phaser from 'phaser';
import type { ExpeditionDef, ResourceNodeDef } from '../../../data/expeditions';
import type { Lang } from '../../../i18n/translations';
import { TEXTURE_KEYS } from '../../assetManifest';
import { EXP_TEX } from '../expeditionAssets';

interface ActiveNode {
  def: ResourceNodeDef;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  ringGfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  progress: number;
  gathered: boolean;
  bobSeed: number;
}

export interface GatherCompleteEvent {
  node: ResourceNodeDef;
  x: number;
  y: number;
}

const GATHER_RADIUS = 78;
const BASE_GATHER_SEC = 1.65;

/**
 * Auto-gathering resource nodes with a crisp circular progress ring & percentage readout
 * (matching the reference video's "Gathering XX% Homecoming Blossoms" feel).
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
        const shadow = this.scene.add
          .image(n.x, n.y + 20, TEXTURE_KEYS.shadowOval)
          .setScale(1.15, 0.9)
          .setDepth(4);
        const sprite = this.scene.add
          .image(n.x, n.y, EXP_TEX.node)
          .setScale(0.54)
          .setOrigin(0.5, 0.7)
          .setDepth(10 + n.y / 400);
        const ringGfx = this.scene.add.graphics().setDepth(76);
        const label = this.scene.add
          .text(n.x, n.y - 62, n.name[lang], {
            fontFamily: 'Fredoka, system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: '800',
            color: '#fef08a',
            stroke: '#051410',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(77)
          .setAlpha(0.92);

        this.nodes.push({
          def: n,
          sprite,
          shadow,
          ringGfx,
          label,
          progress: 0,
          gathered: false,
          bobSeed: idx++ * 1.4,
        });
      }
    }
  }

  get counts(): { gathered: number; total: number } {
    const gathered = this.nodes.filter((n) => n.gathered).length;
    return { gathered, total: this.nodes.length };
  }

  /** Solid crystal bases so Gabriel steps cleanly alongside nodes while channeling. */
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

      const bob = Math.sin(this.time * 2.8 + n.bobSeed) * 3;
      n.sprite.y = n.def.y + bob;

      const dist = Math.hypot(px - n.def.x, py - n.def.y);
      const inRange = dist <= GATHER_RADIUS;

      // Subtle inviting emerald ground halo
      const glowPulse = 0.5 + 0.5 * Math.sin(this.time * 3.5 + n.bobSeed);
      n.ringGfx.lineStyle(2.5, 0x34d399, 0.35 + glowPulse * 0.3);
      n.ringGfx.strokeCircle(n.def.x, n.def.y + 8, 40 + glowPulse * 4);

      if (inRange) {
        n.progress = Math.min(1, n.progress + (dtSec * speedMult) / BASE_GATHER_SEC);
        const pct = Math.round(n.progress * 100);
        n.label.setText(
          `${lang === 'pt' ? 'Coletando' : 'Gathering'} ${pct}% • ${n.def.name[lang]}`,
        );
        n.label.setColor('#4ade80');

        // Crisp circular progress ring above the node (reference-video style!)
        const rx = n.def.x;
        const ry = n.def.y - 10;
        n.ringGfx.fillStyle(0x051410, 0.6);
        n.ringGfx.fillCircle(rx, ry, 24);
        n.ringGfx.lineStyle(5, 0x1e293b, 0.9);
        n.ringGfx.strokeCircle(rx, ry, 22);
        n.ringGfx.lineStyle(5, 0x4ade80, 1);
        n.ringGfx.beginPath();
        n.ringGfx.arc(rx, ry, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * n.progress, false);
        n.ringGfx.strokePath();

        if (n.progress >= 1) {
          n.gathered = true;
          n.sprite.setAlpha(0.28).setTint(0x64748b);
          n.label.setVisible(false);
          n.ringGfx.clear();
          onGather({ node: n.def, x: n.def.x, y: n.def.y });
        }
      } else {
        if (n.progress > 0) {
          n.progress = Math.max(0, n.progress - dtSec * 0.6);
        }
        n.label.setText(n.def.name[lang]);
        n.label.setColor('#fef08a');
      }
    }
  }

  destroy(): void {
    for (const n of this.nodes) {
      n.sprite.destroy();
      n.shadow.destroy();
      n.ringGfx.destroy();
      n.label.destroy();
    }
    this.nodes = [];
  }
}
