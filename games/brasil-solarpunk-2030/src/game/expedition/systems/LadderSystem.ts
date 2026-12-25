import Phaser from 'phaser';
import type { ExpeditionDef, LadderDef } from '../../../data/expeditions';
import { EXP_TEX } from '../expeditionAssets';
import type { ExpeditionTierIndex } from '../types';

interface LadderVisual {
  fromTier: ExpeditionTierIndex;
  toTier: ExpeditionTierIndex;
  def: LadderDef;
  sprite: Phaser.GameObjects.Image;
  glowGfx: Phaser.GameObjects.Graphics;
  badgeContainer: Phaser.GameObjects.Container;
  badgeBg: Phaser.GameObjects.Graphics;
  badgeIcon: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  unlocked: boolean;
  tintedLocked: boolean;
}

export interface ClimbState {
  active: boolean;
  fromTier: ExpeditionTierIndex;
  toTier: ExpeditionTierIndex;
  x: number;
  startY: number;
  endY: number;
  progress: number;
}

/**
 * Manages climbable 2.5D ladders linking vertical terraces (Tiers 1->2->3->4).
 * Uses custom Solarpunk padlock / golden chevron WebP badges (zero generic emojis!).
 */
export class LadderSystem {
  private ladders: LadderVisual[] = [];
  private pulse = 0;

  climb: ClimbState = {
    active: false,
    fromTier: 1,
    toTier: 2,
    x: 740,
    startY: 0,
    endY: 0,
    progress: 0,
  };

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  private redrawBadge(lad: LadderVisual): void {
    const textW = lad.label.width;
    const totalW = textW + 34;
    const h = 24;
    lad.badgeBg.clear();
    lad.badgeBg.fillStyle(0x051410, 0.92);
    lad.badgeBg.fillRoundedRect(-totalW / 2, -h / 2, totalW, h, 8);
    lad.badgeBg.lineStyle(2, lad.unlocked ? 0xfacc15 : 0xf43f5e, 0.95);
    lad.badgeBg.strokeRoundedRect(-totalW / 2, -h / 2, totalW, h, 8);
    lad.badgeIcon.setPosition(-totalW / 2 + 13, 0);
    lad.label.setPosition(-totalW / 2 + 24, 0);
  }

  build(exp: ExpeditionDef, lang: 'pt' | 'en'): void {
    this.destroy();
    const maxTier = exp.tiers.length;
    for (const tier of exp.tiers) {
      const tierLadders: LadderDef[] = [];
      if (tier.ladderUp) tierLadders.push(tier.ladderUp);
      if (tier.extraLadders) tierLadders.push(...tier.extraLadders);
      for (const l of tierLadders) {
        const midY = (l.bottomY + l.topY) / 2;
        const span = Math.abs(l.bottomY - l.topY) + 34;

        const sprite = this.scene.add
          .image(l.x, midY, EXP_TEX.ladder)
          .setDisplaySize(74, span)
          .setDepth(8)
          .setTint(0x64748b);

        const glowGfx = this.scene.add.graphics().setDepth(9);
        glowGfx.lineStyle(3, 0xf43f5e, 0.55);
        glowGfx.lineBetween(l.x - 34, l.bottomY - 6, l.x + 34, l.bottomY - 6);
        const badgeBg = this.scene.add.graphics();
        const badgeIcon = this.scene.add.image(0, 0, EXP_TEX.iconLock).setDisplaySize(16, 16);
        const label = this.scene.add
          .text(0, 0, lang === 'pt' ? 'Derrote o terraço' : 'Clear terrace', {
            fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
            fontSize: '11px',
            fontStyle: '800',
            color: '#fde68a',
          })
          .setOrigin(0, 0.5);

        const badgeContainer = this.scene.add.container(l.x, l.bottomY - 18, [badgeBg, badgeIcon, label]).setDepth(75);

        const vis: LadderVisual = {
          fromTier: tier.index,
          toTier: Math.min(maxTier, tier.index + 1) as ExpeditionTierIndex,
          def: l,
          sprite,
          glowGfx,
          badgeContainer,
          badgeBg,
          badgeIcon,
          label,
          unlocked: false,
          tintedLocked: true,
        };
        this.redrawBadge(vis);
        this.ladders.push(vis);
      }
    }
  }

  unlockLadderFrom(tierIndex: ExpeditionTierIndex, lang: 'pt' | 'en'): boolean {
    let unlockedAny = false;
    for (const lad of this.ladders) {
      if (lad.fromTier !== tierIndex || lad.unlocked) continue;
      lad.unlocked = true;
      lad.badgeIcon.setTexture(EXP_TEX.iconLadderUp).setDisplaySize(16, 16);
      lad.label.setText(lang === 'pt' ? 'SUBIR ESCADA' : 'CLIMB LADDER');
      lad.label.setColor('#4ade80');
      this.redrawBadge(lad);
      unlockedAny = true;
    }
    return unlockedAny;
  }

  isLadderReady(tierIndex: ExpeditionTierIndex): boolean {
    return this.ladders.some((l) => l.fromTier === tierIndex && l.unlocked);
  }

