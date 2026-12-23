import Phaser from 'phaser';
import { randInt } from '../../../services/seed';
import { COSMETICS, COSMETICS_BY_ID } from '../../../data/cosmetics';
import { soundEngine } from '../../../services/audio';
import { haptics } from '../../../services/haptics';
import { track } from '../../../services/analytics';
import {
  WORLD_SIZE,
  EXIT_GATE_X,
  EXIT_GATE_HALF_W,
  EXIT_SANCTUARY_TOP_Y,
  DASH_DURATION_MS,
  HOTSPOT_HIT_PAUSE_MS,
  POSE_RUN_OVERRIDE_SPEED,
  OLE_DASH_REFUND,
  OLE_GRATITUDE,
  OLE_BURST_MS,
  OLE_SLOWMO_MS,
  OLE_SLOWMO_SCALE,
  HeldPose,
} from '../shared';
import {
  DEFAULT_MOTOR_TUNING,
  applyKnockback,
  clampBodyToBounds,
  stepMotor,
  type CircleCollider,
} from '../../shared/physics/CharacterMotor';
import type { ArenaScene } from '../../scenes/ArenaScene';
import { HERO_K, updateHeroRunPose } from '../../shared/heroMotion';

/** Player movement, dash, poses, damage and revive. */
export class PlayerSystem {
  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  tryDash(): boolean {
    if (!this.s.running || this.s.paused) return false;
    if (this.s.dashCooldownLeftMs > 0 || this.s.dashTimerMs > 0) return false;

    this.s.dashTimerMs = DASH_DURATION_MS;
    this.s.dashElapsedMs = 0;
    this.s.dashDodgeShown = false;
    this.s.dashCooldownLeftMs = this.s.dashCooldownMaxMs;
    this.s.dashGhostTimerMs = 0;
    this.s.invulnMs = Math.max(this.s.invulnMs, DASH_DURATION_MS + 150);

    // Dash direction priority: active move input -> mouse/right-stick aim -> lastMove
    const intent = this.s.inputCtrl?.readIntent(this.s.player.x, this.s.player.y);
    if (intent && intent.move.mag > 0.12) {
      this.s.dashDirX = intent.move.x / intent.move.mag;
      this.s.dashDirY = intent.move.y / intent.move.mag;
    } else if (intent?.aim && intent.aim.source !== 'move') {
      this.s.dashDirX = intent.aim.x;
      this.s.dashDirY = intent.aim.y;
    } else {
      this.s.dashDirX = this.s.lastMoveX;
      this.s.dashDirY = this.s.lastMoveY;
    }
    this.s.playerVx = this.s.dashDirX * 620 * this.s.moveSpeedMult;
    this.s.playerVy = this.s.dashDirY * 620 * this.s.moveSpeedMult;
    this.s.playerBody.vx = this.s.playerVx;
    this.s.playerBody.vy = this.s.playerVy;

    soundEngine.playDash();
    haptics.trigger('dash');

    this.s.player.setScale(this.s.playerBaseScale * 1.24, this.s.playerBaseScale * 0.78);
    const cos = this.cosmeticDef;
    this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 56, cos.trailColor, 260);
    this.s.fx.spawnDebrisBurst(this.s.player.x, this.s.player.y + 12, cos.trailColor, 5, 110);

