import { gameBus } from '../../eventBus';
import type { ArsenalEntry, HudSnapshot, RadarPoint, RunSummary } from '../../types';
import { getDistrictIdForPos } from '../../../data/districts';
import { ENEMIES } from '../../../data/enemies';
import { type WeaponId } from '../../../data/weapons';
import {
  WORLD_SIZE,
  HALF_WORLD,
  EXIT_GATE_X,
  EXIT_PORTAL_Y,
  MUTIRAO_COST,
  MUTIRAO_COOLDOWN_MS,
  OVERTIME_SEC,
} from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

/** HUD snapshots and the end-of-run summary. */
export class HudSystem {
  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  buildRunSummary(isVictoryEnd: boolean, dailyFinishedByTime = false): RunSummary {
    const metaGratitudeAwarded = Math.max(5, Math.floor(this.s.gratitudeEarned * 0.1));
    const totalDmg = Math.max(
      1,
      Object.values(this.s.damageBySource).reduce((a, b) => a + (b ?? 0), 0),
    );
    const arsenal: ArsenalEntry[] = (Object.entries(this.s.weaponLevels) as [WeaponId, number][])
      .filter(([, lv]) => lv > 0)
      .map(([weaponId, level]) => {
        const damage = Math.round(this.s.damageBySource[weaponId] ?? 0);
        return {
          weaponId,
          level,
          evolved: this.s.evolvedWeapons.has(weaponId),
          damage,
          pct: Math.round((damage / totalDmg) * 100),
        };
      })
      .sort((a, b) => b.damage - a.damage);
    return {
      arsenal,
      allyDamagePct: Math.round(((this.s.damageBySource.ally ?? 0) / totalDmg) * 100),
      overtimeBank: this.s.overtimeBank,
      score: Math.round(this.s.score),
      timeSurvivedSec: this.s.timeSurvivedSec,
      solarpunkPct: this.s.solarpunkPct,
      lawsPassed: [...this.s.passedLaws],
      problemsFixed: this.s.problemsFixed,
      enemiesDefeated: this.s.enemiesDefeated,
      bossesDefeated: this.s.bossesDefeated,
      gratitudeEarned: this.s.gratitudeEarned,
      metaGratitudeAwarded,
      reachedSolarpunk100: this.s.reachedSolarpunk100,
      isVictoryEnd,
      mapId: this.s.mapDef.id,
      causeOfDeathPt: this.s.lastDamageSourcePt,
      causeOfDeathEn: this.s.lastDamageSourceEn,
      citySlug: this.s.citySlug,
      cityName: this.s.cityName,
      activePacts: [...this.s.activePacts],
      startingWeapon: this.s.startingWeapon,
      reviveUsed: this.s.reviveUsed,
      freeMandate: this.s.freeMandate,
      maxLawsInRun: this.s.progression.getAvailableLaws().length,
      ...(this.s.isDaily
        ? {
            isDaily: true,
            dailyDayKey: this.s.dailyDayKey,
            dailyTwists: [...this.s.dailyTwists],
            dailyFinishedByTime,
            dailyIsPractice: this.s.dailyIsPractice,
          }
        : {}),
    };
  }

