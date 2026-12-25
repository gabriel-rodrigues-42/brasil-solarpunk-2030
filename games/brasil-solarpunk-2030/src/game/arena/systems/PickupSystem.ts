import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../../assetManifest';
import { randFloat } from '../../../services/seed';
import { soundEngine } from '../../../services/audio';
import { haptics } from '../../../services/haptics';
import { CHEST_TEXTURE_KEY } from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

/** XP / gratitude / heal pickups and the magnet. */
export class PickupSystem {
  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  spawnPickup(x: number, y: number, kind: 'xp' | 'gratitude' | 'chest', value: number) {
    let sprite: Phaser.GameObjects.Image;
    if (kind === 'chest') {
      const hasArt = this.s.textures.exists(CHEST_TEXTURE_KEY);
      sprite = this.s.add.image(x, y, hasArt ? CHEST_TEXTURE_KEY : TEXTURE_KEYS.gratitudeStar).setDepth(9);
      if (!hasArt) sprite.setTint(0xf59e0b);
      sprite.setData('chestBase', hasArt ? 96 / Math.max(sprite.width, 1) : 2.2);
      this.s.fx.spawnRing(x, y, 90, 0xfacc15, 600);
    } else {
      sprite = this.s.add
        .image(x, y, kind === 'gratitude' ? TEXTURE_KEYS.gratitudeStar : TEXTURE_KEYS.xpOrb)
        .setScale(kind === 'gratitude' ? 0.95 : 0.85)
        .setDepth(9);
    }
    this.s.pickups.push({
      sprite,
      kind,
      value,
      // Chests never expire: they are the build payoff for beating a boss.
      lifeMs: kind === 'chest' ? Number.POSITIVE_INFINITY : kind === 'gratitude' ? 30000 : 24000,
      bobPhase: randFloat(0, Math.PI * 2),
    });
  }

  updatePickups(dtMs: number, dtSec: number) {
    for (let i = this.s.pickups.length - 1; i >= 0; i--) {
      const p = this.s.pickups[i];
      p.lifeMs -= dtMs;
      p.bobPhase += dtSec * 5;
      if (p.kind === 'chest') {
        const base = (p.sprite.getData('chestBase') as number) ?? 1;
        p.sprite.setScale(base * (1 + Math.sin(p.bobPhase) * 0.06));
      } else {
        p.sprite.setScale((p.kind === 'gratitude' ? 0.95 : 0.82) + Math.sin(p.bobPhase) * 0.08);
      }
      if (p.lifeMs <= 0) {
        p.sprite.destroy();
        this.s.pickups.splice(i, 1);
        continue;
      }

      const dx = this.s.player.x - p.sprite.x;
      const dy = this.s.player.y - p.sprite.y;
      const dist = Math.hypot(dx, dy);
      const magnetR = p.kind === 'chest' ? 70 : (p.kind === 'gratitude' ? 260 : 200) * this.s.magnetMult;

      const victoryBusy = this.s.victoryPending || this.s.victoryHold;
      // Leave chests on the ground during the victory celebration so they never interrupt it (still collectible in Overtime).
      if (p.kind === 'chest' && victoryBusy) continue;

      if (dist < magnetR && dist > 1) {
        const pullSpeed = p.kind === 'chest' ? 220 : p.kind === 'gratitude' ? 520 : 440;
        p.sprite.x += (dx / dist) * pullSpeed * dtSec;
        p.sprite.y += (dy / dist) * pullSpeed * dtSec;
      }

      if (dist < (p.kind === 'chest' ? 40 : 28)) {
        if (p.kind === 'chest') {
          this.s.progression.openMandateChest(p.sprite.x, p.sprite.y);
        } else if (p.kind === 'xp') {
          this.s.xp += Math.round(p.value * this.s.xpMult * this.s.eventSys.xpMult);
          soundEngine.playXpPickup();
          if (
            this.s.xp >= this.s.xpToNext &&
            !victoryBusy &&
            !this.s.activeChoiceKind &&
            !this.s.eventSys.relicModalOpen
          ) {
            this.s.xp -= this.s.xpToNext;
            this.s.level++;
            this.s.playerSys.triggerPose('victory', 650);
            this.s.xpToNext = Math.round(this.s.xpToNext * 1.24 + 24); // v4.7: a touch steeper so evolution #1 lands ~2:30, not ~1:45
            this.s.progression.openWeaponLevelUpModal();
          }
        } else {
          const gained = this.s.addGratitude(p.value);
          this.s.score += gained * 5;
          soundEngine.playXpPickup();
          haptics.trigger('tap');
        }
        p.sprite.destroy();
        this.s.pickups.splice(i, 1);
        if (this.s.paused || !this.s.running) break;
      }
    }
  }
}