    if (this.s.dashShockwave) {
      this.s.fx.triggerShockwave(this.s.player.x, this.s.player.y, 145, 48 * this.s.damageMult, 280, 0xfacc15, false);
    }
    return true;
  }

  private burnComboLockUntil = 0;
  private drawnPointerArrow: Phaser.GameObjects.Graphics | null = null;

  /** OLÉ! perfect dodge (v6.2): bullet graze or melee contact within 0.2 s of dash start. Max once per dash. */
  triggerOle() {
    if (this.s.dashDodgeShown) return;
    this.s.dashDodgeShown = true;
    this.s.dashCooldownLeftMs = Math.max(0, this.s.dashCooldownLeftMs - this.s.dashCooldownMaxMs * OLE_DASH_REFUND);
    this.s.oleBurstMs = Math.max(this.s.oleBurstMs, OLE_BURST_MS);
    this.s.slowMoMs = Math.max(this.s.slowMoMs, OLE_SLOWMO_MS);
    this.s.slowMoScale = OLE_SLOWMO_SCALE;
    this.s.oleFlashMs = 150;
    this.s.oleFlashRect?.setAlpha(this.s.reduceShake ? 0.14 : 0.24);
    this.s.stepComboUp();
    this.s.checkMedal('first_ole');
    const gained = this.s.addGratitude(OLE_GRATITUDE);
    this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 64, 0xfde047, 260);
    this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 38, 0xe0f2fe, 190);
    this.s.fx.spawnDebrisBurst(this.s.player.x, this.s.player.y, 0xfde047, 8, 165);
    this.s.fx.spawnFloatingText(this.s.player.x, this.s.player.y - 46, 'OLÉ!', '#fde047', 23);
    this.s.fx.spawnFloatingText(this.s.player.x + 28, this.s.player.y - 22, `+${gained} ✦`, '#fef08a', 14);
    if (this.s.oleWindBurst) {
      this.s.fx.triggerShockwave(
        this.s.player.x,
        this.s.player.y,
        155 * this.s.areaMult,
        36 * this.s.damageMult,
        310,
        0x34d399,
        false,
      );
    }
    soundEngine.playRicochet();
    soundEngine.playGratitudeBurst();
    haptics.trigger('crit');
    this.s.hud.emitHud();
  }

  damagePlayer(amount: number, sourcePt: string, sourceEn: string, fromX?: number, fromY?: number) {
    if (this.s.invulnMs > 0 || this.s.shieldSec > 0) return;
    this.s.stepComboDown();
    amount = Math.max(1, amount - this.s.armor);
    this.s.hp = Math.max(0, this.s.hp - amount);
    this.s.lastDamageSourcePt = sourcePt;
    this.s.lastDamageSourceEn = sourceEn;
    this.s.invulnMs = 700;
    if (fromX !== undefined && fromY !== undefined) {
      const kdx = this.s.player.x - fromX;
      const kdy = this.s.player.y - fromY;
      const kd = Math.hypot(kdx, kdy) || 1;
      const imp = Math.min(220, 125 + amount * 3);
      applyKnockback(this.s.playerBody, (kdx / kd) * imp, (kdy / kd) * imp);
    }
    this.s.fx.triggerHitStop(30);
    soundEngine.playPlayerHurt();
    haptics.trigger('hurt');
    this.s.fx.safeShake(180, 0.009);
    this.s.player.setScale(this.s.playerBaseScale * 1.26, this.s.playerBaseScale * 0.76);
    this.s.fx.spawnFloatingText(this.s.player.x, this.s.player.y - 34, `-${amount}`, '#f87171', 18);

    // Being hit while fixing a Civic Hotspot pauses it briefly; progress never goes backwards from hits
    // (the old -18% per hit made late-game fixes impossible under constant fire).
    for (const h of this.s.hotspots) {
      const dx = this.s.player.x - h.x;
      if (dx > h.radius || dx < -h.radius) continue;
      const dy = this.s.player.y - h.y;
      if (dy > h.radius || dy < -h.radius) continue;
      if (dx * dx + dy * dy <= h.radius * h.radius) {
        h.stunMs = HOTSPOT_HIT_PAUSE_MS;
      }
    }

    this.checkDeath();
    if (this.s.running) this.s.hud.emitHud();
  }

  /** Map 3 fire: a steady burn (no hit-stop, shake or invulnerability window). */
  burnPlayer(amount: number, sourcePt: string, sourceEn: string) {
    if (this.s.shieldSec > 0) return;
    // A burn is many small ticks: it costs one combo step per 2 s of standing in it, not one per tick.
    const now = this.s.time.now;
    if (now >= this.burnComboLockUntil) {
      this.s.stepComboDown();
      this.burnComboLockUntil = now + 2000;
    }
    this.s.hp = Math.max(0, this.s.hp - amount);
    this.s.lastDamageSourcePt = sourcePt;
    this.s.lastDamageSourceEn = sourceEn;
    this.s.fx.spawnFloatingText(this.s.player.x, this.s.player.y - 34, `-${amount}`, '#fb923c', 15);
    this.checkDeath();
  }

  private checkDeath() {
    if (this.s.hp <= 0) {
      if (this.s.reviveToken === 'ready' && !this.s.noRevivePact) {
        this.s.openRevivePrompt({
          cause: 'hp',
          titlePt: 'VOCÊ CAIU!',
          titleEn: 'YOU FELL!',
          reasonPt: `Derrubado por: ${this.s.lastDamageSourcePt}`,
          reasonEn: `Defeated by: ${this.s.lastDamageSourceEn}`,
          revivesLeft: 1,
        });
      } else {
        if (this.s.endlessMode) track('overtime_end', { survived: false, bank: this.s.overtimeBank });
        // Dying in overtime still ends a cleared mandate: it's a victory run (except Daily, where death before 5:00 is not a timer finish).
        this.s.beginDefeatSequence(
          {
            titlePt: 'DERROTADO!',
            titleEn: 'DEFEATED!',
            reasonPt: `Derrubado por: ${this.s.lastDamageSourcePt}`,
            reasonEn: `Defeated by: ${this.s.lastDamageSourceEn}`,
          },
          this.s.isDaily ? false : this.s.endlessMode,
          false,
        );
      }
    }
  }

  /** Uses the Revive token to save a run when Map 3 Forest or Map 4 Votes reaches 0%. */
  revivedForMeter(kind: 'votes' | 'forest') {
    this.s.reviveToken = 'used';
    this.s.reviveUsed = true;
    track('revive', { t: Math.round(this.s.timeSurvivedSec), cause: kind === 'votes' ? 'votes_0' : 'forest_0' });
    this.s.solarpunkPct = 25;
    this.s.world.updateAtmosphere(25);
    this.s.shieldSec = 3.0;
    this.s.invulnMs = 1500;
    this.s.fx.triggerHitStop(120);
    this.s.fx.safeShake(320, 0.012);
    this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 340, 0xfde047, 700);
    this.triggerPose('victory', 1100);
    soundEngine.playLawPassed();
    haptics.trigger('law');
    this.s.fx.triggerShockwave(this.s.player.x, this.s.player.y, 280, 80, 360, 0x34d399, false);

    if (kind === 'votes') {
      this.s.vote.reclaimLobbyZones(3);
      this.s.fx.showBanner(
        this.s.lang === 'pt' ? 'O POVO REAGE! Votos recuperados (25%)!' : 'THE PEOPLE RALLY! Votes restored (25%)!',
        '🗳️',
      );
    } else {
      this.s.fire.extinguishAround(this.s.player.x, this.s.player.y, 700);
      this.s.fx.showBanner(
        this.s.lang === 'pt' ? 'O POVO REAGE! Floresta salva (25%)!' : 'THE PEOPLE RALLY! Forest saved (25%)!',
        '🌲',
      );
    }
    this.s.hud.emitHud();
  }

  /** Auto-revive paid for by deeds: the liberated districts carry Gabriel back up. */
  revivedByThePeople() {
    this.s.reviveToken = 'used';
    this.s.reviveUsed = true;
    track('revive', { t: Math.round(this.s.timeSurvivedSec), cause: this.s.lastDamageSourceEn });
    this.s.hp = Math.round(this.s.maxHp * 0.75);
    this.s.shieldSec = 3.5;
    this.s.invulnMs = 1500;
    this.s.fx.triggerHitStop(120);
    this.s.fx.safeShake(320, 0.012);
    this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 320, 0xfde047, 700);
    this.triggerPose('victory', 1100);
    soundEngine.playLawPassed();
    haptics.trigger('law');

    // Clear surrounding bullets & push back nearby threats
    for (let i = this.s.projectiles.length - 1; i >= 0; i--) {
      if (this.s.projectiles[i].fromEnemy) {
        this.s.projectiles[i].sprite.destroy();
        this.s.projectiles.splice(i, 1);
      }
    }
    this.s.fx.triggerShockwave(this.s.player.x, this.s.player.y, 260, 80, 360, 0x34d399, false);
    this.s.fx.showBanner(
      this.s.lang === 'pt' ? 'O POVO TE LEVANTA! A luta segue!' : 'THE PEOPLE LIFT YOU UP! Fight on!',
      '🤝',
    );
    this.s.hud.emitHud();
  }

  updatePlayerMovement(dtSec: number, dtMs: number) {
    // Consume buffered dash presses (130 ms sim-time window) as soon as cooldown expires
    this.s.actionBuffer.consume('dash', this.s.simNowMs, () => this.tryDash());

    const intent = this.s.inputCtrl?.readIntent(this.s.player.x, this.s.player.y);
    let mx = intent ? intent.move.x : this.s.joyVecX;
    let my = intent ? intent.move.y : this.s.joyVecY;

    if (!intent && this.s.cursors && this.s.wasd) {
      let kx = 0;
      let ky = 0;
      if (this.s.cursors.left.isDown || this.s.wasd.A.isDown) kx -= 1;
      if (this.s.cursors.right.isDown || this.s.wasd.D.isDown) kx += 1;
      if (this.s.cursors.up.isDown || this.s.wasd.W.isDown) ky -= 1;
      if (this.s.cursors.down.isDown || this.s.wasd.S.isDown) ky += 1;
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        mx = kx / len;
        my = ky / len;
      }
    }

    const mLenSq = mx * mx + my * my;
    if (mLenSq > 0.01) {
      const len = Math.sqrt(mLenSq);
      this.s.lastMoveX = mx / len;
      this.s.lastMoveY = my / len;
    }

    const maxSpeed = 225 * this.s.moveSpeedMult;
    const body = this.s.playerBody;
    body.x = this.s.player.x;
    body.y = this.s.player.y;
    const isDashing = this.s.dashTimerMs > 0;

    if (isDashing) {
      this.s.dashElapsedMs += dtMs;
      this.s.dashTimerMs = Math.max(0, this.s.dashTimerMs - dtMs);
      body.vx = this.s.dashDirX * maxSpeed * 2.75;
      body.vy = this.s.dashDirY * maxSpeed * 2.75;

      this.s.dashGhostTimerMs -= dtMs;
      if (this.s.dashGhostTimerMs <= 0) {
        this.s.dashGhostTimerMs = 45;
        const cos = this.cosmeticDef;
        const pooled = this.s.ghostPool.pop();
        const ghost = pooled
          ? pooled
              .setTexture(this.s.playerTexture, 6)
              .setPosition(this.s.player.x, this.s.player.y)
              .setScale(this.s.player.scaleX, this.s.player.scaleY)
              .setFlipX(this.s.player.flipX)
              .setTint(cos.trailColor)
              .setAlpha(0.52)
              .setDepth(this.s.player.depth - 0.1)
              .setVisible(true)
          : this.s.add
              .image(this.s.player.x, this.s.player.y, this.s.playerTexture, 6)
              .setOrigin(0.5, 0.78)
              .setScale(this.s.player.scaleX, this.s.player.scaleY)
              .setFlipX(this.s.player.flipX)
              .setTint(cos.trailColor)
              .setAlpha(0.52)
              .setDepth(this.s.player.depth - 0.1);
        this.s.ghosts.push({ sprite: ghost, lifeMs: 210, maxLifeMs: 210 });
      }
    }

    const wade = this.s.hazard.speedMult(body.x, body.y, true);
    const nearbyColliders: CircleCollider[] = [];
    for (const b of this.s.buildings) {
      if (Math.abs(body.x - b.x) < 110 && Math.abs(body.y - b.y) < 110) {
        nearbyColliders.push({ x: b.x, y: b.y, r: 48, blocksShots: true });
      }
    }
    for (let pi = this.s.props.length - 1; pi >= 0; pi--) {
      const p = this.s.props[pi];
      if (p.flashTimer > 0) {
        p.flashTimer -= dtMs;
        if (p.flashTimer <= 0) {
          p.sprite.clearTint();
          p.sprite.setScale(0.54);
        }
      }
      if (Math.abs(body.x - p.x) < 90 && Math.abs(body.y - p.y) < 90) {
        if (isDashing && Math.hypot(body.x - p.x, body.y - p.y) < p.radius + body.r + 14) {
          this.s.world.damageProp(p, pi, 999);
        } else {
          nearbyColliders.push({ x: p.x, y: p.y, r: p.radius, blocksShots: false });
        }
      }
    }

    stepMotor(body, mx, my, maxSpeed * wade, dtSec, nearbyColliders, DEFAULT_MOTOR_TUNING, {
      overrideVelocity: isDashing,
      aimX: intent?.aim?.x,
      aimY: intent?.aim?.y,
    });

    if (this.s.exitSanctuaryOpen && body.y < 68 && Math.abs(body.x - EXIT_GATE_X) <= EXIT_GATE_HALF_W - 14) {
      // Allow Gabriel to walk freely north through the unsealed archway into the Solar Exit Sanctuary!
      clampBodyToBounds(
        body,
        EXIT_GATE_X - EXIT_GATE_HALF_W - 24,
        EXIT_GATE_X + EXIT_GATE_HALF_W + 24,
        EXIT_SANCTUARY_TOP_Y + 26,
        WORLD_SIZE - 56,
      );
    } else if (this.s.exitSanctuaryOpen && body.y < 56) {
      // Already inside the wide sanctuary alcove: clamp to sanctuary walls
      clampBodyToBounds(
        body,
        EXIT_GATE_X - EXIT_GATE_HALF_W - 24,
        EXIT_GATE_X + EXIT_GATE_HALF_W + 24,
        EXIT_SANCTUARY_TOP_Y + 26,
        WORLD_SIZE - 56,
      );
    } else {
      clampBodyToBounds(body, 56, WORLD_SIZE - 56, 56, WORLD_SIZE - 56);
    }
    this.s.player.x = body.x;
    this.s.player.y = body.y;
    this.s.playerVx = body.vx;
    this.s.playerVy = body.vy;

    // Boss arena soft fence clamp
    if (this.s.bossArenaLock) {
      const dx = this.s.player.x - this.s.bossArenaLock.cx;
      const dy = this.s.player.y - this.s.bossArenaLock.cy;
      const maxR = this.s.bossArenaLock.radius - 16;
      const dSq = dx * dx + dy * dy;
      if (dSq > maxR * maxR) {
        const d = Math.sqrt(dSq);
        this.s.player.x = this.s.bossArenaLock.cx + (dx / d) * maxR;
        this.s.player.y = this.s.bossArenaLock.cy + (dy / d) * maxR;
        body.x = this.s.player.x;
        body.y = this.s.player.y;
      }
    }

    if (this.s.playerCastPoseMs > 0) this.s.playerCastPoseMs = Math.max(0, this.s.playerCastPoseMs - dtMs);
    if (this.s.playerMajorCastMs > 0) this.s.playerMajorCastMs = Math.max(0, this.s.playerMajorCastMs - dtMs);
    if (this.s.playerVictoryPoseMs > 0) this.s.playerVictoryPoseMs = Math.max(0, this.s.playerVictoryPoseMs - dtMs);

    const speedMag = Math.hypot(this.s.playerVx, this.s.playerVy);
    const runningNorth =
      speedMag > 26 && this.s.playerVy < -35 && Math.abs(this.s.playerVy) > Math.abs(this.s.playerVx) * 0.75;
    const runningSouth =
      speedMag > 26 && this.s.playerVy > 35 && Math.abs(this.s.playerVy) > Math.abs(this.s.playerVx) * 0.75;
    const use4FrameWalk = this.s.playerTexture === 'player_gabriel' && this.s.anims.exists('gabriel_walk_side');

    if (Math.abs(this.s.playerVx) > 20) {
      this.s.player.setFlipX(this.s.playerVx < 0);
    }

    // Multi-pose Gabriel animation state machine!
    let targetAnim = 'gabriel_idle';
    if (this.s.dashTimerMs > 0) {
      targetAnim = 'gabriel_dash';
      if (Math.abs(this.s.dashDirX) > 0.15) this.s.player.setFlipX(this.s.dashDirX < 0);
    } else if (this.s.playerVictoryPoseMs > 0 && speedMag <= POSE_RUN_OVERRIDE_SPEED.victory) {
      targetAnim = 'gabriel_victory';
    } else if (this.s.playerMajorCastMs > 0 && speedMag <= POSE_RUN_OVERRIDE_SPEED.majorCast) {
      targetAnim = 'gabriel_cast';
    } else if (speedMag > 24) {
      if (use4FrameWalk) {
        targetAnim = runningNorth ? 'gabriel_walk_up' : runningSouth ? 'gabriel_walk_down' : 'gabriel_walk_side';
      } else {
        targetAnim = runningNorth ? 'gabriel_run_up' : 'gabriel_run_side';
      }
    } else if (this.s.playerCastPoseMs > 0) {
      targetAnim = 'gabriel_cast';
    }

    const animKey = targetAnim.startsWith('gabriel_walk_') ? targetAnim : this.s.playerAnim(targetAnim);
    if (this.s.player.anims.currentAnim?.key !== animKey) {
      this.s.player.play(animKey, true);
    }

    if (speedMag > 24) {
      this.s.stridePhase += dtSec * 15;
      this.s.footstepDustTimerMs -= dtMs;
      if (this.s.footstepDustTimerMs <= 0) {
        this.s.footstepDustTimerMs = 150;
        // Skins leave a glowing trail of their colour; the default jacket kicks up dust.
        const skinned = this.s.cosmetic !== 'default';
        const cos = this.cosmeticDef;
        this.s.fx.spawnDecal(
          this.s.player.x + randInt(-6, 6),
          this.s.player.y + 14,
          skinned ? 6.5 : 4.5,
          skinned ? cos.trailColor : 0xd1fae5,
          skinned ? 0.75 : 0.38,
          4,
          skinned ? 520 : 280,
        );
      }
    }

    // Natural run: cadence follows ground speed, body bounces on footfalls, leans into side runs.
    const isRunning = speedMag > 24 && this.s.dashTimerMs <= 0;
    const pose = updateHeroRunPose(
      this.s.player,
      speedMag,
      isRunning,
      /(run|walk)_side/.test(animKey),
      this.s.timeSurvivedSec,
    );
    const frameH = this.s.player.frame.realHeight || 256;
    this.s.player.scaleX = Phaser.Math.Linear(this.s.player.scaleX, this.s.playerBaseScale * pose.scaleX, 0.35);
    this.s.player.scaleY = Phaser.Math.Linear(this.s.player.scaleY, this.s.playerBaseScale * pose.scaleY, 0.35);
    this.s.player.setOrigin(0.5, 0.78 + pose.liftPx / (frameH * this.s.playerBaseScale));
    this.s.player.rotation = Phaser.Math.Linear(this.s.player.rotation, pose.rotation, 0.2);
    this.s.player.setDepth(10 + this.s.player.y / 400);
    this.s.player.setAlpha(this.s.invulnMs > 0 && Math.floor(this.s.invulnMs / 60) % 2 === 0 ? 0.45 : 1);
    this.s.playerShadow.setPosition(this.s.player.x, this.s.player.y + 16 * HERO_K);
    this.s.drawInGameGearRig();
  }

  get cosmeticDef() {
    return COSMETICS_BY_ID[this.s.cosmetic] ?? COSMETICS[0];
  }

  /** Starts (or extends, never shortens) a held victory / major-cast pose. */
  triggerPose(kind: HeldPose, ms: number) {
    if (kind === 'victory') this.s.playerVictoryPoseMs = Math.max(this.s.playerVictoryPoseMs, ms);
    else this.s.playerMajorCastMs = Math.max(this.s.playerMajorCastMs, ms);
  }

  updatePlayerAuraAndPointer() {
    // The aura geometry is drawn around (0,0) and only rebuilt when the cosmetic or shield
    // state changes; every other frame it just follows the player.
    const shielded = this.s.shieldSec > 0;
    const oleBurst = this.s.oleBurstMs > 0;
    const auraKey = `${this.s.cosmetic}|${shielded}|${oleBurst}`;
    if (auraKey !== this.s.auraDrawnKey) {
      this.s.auraDrawnKey = auraKey;
      this.s.playerAura.clear();
      const cos = this.cosmeticDef;
      if (this.s.cosmetic === 'default') {
        this.s.playerAura.lineStyle(2.5, cos.ringColor, 0.55);
        this.s.playerAura.strokeCircle(0, 12, 26);
      } else {
        // Skins: a glowing double ring with a soft fill, pulsed below.
        this.s.playerAura.fillStyle(cos.ringColor, 0.16);
        this.s.playerAura.fillEllipse(0, 14, 74, 30);
        this.s.playerAura.lineStyle(4, cos.ringColor, 0.85);
        this.s.playerAura.strokeEllipse(0, 14, 74, 30);
        this.s.playerAura.lineStyle(2, cos.trailColor, 0.7);
        this.s.playerAura.strokeEllipse(0, 14, 56, 22);
      }
      if (oleBurst) {
        this.s.playerAura.lineStyle(3.5, 0xfde047, 0.92);
        this.s.playerAura.fillStyle(0xfacc15, 0.14);
        this.s.playerAura.fillCircle(0, 4, 34);
        this.s.playerAura.strokeCircle(0, 4, 34);
      }
      if (shielded) {
        this.s.playerAura.lineStyle(4, 0x4ade80, 0.9);
        this.s.playerAura.fillStyle(0x10b981, 0.18);
        this.s.playerAura.fillCircle(0, 0, 40);
        this.s.playerAura.strokeCircle(0, 0, 40);
      }
    }
    this.s.playerAura.setPosition(this.s.player.x, this.s.player.y);
    if (this.s.cosmetic !== 'default') {
      const pulse = 1 + Math.sin(this.s.timeSurvivedSec * 4) * 0.08;
      this.s.playerAura.setScale(pulse).setAlpha(0.8 + Math.sin(this.s.timeSurvivedSec * 4) * 0.2);
    } else {
      this.s.playerAura.setScale(1).setAlpha(1);
    }

    if (this.drawnPointerArrow !== this.s.pointerArrow) {
      this.drawnPointerArrow = this.s.pointerArrow;
      const r = 52;
      const leftX = Math.cos(-0.26) * r;
      const leftY = Math.sin(-0.26) * r;
      const rightX = Math.cos(0.26) * r;
      const rightY = Math.sin(0.26) * r;
      this.s.pointerArrow.clear();
      this.s.pointerArrow.lineStyle(2.5, 0x422006, 0.9);
      this.s.pointerArrow.fillStyle(0xfacc15, 0.96);
      this.s.pointerArrow.fillTriangle(r + 14, 0, leftX, leftY, rightX, rightY);
      this.s.pointerArrow.strokeTriangle(r + 14, 0, leftX, leftY, rightX, rightY);
      this.s.pointerArrow.setVisible(false);
    }

    if (this.s.hotspots.length === 0) {
      if (this.s.pointerArrow.visible) this.s.pointerArrow.setVisible(false);
      return;
    }

    let nearest = this.s.hotspots[0];
    let bestDSq = Infinity;
    for (const h of this.s.hotspots) {
      const dx = h.x - this.s.player.x;
      const dy = h.y - this.s.player.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDSq) {
        bestDSq = dSq;
        nearest = h;
      }
    }

    if (bestDSq > 115 * 115) {
      const a = Math.atan2(nearest.y - this.s.player.y, nearest.x - this.s.player.x);
      this.s.pointerArrow.setPosition(this.s.player.x, this.s.player.y).setRotation(a).setVisible(true);
    } else if (this.s.pointerArrow.visible) {
      this.s.pointerArrow.setVisible(false);
    }
  }
}
