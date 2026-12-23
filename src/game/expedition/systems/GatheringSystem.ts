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
  label: Phaser.GameObjects.Text;
  pctText: Phaser.GameObjects.Text;
  progress: number;
  gathered: boolean;
  bobSeed: number;
  lastLabelText: string;
  lastLabelColor: string;
  lastLabelY: number;
  lastPct: number;
  lastPctVisible: boolean;
}

export interface GatherCompleteEvent {
  node: ResourceNodeDef;
  x: number;
  y: number;
}

const GATHER_RADIUS = 86;
const GATHER_RADIUS_SQ = GATHER_RADIUS * GATHER_RADIUS;
const BASE_GATHER_SEC = 1.55;

/**
 * Auto-gathering resource nodes & hidden Solar Chests with a cleanly lifted radial
 * progress ring above the node top (zero overlap with crystal/chest or Gabriel).
 */
export class GatheringSystem {
  private nodes: ActiveNode[] = [];
  private cachedColliders: { x: number; y: number; r: number }[] = [];
  private ringGfx: Phaser.GameObjects.Graphics | null = null;
  private time = 0;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  private rebuildColliders(): void {
    const next: { x: number; y: number; r: number }[] = [];
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (!n.gathered) {
        next.push({ x: n.def.x, y: n.def.y + 8, r: 26 });
      }
    }
    this.cachedColliders = next;
  }

  private nodeSeq = 0;

  private addNodeVisual(tierIndex: ExpeditionTierIndex, n: ResourceNodeDef, lang: Lang): void {
    const isChest = Boolean(n.isChest);
    const shadow = this.scene.add
      .image(n.x, n.y + 20, TEXTURE_KEYS.shadowOval)
      .setScale(isChest ? 1.3 : 1.15, isChest ? 1.0 : 0.9)
      .setDepth(4);
    const spriteKey =
      isChest && this.scene.textures.exists(TEXTURE_KEYS.chestMandato)
        ? TEXTURE_KEYS.chestMandato
        : isChest && this.scene.textures.exists(EXP_TEX.iconGearBag)
          ? EXP_TEX.iconGearBag
          : EXP_TEX.node;
    const spriteScale = isChest ? (spriteKey === TEXTURE_KEYS.chestMandato ? 0.48 : 0.42) : 0.54;
    const sprite = this.scene.add
      .image(n.x, n.y, spriteKey)
      .setScale(spriteScale)
      .setOrigin(0.5, 0.72)
      .setDepth(10 + n.y / 400);
    if (isChest && spriteKey !== TEXTURE_KEYS.chestMandato) sprite.setTint(0xfef08a);

    const initialText = n.name[lang];
    const initialColor = isChest ? '#facc15' : '#fef08a';
    const initialLabelY = n.y - 68;
    const label = this.scene.add
      .text(n.x, initialLabelY, initialText, {
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: '800',
        color: initialColor,
        stroke: '#051410',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(79)
      .setAlpha(0.96);

    const pctText = this.scene.add
      .text(n.x, n.y - 84, '0%', {
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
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
      tierIndex,
      def: n,
      sprite,
      shadow,
      label,
      pctText,
      progress: 0,
      gathered: false,
      bobSeed: this.nodeSeq++ * 1.4,
      lastLabelText: initialText,
      lastLabelColor: initialColor,
      lastLabelY: initialLabelY,
      lastPct: 0,
      lastPctVisible: false,
    });
  }

  /** Dynamically spawns a Boss Vault Chest or Shrine Reliquary Chest mid-run! */
  spawnDynamicNode(tierIndex: ExpeditionTierIndex, n: ResourceNodeDef, lang: Lang): void {
    if (this.nodes.some((existing) => existing.def.id === n.id)) return;
    this.addNodeVisual(tierIndex, n, lang);
    this.rebuildColliders();
  }

  build(exp: ExpeditionDef, lang: Lang): void {
    this.destroy();
    this.nodeSeq = 0;
    this.ringGfx = this.scene.add.graphics().setDepth(77);
    for (const tier of exp.tiers) {
      for (const n of tier.nodes) {
        this.addNodeVisual(tier.index, n, lang);
      }
    }
    this.rebuildColliders();
  }

  get counts(): { gathered: number; total: number } {
    let gathered = 0;
    let total = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (!n.def.isChest) {
        total++;
        if (n.gathered) gathered++;
      }
    }
    return { gathered, total };
  }

  get chestCounts(): { opened: number; total: number } {
    let opened = 0;
    let total = 0;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.def.isChest) {
        total++;
        if (n.gathered) opened++;
      }
    }
    return { opened, total };
  }

  getRemainingForRadar(tierIndex: ExpeditionTierIndex): { x: number; y: number; isChest: boolean }[] {
    const out: { x: number; y: number; isChest: boolean }[] = [];
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (!n.gathered && n.tierIndex === tierIndex) {
        out.push({ x: n.def.x, y: n.def.y, isChest: Boolean(n.def.isChest) });
      }
    }
    return out;
  }

  /** Returns ALL uncollected chests/nodes across every tier so players can backtrack after boss defeat! */
  getAllRemainingForRadar(): { x: number; y: number; isChest: boolean; tierIndex: ExpeditionTierIndex }[] {
    const out: { x: number; y: number; isChest: boolean; tierIndex: ExpeditionTierIndex }[] = [];
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (!n.gathered) {
        out.push({ x: n.def.x, y: n.def.y, isChest: Boolean(n.def.isChest), tierIndex: n.tierIndex });
      }
    }
    return out;
  }

  /** Solid crystal/chest bases so Gabriel steps cleanly alongside while channeling. */
  get colliders(): { x: number; y: number; r: number }[] {
    return this.cachedColliders;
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
    const ringGfx = this.ringGfx;
    if (ringGfx) ringGfx.clear();

    const view = this.scene.cameras?.main?.worldView;
    const minX = view ? view.x - 140 : -Infinity;
    const maxX = view ? view.right + 140 : Infinity;
    const minY = view ? view.y - 140 : -Infinity;
    const maxY = view ? view.bottom + 140 : Infinity;

    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      if (n.gathered) continue;

      const nx = n.def.x;
      const ny = n.def.y;
      const isChest = Boolean(n.def.isChest);
      const dx = px - nx;
      const dy = py - ny;
      const inRange = dx * dx + dy * dy <= GATHER_RADIUS_SQ;
      const inView = nx >= minX && nx <= maxX && ny >= minY && ny <= maxY;

      if (inView) {
        const bob = Math.sin(this.time * 2.8 + n.bobSeed) * (isChest ? 4 : 3);
        n.sprite.y = ny + bob;
      }

      if (inRange) {
        n.progress = Math.min(1, n.progress + (dtSec * speedMult) / BASE_GATHER_SEC);
        if (n.progress >= 1) {
          n.gathered = true;
          n.sprite.setAlpha(0.25).setTint(0x64748b);
          n.label.setVisible(false);
          if (n.lastPctVisible) {
            n.pctText.setVisible(false);
            n.lastPctVisible = false;
          }
          this.rebuildColliders();
          onGather({ node: n.def, x: nx, y: ny });
          continue;
        }

        const pct = Math.round(n.progress * 100);
        const rx = nx;
        const ry = ny - 84;

        if (ringGfx && inView) {
          const glowPulse = 0.5 + 0.5 * Math.sin(this.time * 3.5 + n.bobSeed);
          if (isChest) {
            ringGfx.fillStyle(0xfacc15, 0.14 + glowPulse * 0.14);
            ringGfx.fillCircle(nx, ny + 8, 44 + glowPulse * 5);
            ringGfx.lineStyle(3, 0xfacc15, 0.65 + glowPulse * 0.35);
            ringGfx.strokeCircle(nx, ny + 8, 46 + glowPulse * 5);
          } else {
            ringGfx.lineStyle(2.5, 0x34d399, 0.35 + glowPulse * 0.3);
            ringGfx.strokeCircle(nx, ny + 8, 42 + glowPulse * 4);
          }

          ringGfx.fillStyle(0x051410, 0.88);
          ringGfx.fillCircle(rx, ry, 25);
          ringGfx.lineStyle(4.5, 0x16382b, 1);
          ringGfx.strokeCircle(rx, ry, 22);
          ringGfx.lineStyle(5, isChest ? 0xfacc15 : 0x4ade80, 1);
          ringGfx.beginPath();
          ringGfx.arc(rx, ry, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * n.progress, false);
          ringGfx.strokePath();
        }

        if (pct !== n.lastPct) {
          n.lastPct = pct;
          n.pctText.setText(`${pct}%`);
        }
        if (!n.lastPctVisible) {
          n.lastPctVisible = true;
          n.pctText.setVisible(true);
        }

        const targetText = n.def.name[lang];
        const targetColor = isChest ? '#fde047' : '#4ade80';
        const targetY = ry - 34;
        if (n.lastLabelY !== targetY) {
          n.lastLabelY = targetY;
          n.label.setPosition(rx, targetY);
        }
        if (n.lastLabelText !== targetText) {
          n.lastLabelText = targetText;
          n.label.setText(targetText);
        }
        if (n.lastLabelColor !== targetColor) {
          n.lastLabelColor = targetColor;
          n.label.setColor(targetColor);
        }
      } else {
        if (n.progress > 0) {
          n.progress = Math.max(0, n.progress - dtSec * 0.6);
        }
        if (n.lastPctVisible) {
          n.lastPctVisible = false;
          n.pctText.setVisible(false);
        }

        if (ringGfx && inView) {
          const glowPulse = 0.5 + 0.5 * Math.sin(this.time * 3.5 + n.bobSeed);
          if (isChest) {
            ringGfx.fillStyle(0xfacc15, 0.14 + glowPulse * 0.14);
            ringGfx.fillCircle(nx, ny + 8, 44 + glowPulse * 5);
            ringGfx.lineStyle(3, 0xfacc15, 0.65 + glowPulse * 0.35);
            ringGfx.strokeCircle(nx, ny + 8, 46 + glowPulse * 5);
          } else {
            ringGfx.lineStyle(2.5, 0x34d399, 0.35 + glowPulse * 0.3);
            ringGfx.strokeCircle(nx, ny + 8, 42 + glowPulse * 4);
          }
        }

        const targetText = n.def.name[lang];
        const targetColor = isChest ? '#facc15' : '#fef08a';
        const targetY = ny - 68;
        if (n.lastLabelY !== targetY) {
          n.lastLabelY = targetY;
          n.label.setPosition(nx, targetY);
        }
        if (n.lastLabelText !== targetText) {
          n.lastLabelText = targetText;
          n.label.setText(targetText);
        }
        if (n.lastLabelColor !== targetColor) {
          n.lastLabelColor = targetColor;
          n.label.setColor(targetColor);
        }
      }
    }
  }

  destroy(): void {
    for (const n of this.nodes) {
      n.sprite.destroy();
      n.shadow.destroy();
      n.label.destroy();
      n.pctText.destroy();
    }
    this.ringGfx?.destroy();
    this.ringGfx = null;
    this.nodes = [];
    this.cachedColliders = [];
  }
}
