import Phaser from 'phaser';
import { gameBus } from '../../eventBus';
import type { DistrictId, HudSnapshot } from '../../types';

import { rand, randFloat, randInt } from '../../../services/seed';

import { soundEngine } from '../../../services/audio';
import { haptics } from '../../../services/haptics';
import { track } from '../../../services/analytics';
import {
  WORLD_SIZE,
  HALF_WORLD,
  OVERTIME_SEC,
  OVERTIME_STEP_SEC,
  OVERTIME_BANK_PER_STEP,
  OVERTIME_THREAT_RATE,
  BOSS_MIN_AT_SEC,
  SCORE_FIX,
  SCORE_DISTRICT,
  THREAT_BASE_RATE,
  THREAT_RATE_PER_STEP,
  THREAT_MAX_RATE,
  THREAT_FLOOR_PER_STEP_SEC,
  THREAT_STALL_AFTER_SEC,
  THREAT_STALL_BONUS,
  HOTSPOT_GAP_BASE_SEC,
  HOTSPOT_GAP_PER_DISTRICT_SEC,
  FIX_TIME_MULT,
  FIX_MAX_SEC,
  hotspotLabelText,
} from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

/** Civic hotspots, district progress, the Solarpunk meter, phases, threat clock and overtime. */

export class MandateSystem {
  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  /** Boss down → next phase: new enemy type, a new music layer and the light moves on. */
  advancePhase() {
    const phase = Math.min(3, this.s.bossesDefeated + 1);
    soundEngine.setMusicPhase(phase);
    this.s.world.applyLightOverlay(Math.min(1, Math.max(0, this.s.solarpunkPct / 100)));
    this.s.cameras.main.flash(500, 255, 236, 179, false);
    const intro: Record<number, { pt: string; en: string } | undefined> = {
      2: {
        pt: 'MEIO-DIA: chegam os INFLUENCERS PAGOS (blindam a multidão — derrube-os primeiro!)',
        en: 'NOON: PAID INFLUENCERS arrive (they shield the crowd — take them out first!)',
      },
      3: {
        pt: 'ENTARDECER: TROPA DE CHOQUE (escudo frontal — use área, trilha e bombas!)',
        en: 'GOLDEN HOUR: RIOT ENFORCERS (frontal shield — use area, trails and bombs!)',
      },
    };
    const msg = intro[phase];
    if (msg) {
      this.s.time.delayedCall(3200, () => {
        if (this.s.running) this.s.fx.showVignette(msg[this.s.lang]);
      });
    }
    track('phase', { phase, t: Math.round(this.s.timeSurvivedSec) });
  }

