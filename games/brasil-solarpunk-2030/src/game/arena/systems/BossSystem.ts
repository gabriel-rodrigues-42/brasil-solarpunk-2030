import { skinAnimKey } from '../mapArt';
import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../../assetManifest';
import { ENEMIES } from '../../../data/enemies';
import { randFloat } from '../../../services/seed';
import { type BossStageDef } from '../../../data/barks';
import { soundEngine } from '../../../services/audio';
import { haptics } from '../../../services/haptics';
import { track } from '../../../services/analytics';
import { WORLD_SIZE, BOSS_MIN_GAP_SEC, BOSS_TELEGRAPH_MS, ARENA_LOCK_MS, ARENA_LOCK_COOLDOWN_SEC } from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

/** Boss telegraphs, spawns and arena locks. */
export class BossSystem {
  private lastLockSecsLeft = -1;

  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  queueTelegraphedBoss(bossDef: BossStageDef) {
    if (this.s.pendingBoss) return;
    const cam = this.s.cameras.main;
    const visW = cam.width / cam.zoom;
    const visH = cam.height / cam.zoom;
    const dist = Math.min(visW, visH) * 0.34;
    const ang = randFloat(0, Math.PI * 2);
    const x = Phaser.Math.Clamp(this.s.player.x + Math.cos(ang) * dist, 180, WORLD_SIZE - 180);
    const y = Phaser.Math.Clamp(this.s.player.y + Math.sin(ang) * dist, 180, WORLD_SIZE - 180);

    const gfx = this.s.add.graphics().setDepth(70);
    this.s.pendingBoss = { def: bossDef, x, y, timerMs: BOSS_TELEGRAPH_MS, gfx };
    track('boss_spawn', {
      boss: bossDef.name.en,
      t: Math.round(this.s.timeSurvivedSec),
      districts: this.s.mandate.completedDistrictCount(),
      map: this.s.mapDef.order,
    });
    soundEngine.playBossWarning();
    haptics.trigger('boss');
    this.s.fx.safeShake(220, 0.008);
    this.s.fx.showBanner(`${bossDef.name[this.s.lang]}! ${bossDef.subtitle[this.s.lang].split(' • ').pop()}`, '👑');
  }

  spawnBossAt(bossDef: BossStageDef, x: number, y: number) {
    const def = ENEMIES.boss_baron;
    const baseScale = 0.46;
    const shadow = this.s.add
      .image(x, y + 38, TEXTURE_KEYS.shadowOval)
      .setScale(1.85)
      .setDepth(5);
    const ownSheet =
      bossDef.sheetKey && this.s.anims.exists(skinAnimKey(bossDef.sheetKey, 'enemy_boss_walk'))
        ? bossDef.sheetKey
        : null;
    const hasBaseBoss = this.s.textures.exists(def.textureKey) && this.s.anims.exists('enemy_boss_walk');
    const texKey = ownSheet ?? (hasBaseBoss ? def.textureKey : this.s.skin(TEXTURE_KEYS.enemyLobbyist));
    const animKey = ownSheet
      ? skinAnimKey(ownSheet, 'enemy_boss_walk')
      : hasBaseBoss
        ? 'enemy_boss_walk'
        : this.s.anims.exists(skinAnimKey(texKey, 'enemy_lobbyist_run'))
          ? skinAnimKey(texKey, 'enemy_lobbyist_run')
          : 'enemy_lobbyist_run';
    const sprite = this.s.add
      .sprite(x, y, texKey, 0)
      .setScale(baseScale)
      .setOrigin(0.5, 0.78)
      .setDepth(10 + y / 400);
    if (this.s.anims.exists(animKey)) sprite.play(animKey);
    if (!ownSheet && bossDef.tint !== undefined) sprite.setTint(bossDef.tint);

    const maxHp = Math.round(
      bossDef.baseHp * (1 + (this.s.endlessMode ? this.s.timeSurvivedSec / 240 : 0)) * this.s.bossHpPactMult,
    );

    this.s.enemies.push({
      id: this.s.nextId++,
      kind: 'boss_baron',
      sprite,
      shadow,
      baseScale,
      hp: maxHp,
      maxHp,
      speed: def.baseSpeed * 1.15 * this.s.enemySpeedPactMult,
      damage: 22 + bossDef.stage * 4,
      radius: def.radius + 4,
      shootTimer: 1600,
      shootAnimTimerMs: 0,
      flashTimer: 0,
      vxKnock: 0,
      vyKnock: 0,
      wobbleSeed: 0,
      isBoss: true,
      isElite: false,
      bossDef,
      bossPatternIdx: 0,
      bossChargeTimer: 0,
      bossChargeVx: 0,
      bossChargeVy: 0,
      exposedSec: 0,
      rootedMs: 0,
      shieldedMs: 0,
      pulseTimerMs: 0,
      baseTint: ownSheet ? null : (bossDef.tint ?? null),
      windupMs: 0,
      lungeCdMs: 0,
      pendingDmg: 0,
      dmgPopTimerMs: 0,
    });

    // Temporary arena lock around the encounter: 15 s with a visible countdown, never re-locking within 45 s.
    if (!this.s.bossArenaLock && this.s.timeSurvivedSec - this.s.lastArenaLockEndedAtSec >= ARENA_LOCK_COOLDOWN_SEC) {
      const cx = Phaser.Math.Clamp((this.s.player.x + x) / 2, 460, WORLD_SIZE - 460);
      const cy = Phaser.Math.Clamp((this.s.player.y + y) / 2, 460, WORLD_SIZE - 460);
      const radius = 420;
      const label = this.s.add
        .text(cx, cy - radius - 6, '', {
          fontFamily: 'Chakra Petch, Plus Jakarta Sans, system-ui, sans-serif',
          fontSize: '30px',
          color: '#fde047',
          stroke: '#7f1d1d',
          strokeThickness: 7,
        })
        .setOrigin(0.5, 1)
        .setDepth(90); // above the lighting tint (86) so the countdown never dims
      this.lastLockSecsLeft = -1;
      this.s.bossArenaLock = { cx, cy, radius, timerMs: ARENA_LOCK_MS, gfx: this.s.add.graphics().setDepth(68), label };
    }

    this.s.fx.spawnRing(x, y, 160, 0xef4444, 420);
    this.s.fx.spawnDebrisBurst(x, y, 0xfacc15, 12, 180);
  }