  getLadderForTier(tierIndex: ExpeditionTierIndex): { x: number; y: number; unlocked: boolean } | null {
    const lad = this.ladders.find((l) => l.fromTier === tierIndex);
    if (!lad) return null;
    return { x: lad.def.x, y: lad.def.bottomY, unlocked: lad.unlocked };
  }

  getLaddersForTier(tierIndex: ExpeditionTierIndex): { x: number; y: number; unlocked: boolean }[] {
    return this.ladders
      .filter((l) => l.fromTier === tierIndex)
      .map((lad) => ({ x: lad.def.x, y: lad.def.bottomY, unlocked: lad.unlocked }));
  }

  tryStartClimb(px: number, py: number, currentTier: ExpeditionTierIndex, moveY: number): boolean {
    if (this.climb.active) return false;

    for (const lad of this.ladders) {
      if (!lad.unlocked) continue;
      if (
        currentTier === lad.fromTier &&
        Math.abs(px - lad.def.x) <= 52 &&
        Math.abs(py - lad.def.bottomY) <= 50 &&
        moveY < -0.15
      ) {
        this.climb = {
          active: true,
          fromTier: lad.fromTier,
          toTier: lad.toTier,
          x: lad.def.x,
          startY: lad.def.bottomY,
          endY: lad.def.topY - 26,
          progress: 0,
        };
        return true;
      }
      if (
        currentTier === lad.toTier &&
        Math.abs(px - lad.def.x) <= 52 &&
        Math.abs(py - lad.def.topY) <= 50 &&
        moveY > 0.2
      ) {
        this.climb = {
          active: true,
          fromTier: lad.toTier,
          toTier: lad.fromTier,
          x: lad.def.x,
          startY: lad.def.topY,
          endY: lad.def.bottomY + 26,
          progress: 0,
        };
        return true;
      }
    }
    return false;
  }

  update(dtSec: number): { x: number; y: number; finishedTier: ExpeditionTierIndex | null } | null {
    this.pulse += dtSec;

    const view = this.scene.cameras?.main?.worldView;
    const minX = view ? view.x - 160 : -Infinity;
    const maxX = view ? view.right + 160 : Infinity;
    const minY = view ? view.y - 160 : -Infinity;
    const maxY = view ? view.bottom + 160 : Infinity;
    const p = 0.5 + 0.5 * Math.sin(this.pulse * 4.5);

    for (let i = 0; i < this.ladders.length; i++) {
      const lad = this.ladders[i];
      const wantLockedTint = !lad.unlocked;
      if (lad.tintedLocked !== wantLockedTint) {
        lad.tintedLocked = wantLockedTint;
        if (wantLockedTint) {
          lad.sprite.setTint(0x64748b);
          lad.glowGfx.clear();
          lad.glowGfx.lineStyle(3, 0xf43f5e, 0.55);
          lad.glowGfx.lineBetween(lad.def.x - 34, lad.def.bottomY - 6, lad.def.x + 34, lad.def.bottomY - 6);
        } else {
          lad.sprite.clearTint();
          lad.glowGfx.clear();
        }
      }

      if (!lad.unlocked) continue;

      const ladMinY = Math.min(lad.def.topY, lad.def.bottomY);
      const ladMaxY = Math.max(lad.def.topY, lad.def.bottomY);
      if (lad.def.x < minX || lad.def.x > maxX || ladMaxY < minY || ladMinY > maxY) {
        continue;
      }

      lad.glowGfx.clear();
      lad.glowGfx.fillStyle(0x34d399, 0.22 + p * 0.22);
      lad.glowGfx.fillEllipse(lad.def.x, lad.def.bottomY + 4, 82, 36);
      lad.glowGfx.lineStyle(3, 0xfacc15, 0.7 + p * 0.3);
      lad.glowGfx.strokeEllipse(lad.def.x, lad.def.bottomY + 4, 82, 36);

      const ay = lad.def.bottomY - 24 - p * 18;
      lad.glowGfx.lineStyle(4, 0xfde047, 0.9);
      lad.glowGfx.beginPath();
      lad.glowGfx.moveTo(lad.def.x - 14, ay + 10);
      lad.glowGfx.lineTo(lad.def.x, ay);
      lad.glowGfx.lineTo(lad.def.x + 14, ay + 10);
      lad.glowGfx.strokePath();
      lad.badgeContainer.setScale(1 + p * 0.04);
    }

    if (!this.climb.active) return null;

    this.climb.progress = Math.min(1, this.climb.progress + dtSec / 0.68);
    const eased = 1 - Math.pow(1 - this.climb.progress, 2);
    const y = Phaser.Math.Linear(this.climb.startY, this.climb.endY, eased);
    const swayX = this.climb.x + Math.sin(this.climb.progress * Math.PI * 6) * 4;

    if (this.climb.progress >= 1) {
      const target = this.climb.toTier;
      this.climb.active = false;
      return { x: this.climb.x, y: this.climb.endY, finishedTier: target };
    }

    return { x: swayX, y, finishedTier: null };
  }

  destroy(): void {
    for (const l of this.ladders) {
      l.sprite.destroy();
      l.glowGfx.destroy();
      l.badgeContainer.destroy(true);
    }
    this.ladders = [];
    this.climb.active = false;
  }
}