  addSolarpunkProgress(
    amount: number,
    cx: number,
    cy: number,
    bloomRadius: number,
    allowFinalUnlock: boolean,
    /** Passive gains (Map 4 caucuses, every second): no ground decal or building bloom. */
    quiet = false,
  ) {
    const cap = allowFinalUnlock || this.s.reachedSolarpunk100 ? 100 : 90;
    const prev = this.s.solarpunkPct;
    // Never move backwards (a non-final gain used to clamp 98% down to the 90% pre-boss cap), and
    // beating the final boss always completes the mandate, however much % the run had banked.
    this.s.solarpunkPct = allowFinalUnlock ? 100 : Math.max(prev, Math.min(cap, prev + amount));
    this.s.world.updateAtmosphere(this.s.solarpunkPct);
    if (!quiet) {
      this.s.world.transformBuildingsNear(cx, cy, bloomRadius);
      this.s.fx.spawnDecal(cx, cy, 40, 0x34d399, 0.22, 3, 12000);
    }

    // If player hits 90% before 6:30, trigger Final Boss early and advance index to 3 so Endless never duplicates it!
    if (
      !allowFinalUnlock &&
      prev < 90 &&
      this.s.solarpunkPct >= 90 &&
      this.s.nextBossStageIdx <= 2 &&
      this.s.bosses.bossGapElapsed() &&
      this.s.timeSurvivedSec >= BOSS_MIN_AT_SEC[2] * this.s.bossTimeScale &&
      !this.s.pendingBoss &&
      !this.s.enemies.some((e) => e.isBoss)
    ) {
      this.s.nextBossStageIdx = 3;
      this.s.bosses.queueTelegraphedBoss(this.s.mapDef.bosses[2]);
    }

    if (allowFinalUnlock && this.s.solarpunkPct >= 100 && !this.s.reachedSolarpunk100) {
      this.s.reachedSolarpunk100 = true;
      this.s.buildings.forEach((b) => this.s.world.transformBuilding(b));
      this.s.addScore(this.s.mapDef.victoryScoreBonus ?? 3000);
      soundEngine.playLawPassed();
      haptics.trigger('law');
      this.s.cameras.main.flash(420, 250, 235, 130);

      if (this.s.isDaily && !this.s.victoryOffered) {
        // Daily Challenge: 100% awards the +3000 bonus & continues until the 5:00 buzzer (never unlocks campaign maps).
        this.s.victoryOffered = true;
        this.s.fire.celebrate();
        this.s.vote.celebrate();
        this.s.endlessMode = true;
        this.s.overtimeStartSec = this.s.timeSurvivedSec;
        this.s.endlessBossTimerSec = 40;
        this.s.fx.showBanner(
          this.s.lang === 'pt' ? '100%! Aguente até 5:00 pelo placar máximo!' : '100%! Hold until 5:00 for max score!',
          '🏆',
        );
      } else if (this.s.freeMandate && !this.s.victoryOffered) {
        // Mandato Livre: no victory card — the mandate keeps going, and so does the lobby.
        this.s.victoryOffered = true;
        this.s.fire.celebrate();
        this.s.vote.celebrate();
        this.s.endlessMode = true;
        this.s.overtimeStartSec = this.s.timeSurvivedSec;
        this.s.overtimeSteps = 0;
        this.s.overtimeBank = 0;
        this.s.endlessBossTimerSec = 40;
        track('free_mandate_100', { t: Math.round(this.s.timeSurvivedSec), map: this.s.mapDef.order });
        this.s.fx.showBanner(
          this.s.lang === 'pt' ? 'MANDATO LIVRE! Até onde você aguenta?' : 'FREE MANDATE! How long can you last?',
          '♾️',
        );
      } else if (!this.s.victoryOffered && !this.s.exitSanctuaryOpen) {
        // Boss defeated! Instead of popping the win dialog right away, clear threats & open the North Exit Sanctuary
        // so the player can collect every Boss Chest, Gratitude star, Relic & drop at their own pace!
        this.s.shieldSec = Math.max(this.s.shieldSec, 9999);
        this.s.playerSys.triggerPose('victory', 1600);
        this.s.fire.celebrate();
        this.s.vote.celebrate();
        this.dissolveRemainingThreats();
        this.s.world.openExitSanctuary();
        this.celebrateVictory();
        this.s.fx.showBanner(
          this.s.lang === 'pt'
            ? 'PORTAL NORTE ABERTO! Colete os tesouros e entre na saída!'
            : 'NORTH EXIT OPEN! Collect all treasures and step into the exit!',
          '🏆',
        );
        this.s.hud.emitHud();
      }
    }
  }

  /** Dissolves remaining non-boss enemies & enemy shots in a golden Solarpunk bloom once the final boss falls. */
  private dissolveRemainingThreats() {
    for (let i = this.s.projectiles.length - 1; i >= 0; i--) {
      if (this.s.projectiles[i].fromEnemy) {
        this.s.projectiles[i].sprite.destroy();
        this.s.projectiles.splice(i, 1);
      }
    }
    if (this.s.pendingBoss) {
      this.s.pendingBoss.gfx.destroy();
      this.s.pendingBoss = null;
    }
    this.s.bosses.endArenaLock(true);
    for (let i = this.s.enemies.length - 1; i >= 0; i--) {
      const e = this.s.enemies[i];
      this.s.fx.spawnDebrisBurst(e.sprite.x, e.sprite.y, 0x34d399, 6, 130);
      e.sprite.destroy();
      e.shadow.destroy();
      this.s.enemies.splice(i, 1);
    }
  }