  emitHud() {
    const activeBoss = this.s.enemies.find((e) => e.isBoss);
    const radarPoints: RadarPoint[] = this.s.hotspots.map((h) => ({
      nx: h.x / WORLD_SIZE,
      ny: h.y / WORLD_SIZE,
      kind: 'hotspot',
    }));
    for (const e of this.s.enemies) {
      if (e.kind === 'camp')
        radarPoints.push({ nx: e.sprite.x / WORLD_SIZE, ny: e.sprite.y / WORLD_SIZE, kind: 'camp' });
    }
    if (this.s.vote.active) radarPoints.push(...this.s.vote.radarPoints());
    if (activeBoss) {
      radarPoints.push({
        nx: activeBoss.sprite.x / WORLD_SIZE,
        ny: activeBoss.sprite.y / WORLD_SIZE,
        kind: 'boss',
      });
    }
    const eventTarget = this.s.eventSys.getWorldTarget();
    if (eventTarget) {
      radarPoints.push({
        nx: eventTarget.x / WORLD_SIZE,
        ny: eventTarget.y / WORLD_SIZE,
        kind: 'event',
      });
    }
    // Highlight uncollected Mandate Chests on radar so players can grab every treasure before exiting!
    for (const pk of this.s.pickups) {
      if (pk.kind === 'chest') {
        radarPoints.push({
          nx: Math.max(0.02, Math.min(0.98, pk.sprite.x / WORLD_SIZE)),
          ny: Math.max(0.02, Math.min(0.98, pk.sprite.y / WORLD_SIZE)),
          kind: 'chest',
        });
      }
    }
    if (this.s.exitSanctuaryOpen) {
      radarPoints.push({
        nx: EXIT_GATE_X / WORLD_SIZE,
        ny: 0.03,
        kind: 'exit',
      });
    }

    const view = this.s.cameras.main.worldView;
    const margin = 16;
    const isOffScreen = (wx: number, wy: number) =>
      wx < view.x + margin || wx > view.right - margin || wy < view.y + margin || wy > view.bottom - margin;

    let bossEdge: { angle: number } | null = null;
    if (activeBoss && isOffScreen(activeBoss.sprite.x, activeBoss.sprite.y)) {
      bossEdge = { angle: Math.atan2(activeBoss.sprite.y - view.centerY, activeBoss.sprite.x - view.centerX) };
    }
    let eventEdge: { angle: number; kind: 'feira' | 'escolta' } | null = null;
    if (eventTarget && isOffScreen(eventTarget.x, eventTarget.y)) {
      eventEdge = {
        angle: Math.atan2(eventTarget.y - view.centerY, eventTarget.x - view.centerX),
        kind: eventTarget.kind,
      };
    }
    let exitEdge: { angle: number } | null = null;
    if (this.s.exitSanctuaryOpen && isOffScreen(EXIT_GATE_X, EXIT_PORTAL_Y)) {
      exitEdge = { angle: Math.atan2(EXIT_PORTAL_Y - view.centerY, EXIT_GATE_X - view.centerX) };
    }

    const availableLaws = this.s.progression.getAvailableLaws();
    const canPassMoreLaws = availableLaws.some((l) => !this.s.passedLaws.includes(l.id));

    const snapshot: HudSnapshot = {
      meter: {
        label: this.s.mapDef.progressLabel,
        icon: this.s.mapDef.hazard === 'fire' ? 'forest' : this.s.mapDef.hazard === 'vote' ? 'votes' : 'sun',
      },
      hp: Math.ceil(this.s.hp),
      maxHp: this.s.maxHp,
      shieldSec: this.s.shieldSec,
      xp: this.s.xp,
      xpToNext: this.s.xpToNext,
      level: this.s.level,
      gratitude: this.s.gratitude,
      solarpunkPct: this.s.solarpunkPct,
      score: Math.round(this.s.score),
      timeSurvivedSec: this.s.timeSurvivedSec,
      enemiesDefeated: this.s.enemiesDefeated,
      problemsFixed: this.s.problemsFixed,
      alliesCount: this.s.allies.length,
      maxAllies: this.s.maxAllies,
      maxPassives: this.s.maxPassiveSlots,
      activeAllies: this.s.allies.map((a) => a.def.id),
      dashCooldownRatio: 1 - this.s.dashCooldownLeftMs / this.s.dashCooldownMaxMs,
      weapons: { ...this.s.weaponLevels },
      passives: { ...this.s.passiveLevels },
      evolvedWeapons: [...this.s.evolvedWeapons],
      lawsPassed: [...this.s.passedLaws],
      shop: {
        healCost: this.s.progression.getHealCost(),
        allyCost: this.s.progression.getAllyCost(),
        lawCost: this.s.progression.getLawCost(),
        mutiraoCost: MUTIRAO_COST,
        canPassMoreLaws,
        maxAlliesReached: this.s.allies.length >= this.s.maxAllies,
        healUseful: this.s.progression.isHealUseful(),
        healDisabled: this.s.progression.isHealDisabled(),
        mutiraoReady: this.s.mutiraoCooldownLeftMs <= 0 && this.s.gratitude >= MUTIRAO_COST,
        mutiraoCooldownRatio: 1 - this.s.mutiraoCooldownLeftMs / MUTIRAO_COOLDOWN_MS,
      },
      boss: activeBoss
        ? {
            name: activeBoss.bossDef?.name ?? ENEMIES[activeBoss.kind].name,
            subtitle: activeBoss.bossDef?.subtitle ?? null,
            hp: activeBoss.hp,
            maxHp: activeBoss.maxHp,
            lockSecLeft: this.s.bossArenaLock ? Math.max(0, Math.ceil(this.s.bossArenaLock.timerMs / 1000)) : null,
          }
        : null,
      activeFix: this.s.activeFix,
      bannerText: this.s.bannerText,
      vignetteText: this.s.vignetteText,
      alerts: this.s.alerts.map(({ id, icon, text, short }) => ({ id, icon, text, short })),
      news: this.s.newsLog,
      mapId: this.s.mapDef.id,
      cityName: this.s.cityName,
      radar: {
        playerNx: Math.max(0.02, Math.min(0.98, this.s.player.x / WORLD_SIZE)),
        playerNy: Math.max(0.02, Math.min(0.98, this.s.player.y / WORLD_SIZE)),
        points: radarPoints,
      },
      districts: this.s.mapDef.districts.map((d) => ({
        id: d.id,
        name: d.name,
        short: d.shortName,
        fixed: this.s.districtProgress[d.id].fixed,
        target: d.targetFixes,
        completed: this.s.districtProgress[d.id].completed,
      })),
      currentDistrictId: getDistrictIdForPos(this.s.player.x, this.s.player.y, HALF_WORLD),
      phase: this.s.mandate.currentPhase(),
      reviveToken: this.s.reviveToken,
      hintText: this.s.hintText,
      overtime:
        this.s.endlessMode && !this.s.isDaily
          ? {
              secLeft: Math.max(0, Math.ceil(OVERTIME_SEC - (this.s.timeSurvivedSec - this.s.overtimeStartSec))),
              bank: this.s.overtimeBank,
            }
          : null,
      autoUpgrade: this.s.autoUpgrade,
      autoUpgradeToast: this.s.autoUpgradeToast,
      comboMult: this.s.comboMult,
      comboSeq: this.s.comboSeq,
      comboDir: this.s.comboDir,
      bossEdge,
      eventEdge,
      exitEdge,
      exitSanctuaryOpen: this.s.exitSanctuaryOpen,
      activeEvent: this.s.eventSys.getHudState(),
      ownedRelics: [...this.s.ownedRelics],
      maxLawsInRun: availableLaws.length,
      activePacts: [...this.s.activePacts],
      daily: this.s.isDaily
        ? {
            dayKey: this.s.dailyDayKey,
            secLeft: Math.max(0, Math.ceil(this.s.dailyDurationSec - this.s.timeSurvivedSec)),
            twists: [...this.s.dailyTwists],
            isPractice: this.s.dailyIsPractice,
          }
        : null,
      defeatOverlay: this.s.defeatPending?.overlay ?? null,
      revivePrompt: this.s.revivePrompt,
    };

    gameBus.emit('hud:update', snapshot);
  }
}