  updateBossTelegraphAndLock(dtMs: number) {
    if (this.s.pendingBoss) {
      this.s.pendingBoss.timerMs -= dtMs;
      const t = 1 - Math.max(0, this.s.pendingBoss.timerMs / BOSS_TELEGRAPH_MS);
      const g = this.s.pendingBoss.gfx;
      g.clear();
      g.fillStyle(0xef4444, 0.16 + t * 0.24);
      g.fillCircle(this.s.pendingBoss.x, this.s.pendingBoss.y, 68 * (1 - t * 0.25));
      g.lineStyle(4, 0xfacc15, 0.95);
      g.strokeCircle(this.s.pendingBoss.x, this.s.pendingBoss.y, 68 * (1 - t * 0.25));

      if (this.s.pendingBoss.timerMs <= 0) {
        const { def, x, y } = this.s.pendingBoss;
        this.s.pendingBoss.gfx.destroy();
        this.s.pendingBoss = null;
        this.spawnBossAt(def, x, y);
      }
    }

    const lock = this.s.bossArenaLock;
    if (lock) {
      lock.timerMs -= dtMs;
      const secsLeft = Math.max(0, Math.ceil(lock.timerMs / 1000));
      const urgent = secsLeft <= 3;
      const g = lock.gfx;
      g.clear();
      const pulse = 0.45 + Math.sin(this.s.timeSurvivedSec * (urgent ? 14 : 6)) * 0.25;
      g.lineStyle(5, urgent ? 0xfacc15 : 0xef4444, pulse);
      g.strokeCircle(lock.cx, lock.cy, lock.radius);
      // Remaining-time arc just inside the fence, draining clockwise.
      const frac = Math.max(0, lock.timerMs / ARENA_LOCK_MS);
      g.lineStyle(9, 0xfde047, 0.85);
      g.beginPath();
      g.arc(lock.cx, lock.cy, lock.radius - 10, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2, false);
      g.strokePath();
      if (secsLeft !== this.lastLockSecsLeft) {
        this.lastLockSecsLeft = secsLeft;
        lock.label.setText(`🔒 ${secsLeft}s`);
      }
      // Keep the countdown readable: when the fence top is off-screen, pin it just below the HUD plaques (~top 28%).
      const view = this.s.cameras.main.worldView;
      lock.label.setPosition(lock.cx, Math.max(lock.cy - lock.radius - 6, view.y + view.height * 0.28));
      if (lock.timerMs <= 0) this.endArenaLock(true);
    }
  }

  /** Remove the arena lock; `fade` tweens it out instead of popping. Starts the re-lock cooldown. */
  endArenaLock(fade: boolean) {
    const lock = this.s.bossArenaLock;
    if (!lock) return;
    this.s.bossArenaLock = null;
    this.lastLockSecsLeft = -1;
    this.s.lastArenaLockEndedAtSec = this.s.timeSurvivedSec;
    if (!fade) {
      lock.gfx.destroy();
      lock.label.destroy();
      return;
    }
    this.s.tweens.add({
      targets: [lock.gfx, lock.label],
      alpha: 0,
      duration: 450,
      onComplete: () => {
        lock.gfx.destroy();
        lock.label.destroy();
      },
    });
  }

  bossGapElapsed() {
    return this.s.timeSurvivedSec - this.s.lastBossDefeatedAtSec >= BOSS_MIN_GAP_SEC * this.s.bossTimeScale;
  }
}