  /** Triggered when Gabriel steps into the opened Northern Exit Portal after collecting treasures. */
  triggerExitPortalVictory() {
    if (this.s.victoryOffered || this.s.exitPortalTriggered) return;
    this.s.exitPortalTriggered = true;
    this.s.victoryOffered = true;
    this.s.victoryPending = false;
    this.s.victoryHold = true;
    this.s.paused = true;
    this.s.playerSys.triggerPose('victory', 2000);
    soundEngine.stopMusic();
    soundEngine.playLawPassed();
    haptics.trigger('law');
    if (this.s.activeChoiceKind) {
      this.s.activeChoiceKind = null;
      gameBus.emit('modal:choice', null);
    }
    if (this.s.eventSys.relicModalOpen) {
      this.s.eventSys.relicModalOpen = false;
      gameBus.emit('modal:relic', null);
    }
    const summary = this.s.hud.buildRunSummary(true);
    this.s.hud.emitHud();
    gameBus.emit('modal:victory', summary);
  }

  /** Map cleared: confetti bursts around Gabriel, golden rings and a three-note fanfare. */
  private celebrateVictory() {
    const { x, y } = this.s.player;
    const colors = [0xfde047, 0x34d399, 0xf472b6, 0x38bdf8, 0xffffff];
    for (let k = 0; k < 5; k++) {
      this.s.time.delayedCall(k * 220, () => {
        const ang = (k / 5) * Math.PI * 2;
        this.s.fx.spawnDebrisBurst(x + Math.cos(ang) * 70, y - 40 + Math.sin(ang) * 40, colors[k], 16, 320);
        this.s.fx.spawnRing(x, y, 120 + k * 70, colors[k], 520);
      });
    }
    [0, 260, 560].forEach((ms) => this.s.time.delayedCall(ms, () => soundEngine.playGratitudeBurst()));
    this.s.fx.showBanner(this.s.lang === 'pt' ? 'MANDATO CONCLUÍDO!' : 'MANDATE COMPLETE!', '🏆');
  }

  spawnCivicHotspot(nearCenter: boolean, preferredDistrict?: DistrictId) {
    const def = Phaser.Utils.Array.GetRandom(this.s.mapDef.civicProblems);
    const incomplete = this.s.mapDef.districts.filter((d) => !this.s.districtProgress[d.id].completed);
    let targetDistrictId: DistrictId = preferredDistrict ?? 'nw';

    if (!preferredDistrict) {
      const withoutActive = incomplete.filter((d) => !this.s.hotspots.some((h) => h.districtId === d.id));
      if (withoutActive.length > 0) {
        targetDistrictId = Phaser.Utils.Array.GetRandom(withoutActive).id;
      } else if (incomplete.length > 0) {
        targetDistrictId = Phaser.Utils.Array.GetRandom(incomplete).id;
      } else {
        targetDistrictId = Phaser.Utils.Array.GetRandom(this.s.mapDef.districts).id;
      }
    }

    const dDef = this.s.mapDef.districtsById[targetDistrictId];
    let x = HALF_WORLD;
    let y = HALF_WORLD;

    for (let attempt = 0; attempt < 28; attempt++) {
      if (nearCenter && targetDistrictId === 'nw') {
        x = randInt(HALF_WORLD - 320, HALF_WORLD - 170);
        y = randInt(HALF_WORLD - 310, HALF_WORLD - 160);
      } else {
        x = randInt(Math.round(dDef.minNx * WORLD_SIZE), Math.round(dDef.maxNx * WORLD_SIZE));
        y = randInt(Math.round(dDef.minNy * WORLD_SIZE), Math.round(dDef.maxNy * WORLD_SIZE));
      }

      const tooCloseToBuilding = this.s.buildings.some((b) => Math.hypot(b.x - x, b.y - y) < 118);
      const tooCloseToHotspot = this.s.hotspots.some((h) => Math.hypot(h.x - x, h.y - y) < 230);
      const tooCloseToCenter = Math.hypot(x - HALF_WORLD, y - HALF_WORLD) < 185;
      const tooCloseToCamp = this.s.enemies.some(
        (e) => e.kind === 'camp' && Math.hypot(e.sprite.x - x, e.sprite.y - y) < 230,
      );
      const tooCloseToZone = this.s.vote.nearZone(x, y);
      if (!tooCloseToBuilding && !tooCloseToHotspot && !tooCloseToCenter && !tooCloseToCamp && !tooCloseToZone) break;
    }

    const ring = this.s.add.graphics().setDepth(7);
    const beacon = this.s.add.image(x, y, def.beaconKey).setScale(0.76).setDepth(8);
    const label = this.s.add
      .text(x, y - 54, hotspotLabelText(dDef, def, this.s.lang), {
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#0d261e',
        backgroundColor: '#fffaf0',
        padding: { x: 8, y: 4 },
      })
      .setResolution(2)
      .setOrigin(0.5)
      .setDepth(65);

    const prop =
      def.propKey && this.s.textures.exists(def.propKey)
        ? this.s.add
            .image(x, y + 10, def.propKey)
            .setDepth(3.5)
            .setScale(def.propKey === 'fire_dredge_raft' ? 0.62 : 0.9)
        : undefined;
    this.s.hotspots.push({
      prop,
      id: this.s.nextId++,
      districtId: targetDistrictId,
      def,
      x,
      y,
      radius: 76,
      progress: 0,
      contestedSpawned: false,
      stunMs: 0,
      beacon,
      ring,
      label,
      pulsePhase: randFloat(0, Math.PI * 2),
    });
    this.s.fire.onDeedSpawned(this.s.hotspots[this.s.hotspots.length - 1]);
  }

