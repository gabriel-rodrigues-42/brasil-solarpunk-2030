import Phaser from 'phaser';
import type { ExpeditionDef, LadderDef } from '../../../data/expeditions';
import { EXP_TEX } from '../expeditionAssets';

interface LadderVisual {
  fromTier: 1 | 2;
  toTier: 2 | 3;
  def: LadderDef;
  sprite: Phaser.GameObjects.Image;
  glowGfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  unlocked: boolean;
}

export interface ClimbState {
  active: boolean;
  fromTier: 1 | 2 | 3;
  toTier: 1 | 2 | 3;
  x: number;
  startY: number;
  endY: number;
  progress: number;
}

/**
 * Manages climbable 2.5D ladders linking vertical terraces.
 * Each ladder unlocks with a golden upward beacon once its terrace's enemies are defeated.
 */
export class LadderSystem {
  private ladders: LadderVisual[] = [];
  private pulse = 0;

  climb: ClimbState = {
    active: false,
    fromTier: 1,
    toTier: 2,
    x: 480,
    startY: 0,
    endY: 0,
    progress: 0,
  };

  constructor(private readonly scene: Phaser.Scene) {}

  build(exp: ExpeditionDef, lang: 'pt' | 'en'): void {
    this.destroy();
    for (const tier of exp.tiers) {
      if (!tier.ladderUp) continue;
      const l = tier.ladderUp;
      const midY = (l.bottomY + l.topY) / 2;
      const span = Math.abs(l.bottomY - l.topY) + 34;

      const sprite = this.scene.add
        .image(l.x, midY, EXP_TEX.ladder)
        .setDisplaySize(74, span)
        .setDepth(8);

      const glowGfx = this.scene.add.graphics().setDepth(9);
      const label = this.scene.add
        .text(l.x, l.bottomY + 26, lang === 'pt' ? '🔒 Derrote o grupo' : '🔒 Clear pack', {
          fontFamily: 'Fredoka, system-ui, sans-serif',
          fontSize: '13px',
          fontStyle: '700',
          color: '#fef08a',
          backgroundColor: 'rgba(13,38,30,0.82)',
          padding: { x: 8, y: 3 },
        })
        .setOrigin(0.5)
        .setDepth(75);

      this.ladders.push({
        fromTier: tier.index as 1 | 2,
        toTier: (tier.index + 1) as 2 | 3,
        def: l,
        sprite,
        glowGfx,
        label,
        unlocked: false,
      });
    }
  }

  unlockLadderFrom(tierIndex: 1 | 2, lang: 'pt' | 'en'): boolean {
    const lad = this.ladders.find((l) => l.fromTier === tierIndex);
    if (!lad || lad.unlocked) return false;
    lad.unlocked = true;
    lad.label.setText(lang === 'pt' ? '⬆️ SUBIR ESCADA' : '⬆️ CLIMB LADDER');
    lad.label.setColor('#4ade80');
    return true;
  }

  isLadderReady(tierIndex: 1 | 2 | 3): boolean {
    if (tierIndex === 3) return false;
    const lad = this.ladders.find((l) => l.fromTier === tierIndex);
    return Boolean(lad?.unlocked);
  }

  /** Checks whether the player walked into an unlocked ladder entry and starts climbing. */
  tryStartClimb(px: number, py: number, currentTier: 1 | 2 | 3, moveY: number): boolean {
    if (this.climb.active) return false;

    for (const lad of this.ladders) {
      if (!lad.unlocked) continue;
      // Climb UP from bottom entry
      if (
        currentTier === lad.fromTier &&
        Math.abs(px - lad.def.x) <= 46 &&
        Math.abs(py - lad.def.bottomY) <= 44 &&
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
      // Climb DOWN from top entry (lets player revisit lower nodes!)
      if (
        currentTier === lad.toTier &&
        Math.abs(px - lad.def.x) <= 46 &&
        Math.abs(py - lad.def.topY) <= 44 &&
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

  /** Advances climbing animation. Returns target tier when climb completes, else null. */
  update(dtSec: number): { x: number; y: number; finishedTier: (1 | 2 | 3) | null } | null {
    this.pulse += dtSec;

    for (const lad of this.ladders) {
      lad.glowGfx.clear();
      const p = 0.5 + 0.5 * Math.sin(this.pulse * 4.5);
      if (lad.unlocked) {
        lad.sprite.clearTint();
        // Glowing golden-emerald pad at bottom entry + animated upward chevrons
        lad.glowGfx.fillStyle(0x34d399, 0.22 + p * 0.22);
        lad.glowGfx.fillEllipse(lad.def.x, lad.def.bottomY + 4, 78, 34);
        lad.glowGfx.lineStyle(3, 0xfacc15, 0.7 + p * 0.3);
        lad.glowGfx.strokeEllipse(lad.def.x, lad.def.bottomY + 4, 78, 34);

        const ay = lad.def.bottomY - 24 - p * 18;
        lad.glowGfx.lineStyle(4, 0xfde047, 0.9);
        lad.glowGfx.beginPath();
        lad.glowGfx.moveTo(lad.def.x - 14, ay + 10);
        lad.glowGfx.lineTo(lad.def.x, ay);
        lad.glowGfx.lineTo(lad.def.x + 14, ay + 10);
        lad.glowGfx.strokePath();
      } else {
        lad.sprite.setTint(0x64748b);
        lad.glowGfx.lineStyle(3, 0xf43f5e, 0.55);
        lad.glowGfx.lineBetween(lad.def.x - 34, lad.def.bottomY - 6, lad.def.x + 34, lad.def.bottomY - 6);
      }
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
      l.label.destroy();
    }
    this.ladders = [];
    this.climb.active = false;
  }
}
