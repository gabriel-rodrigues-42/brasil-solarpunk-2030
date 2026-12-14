import Phaser from 'phaser';
import { RARITY_META } from '../../../data/gear';
import type { Lang } from '../../../i18n/translations';
import { BUILDER_EMOTES } from '../../../services/worldPresence';
import { TEXTURE_KEYS } from '../../assetManifest';
import type { WorldPresenceGhost } from '../types';

interface GhostEntity {
  data: WorldPresenceGhost;
  sprite: Phaser.GameObjects.Sprite;
  aura: Phaser.GameObjects.Arc;
  nameText: Phaser.GameObjects.Text;
  bubbleText: Phaser.GameObjects.Text;
  phase: number;
}

/**
 * Renders translucent async MMO fellow-builder silhouettes near Solarpunk campfires
 * with their deterministic anonymous nickname, rarity aura, and periodic preset cheer bubble.
 */
export class PresenceSystem {
  private ghosts: GhostEntity[] = [];
  private time = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  setGhosts(ghosts: readonly WorldPresenceGhost[], lang: Lang): void {
    this.clear();
    ghosts.slice(0, 6).forEach((g, idx) => {
      const rarity = RARITY_META[g.gearRarity] ?? RARITY_META.common;
      const aura = this.scene.add
        .circle(g.x, g.y + 18, 26, rarity.hex, 0.16)
        .setDepth(6);
      const sprite = this.scene.add
        .sprite(g.x, g.y, TEXTURE_KEYS.player, 0)
        .setScale(0.36)
        .setAlpha(0.56)
        .setTint(rarity.hex)
        .setDepth(10 + g.y / 400);

      const nameText = this.scene.add
        .text(g.x, g.y - 78, g.nickname, {
          fontFamily: 'Fredoka, system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: '800',
          color: rarity.color,
          stroke: '#051410',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(74);

      const emote = BUILDER_EMOTES[g.emoteId % BUILDER_EMOTES.length] ?? BUILDER_EMOTES[0];
      const bubbleText = this.scene.add
        .text(g.x, g.y - 98, emote[lang], {
          fontFamily: 'Fredoka, system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: '700',
          color: '#ecfdf5',
          backgroundColor: 'rgba(6, 78, 59, 0.88)',
          padding: { x: 7, y: 3 },
        })
        .setOrigin(0.5)
        .setDepth(75)
        .setAlpha(0);

      this.ghosts.push({ data: g, sprite, aura, nameText, bubbleText, phase: idx * 2.1 });
    });
  }

  update(dtSec: number, px: number, py: number): void {
    this.time += dtSec;
    for (const g of this.ghosts) {
      const bob = Math.sin(this.time * 2.4 + g.phase) * 2.5;
      g.sprite.y = g.data.y + bob;
      g.sprite.setFlipX(px < g.data.x);
      const dist = Math.hypot(px - g.data.x, py - g.data.y);
      // Show friendly cheer bubble when player walks near the camp
      const targetAlpha = dist < 210 ? 0.95 : 0;
      g.bubbleText.setAlpha(Phaser.Math.Linear(g.bubbleText.alpha, targetAlpha, Math.min(1, dtSec * 6)));
      g.aura.setScale(0.92 + Math.sin(this.time * 3 + g.phase) * 0.1);
    }
  }

  clear(): void {
    for (const g of this.ghosts) {
      g.sprite.destroy();
      g.aura.destroy();
      g.nameText.destroy();
      g.bubbleText.destroy();
    }
    this.ghosts = [];
  }

  destroy(): void {
    this.clear();
  }
}