  /** One deed (or a Map 3 camp) done in a district: count it, and liberate the district at its target. */
  creditDistrictFix(dId: DistrictId, hx: number, hy: number) {
    const dp = this.s.districtProgress[dId];
    const dDef = this.s.mapDef.districtsById[dId];
    dp.fixed++;
    if (!dp.completed && dp.fixed >= dDef.targetFixes) {
      dp.completed = true;
      this.s.stepComboUp();
      track('district_done', {
        district: dId,
        t: Math.round(this.s.timeSurvivedSec),
        n: this.completedDistrictCount(),
        map: this.s.mapDef.order,
      });
      this.s.world.transformDistrictBuildings(dId);
      this.s.addScore(SCORE_DISTRICT);
      this.s.playerSys.triggerPose('victory', 950);
      this.addSolarpunkProgress(8 + this.s.districtBonusPct, hx, hy, 560, false);
      if (this.s.districtBonusHeal > 0) {
        this.s.hp = Math.min(this.s.maxHp, this.s.hp + this.s.districtBonusHeal);
        this.s.fx.spawnFloatingText(
          this.s.player.x,
          this.s.player.y - 44,
          `+${this.s.districtBonusHeal} HP`,
          '#4ade80',
          16,
        );
      }
      const doneCount = this.completedDistrictCount();
      if (doneCount >= 2 && this.s.reviveToken === 'locked' && !this.s.noRevivePact) {
        this.s.reviveToken = 'ready';
        this.s.time.delayedCall(2600, () => {
          if (!this.s.running) return;
          this.s.fx.showBanner(
            this.s.lang === 'pt'
              ? 'O POVO ESTÁ COM VOCÊ: 1 reviver garantido!'
              : 'THE PEOPLE HAVE YOUR BACK: 1 free revive!',
            '🤝',
          );
          this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 160, 0x86efac, 520);
        });
      }
      this.s.fx.showBanner(
        this.s.lang === 'pt'
          ? `${this.s.mapDef.hazard === 'fire' ? 'TERRITÓRIO PROTEGIDO' : this.s.mapDef.hazard === 'vote' ? 'APOIO GARANTIDO' : 'BAIRRO ILUMINADO'}: ${dDef.name.pt.toUpperCase()} (${doneCount}/4)!`
          : `${this.s.mapDef.hazard === 'fire' ? 'TERRITORY PROTECTED' : this.s.mapDef.hazard === 'vote' ? 'SUPPORT SECURED' : 'DISTRICT LIBERATED'}: ${dDef.name.en.toUpperCase()} (${doneCount}/4)!`,
        '🏘️',
      );
    }
    return dp;
  }

  /** Allocation-free count; called from per-frame spawner logic. */
  completedDistrictCount(): number {
    let n = 0;
    for (const d of this.s.mapDef.districts) if (this.s.districtProgress[d.id].completed) n++;
    return n;
  }

  currentPhase(): 1 | 2 | 3 {
    const activeBoss = this.s.enemies.some((e) => e.isBoss);
    return Math.min(3, Math.max(1, this.s.nextBossStageIdx + (activeBoss ? 0 : 1))) as 1 | 2 | 3;
  }

  advanceThreat(dtSec: number) {
    const steps = this.completedDistrictCount() + this.s.bossesDefeated;
    const stalled = this.s.timeSurvivedSec - this.s.lastFixAtSec > THREAT_STALL_AFTER_SEC;
    const rate = this.s.endlessMode
      ? OVERTIME_THREAT_RATE
      : Math.min(THREAT_MAX_RATE, THREAT_BASE_RATE + THREAT_RATE_PER_STEP * steps) + (stalled ? THREAT_STALL_BONUS : 0);
    this.s.threatSec = Math.max(
      this.s.threatSec + rate * this.s.mapDef.threatMult * dtSec,
      steps * THREAT_FLOOR_PER_STEP_SEC,
    );
  }

  hotspotGapSec() {
    if (this.completedDistrictCount() >= this.s.mapDef.districts.length) return 6; // post-mandate: keep score deeds flowing
    return HOTSPOT_GAP_BASE_SEC + HOTSPOT_GAP_PER_DISTRICT_SEC * this.completedDistrictCount();
  }

  /** Overtime clock: bank OVERTIME_BANK_PER_STEP × step every 30 s, and end the run cleanly at 3:00. */
  updateOvertime() {
    if (this.s.isDaily) return;
    const elapsed = this.s.timeSurvivedSec - this.s.overtimeStartSec;
    const step = Math.floor(elapsed / OVERTIME_STEP_SEC);
    if (step > this.s.overtimeSteps) {
      this.s.overtimeSteps = step;
      const bonus = OVERTIME_BANK_PER_STEP * step;
      this.s.overtimeBank += bonus;
      this.s.addScore(bonus);
      this.s.fx.spawnRing(this.s.player.x, this.s.player.y, 180, 0xfacc15, 420);
      soundEngine.playGratitudeBurst();
      this.s.fx.showBanner(
        this.s.lang === 'pt' ? `PRORROGAÇÃO: +${bonus} no banco!` : `OVERTIME: +${bonus} banked!`,
        '⏱️',
      );
    }
    if (elapsed >= OVERTIME_SEC && !this.s.freeMandate) {
      track('overtime_end', { survived: true, bank: this.s.overtimeBank });
      this.s.finalizeRun(true);
    }
  }

  updateHotspots(dtSec: number) {
    let currentFix: HudSnapshot['activeFix'] = null;
    let volunteers = 0;
    for (const a of this.s.allies) if (a.def.id === 'solar_volunteer') volunteers++;
    const volunteerBonus = 1 + volunteers * 0.16;
    const escalationMult = Math.min(1.4, 1 + this.s.problemsFixed * 0.03);

    const view = this.s.cameras?.main?.worldView;
    const minX = view ? view.x - 180 : -Infinity;
    const maxX = view ? view.right + 180 : Infinity;
    const minY = view ? view.y - 180 : -Infinity;
    const maxY = view ? view.bottom + 180 : Infinity;

    for (let i = this.s.hotspots.length - 1; i >= 0; i--) {
      const h = this.s.hotspots[i];
      h.pulsePhase += dtSec * 3.6;
      const dx = this.s.player.x - h.x;
      const dy = this.s.player.y - h.y;
      const inside = dx * dx + dy * dy <= h.radius * h.radius;

      if (inside) {
        // Contested Hotspot: spawns 2 melee Lobbyists at a fair 260px radius (never instant snipers!)
        if (!h.contestedSpawned) {
          h.contestedSpawned = true;
          for (let d = 0; d < 2; d++) {
            const ang = (d / 2) * Math.PI * 2 + rand() * 1.2;
            this.s.enemySys.spawnEnemy('lobbyist', false, {
              x: h.x + Math.cos(ang) * 260,
              y: h.y + Math.sin(ang) * 260,
            });
          }
        }

        const effectiveDuration = Math.min(
          FIX_MAX_SEC,
          (h.def.fixDurationSec * FIX_TIME_MULT + 0.6 * this.completedDistrictCount()) * escalationMult,
        );
        const rate = (1 / effectiveDuration) * this.s.fixSpeedMult * volunteerBonus;
        if (h.stunMs > 0) h.stunMs -= dtSec * 1000;
        else h.progress = Math.min(1, h.progress + rate * dtSec);
        currentFix = {
          action: h.def.actionLabel,
          progress: h.progress,
        };
      } else if (h.progress > 0) {
        h.progress = Math.max(0, h.progress - dtSec * 0.25);
      }

      if (h.x >= minX && h.x <= maxX && h.y >= minY && h.y <= maxY) {
        h.ring.clear();
        const pulse = Math.sin(h.pulsePhase) * 4;
        h.ring.fillStyle(h.def.color, inside ? 0.24 : 0.11);
        h.ring.fillCircle(h.x, h.y, h.radius + pulse);
        h.ring.lineStyle(3.5, h.def.color, inside ? 0.98 : 0.65);
        h.ring.strokeCircle(h.x, h.y, h.radius + pulse);

        if (h.progress > 0.01) {
          h.ring.lineStyle(7, h.stunMs > 0 ? 0xef4444 : 0xfde047, 1);
          h.ring.beginPath();
          h.ring.arc(h.x, h.y, h.radius - 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * h.progress, false);
          h.ring.strokePath();
        }

        h.beacon.setScale(0.76 + Math.sin(h.pulsePhase) * 0.07);
      }
      // Hide redundant in-world title plaque while Gabriel is channeling inside the circle (top HUD bar shows it!)
      h.label.setVisible(!inside);

      if (h.progress >= 1) {
        const hx = h.x;
        const hy = h.y;
        const def = h.def;
        const dId = h.districtId;
        h.beacon.destroy();
        h.prop?.destroy();
        h.ring.destroy();
        h.label.destroy();
        this.s.hotspots.splice(i, 1);

        this.s.problemsFixed++;
        if (this.s.problemsFixed >= 20) this.s.checkMedal('fixes_20');
        this.s.stepComboUp();
        if (def.drainsFlood) this.s.hazard.drainAround(hx, hy, true);
        if (def.fireEffect) this.s.fire.onDeedDone(def.fireEffect, h);
        if (def.voteEffect) this.s.vote.onDeedDone(def.voteEffect, h);
        this.s.playerSys.triggerPose('victory', 680);

        const dp = this.creditDistrictFix(dId, hx, hy);
        const totalGratitude = Math.round(def.baseGratitude * this.s.gratitudeMult * this.s.fixGratitudeMult);
        const starCount = 4;
        const baseStar = Math.floor(totalGratitude / starCount);
        const rem = totalGratitude - baseStar * starCount;
        for (let s = 0; s < starCount; s++) {
          const ang = (s / starCount) * Math.PI * 2 + rand() * 0.35;
          const val = baseStar + (s === 0 ? rem : 0);
          this.s.pickupSys.spawnPickup(hx + Math.cos(ang) * 32, hy + Math.sin(ang) * 32, 'gratitude', val);
        }

        this.s.addScore(SCORE_FIX);
        this.s.lastFixAtSec = this.s.timeSurvivedSec;
        // Doing good protects you: +16 HP micro-heal + 1.5s Public Trust Shield on every Civic Fix!
        this.s.hp = Math.min(this.s.maxHp, this.s.hp + 16);
        this.s.shieldSec = Math.max(this.s.shieldSec, 1.5);
        this.addSolarpunkProgress(def.solarpunkGain, hx, hy, 440, false);
        soundEngine.playGratitudeBurst();
        haptics.trigger('gratitude');

        this.s.fx.spawnRing(hx, hy, 185, 0xfacc15, 480);
        this.s.fx.spawnDebrisBurst(hx, hy, 0xfde047, 10, 175);
        const shownGrat = Math.round(
          totalGratitude * this.s.comboMult * this.s.pactRewardMult * this.s.eventSys.gratitudeMult,
        );
        this.s.fx.spawnFloatingText(
          hx,
          hy - 26,
          this.s.lang === 'pt' ? `+${shownGrat} ✦ GRATIDÃO!` : `+${shownGrat} ✦ GRATITUDE!`,
          '#fde047',
          19,
        );
        // Heartfelt Brazilian Citizen Vignette!
        this.s.fx.showVignette(def.vignette[this.s.lang]);
        // The replacement hotspot arrives via updateSpawners after the pacing gap, in the same district.
        if (!dp.completed) this.s.hotspotRefillQueue.push(dId);
        this.s.nextHotspotAtSec = Math.max(this.s.nextHotspotAtSec, this.s.timeSurvivedSec + this.hotspotGapSec());
        this.s.hud.emitHud();
      }
    }

    this.s.activeFix = currentFix;
  }
}
