import { randFloat } from '../../../services/seed';
import { soundEngine } from '../../../services/audio';
import { haptics } from '../../../services/haptics';
import type { ComputedExpeditionStats } from '../../../data/gear';
import type { SharedFxPool } from '../../shared/fxPool';
import type { ExpeditionSkillHud, ExpeditionSkillId, ExpeditionTierIndex } from '../types';
import type { EncounterCallbacks, EncounterSystem, ExpeditionEnemy } from './EncounterSystem';

export type BlessingKey =
  'solar_cleave' | 'prism_crit' | 'civic_flask' | 'ole_master' | 'ember_haste' | 'solar_vanguard';

const SKILL_META: Record<ExpeditionSkillId, { pt: string; en: string; baseCdMs: number }> = {
  solar_arc: { pt: 'Corte Solar', en: 'Solar Arc', baseCdMs: 4000 },
  transparency_lance: { pt: 'Lança Clara', en: 'Clear Lance', baseCdMs: 6000 },
  civic_slam: { pt: 'Impacto Cívico', en: 'Civic Slam', baseCdMs: 9500 },
};

const SKILL_ORDER: ExpeditionSkillId[] = ['solar_arc', 'transparency_lance', 'civic_slam'];

/**
 * Handles Act I Expedition combat:
 * - Auto-basic Solar Strike whenever an enemy is within 155 px (frees thumbs for dodging!)
 * - 3 Active Skills (Solar Arc cleave, Transparency Lance shield-pierce, Civic Slam stun + heal)
 */
export class CombatSystem {
  private basicCdMs = 0;
  private comboStep: 0 | 1 | 2 = 0;
  private comboResetMs = 0;
  private skillCds: Record<ExpeditionSkillId, number> = {
    solar_arc: 0,
    transparency_lance: 0,
    civic_slam: 0,
  };

  reset(): void {
    this.basicCdMs = 0;
    this.comboStep = 0;
    this.comboResetMs = 0;
    this.skillCds = { solar_arc: 0, transparency_lance: 0, civic_slam: 0 };
  }

  refundCooldowns(fraction: number): void {
    for (const id of SKILL_ORDER) {
      this.skillCds[id] = Math.max(0, this.skillCds[id] - SKILL_META[id].baseCdMs * fraction);
    }
  }

  getSkillHud(hastePct: number, _blessings?: ReadonlySet<string>): ExpeditionSkillHud[] {
    const hasteMult = 1 / (1 + Math.max(0, hastePct) / 100);
    return SKILL_ORDER.map((id) => {
      const max = Math.round(SKILL_META[id].baseCdMs * hasteMult);
      const left = Math.max(0, this.skillCds[id]);
      return {
        id,
        name: { pt: SKILL_META[id].pt, en: SKILL_META[id].en },
        cooldownLeftMs: left,
        cooldownMaxMs: max,
        ready: left <= 0,
      };
    });
  }

  private rollCrit(base: number, critPct: number): { dmg: number; isCrit: boolean } {
    const isCrit = randFloat(0, 100) < critPct;
    return { dmg: isCrit ? Math.round(base * 1.65) : Math.round(base), isCrit };
  }

  tickCooldowns(dtMs: number): void {
    for (const id of SKILL_ORDER) {
      if (this.skillCds[id] > 0) this.skillCds[id] = Math.max(0, this.skillCds[id] - dtMs);
    }
    if (this.basicCdMs > 0) {
      this.basicCdMs = Math.max(0, this.basicCdMs - dtMs);
    }
    if (this.comboResetMs > 0) {
      this.comboResetMs = Math.max(0, this.comboResetMs - dtMs);
      if (this.comboResetMs <= 0) this.comboStep = 0;
    }
  }

  /** Preserves the active 3-hit basic combo chain across a Dash so aggressive weaving pays off! */
  extendComboWindow(): void {
    if (this.comboStep > 0) this.comboResetMs = Math.max(this.comboResetMs, 1100);
  }

  updateAutoBasic(
    _dtMs: number,
    activeTier: ExpeditionTierIndex,
    px: number,
    py: number,
    stats: ComputedExpeditionStats,
    encounters: EncounterSystem,
    fx: SharedFxPool,
    callbacks: EncounterCallbacks,
    onCastPose: (flipLeft: boolean) => void,
  ): void {
    if (this.basicCdMs > 0) {
      return;
    }

    const target = encounters.findNearestInTier(activeTier, px, py, 165);
    if (!target) return;

    // 3-hit rhythmic basic attack chain: 80% -> 95% -> 155% wide Finisher with heavy stagger!
    const step = this.comboStep;
    this.comboStep = ((step + 1) % 3) as 0 | 1 | 2;
    this.comboResetMs = 1550;

    const hasteMult = 1 / (1 + Math.max(0, stats.hastePct) / 100);
    const baseStepCd = step === 2 ? 580 : step === 1 ? 440 : 480;
    this.basicCdMs = Math.round(baseStepCd * hasteMult);

    const finisherBonus = stats.finisherMult ?? 1;
    const staggerBonus = stats.staggerMult ?? 1;
    const dmgMult = step === 2 ? 1.55 * finisherBonus : step === 1 ? 0.95 : 0.8;
    const slashRad = step === 2 ? 136 : step === 1 ? 106 : 94;
    const slashSpread = step === 2 ? Math.PI * 0.92 : step === 1 ? Math.PI * 0.68 : Math.PI * 0.56;
    const slashColor = step === 2 ? 0xfacc15 : step === 1 ? 0x6ee7b7 : 0x34d399;
    const slashWidth = step === 2 ? 16 : step === 1 ? 11 : 9;
    const staggerGain = Math.round((step === 2 ? 24 : step === 1 ? 12 : 9) * staggerBonus);
    const knockPower = step === 2 ? 220 : 135;

    const ang = Math.atan2(target.y - py, target.x - px);
    const flipLeft = target.x < px;
    const gx = px + (flipLeft ? -18 : 18);
    const gy = py - 24;
    onCastPose(flipLeft);
    fx.spawnSlashArc(gx, gy, ang, slashRad, slashSpread, slashColor, slashWidth, step === 2 ? 225 : 170);
    if (step === 2) {
      fx.spawnRing(px, py, 108, 0xfde047, 190);
      soundEngine.playExplosion();
    } else {
      soundEngine.playShot();
    }

    // Hit all enemies inside the combo cleave arc
    const hitRange = step === 2 ? 205 : 170;
    const halfArc = step === 2 ? Math.PI * 0.56 : Math.PI * 0.42;
    for (const e of [...encounters.enemies]) {
      if (e.tierIndex !== activeTier || e.hp <= 0) continue;
      const dx = e.x - px;
      const dy = e.y - py;
      const d = Math.hypot(dx, dy);
      if (d > hitRange + e.radius) continue;
      let diff = Math.atan2(dy, dx) - ang;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > halfArc && e !== target) continue;

      const { dmg, isCrit } = this.rollCrit(stats.atk * dmgMult, stats.critPct + (step === 2 ? 10 : 0));
      const dealt = encounters.damageEnemy(
        e,
        dmg,
        {
          knockX: Math.cos(ang) * knockPower,
          knockY: Math.sin(ang) * knockPower,
          stagger: staggerGain,
          attackerX: px,
          attackerY: py,
        },
        callbacks,
      );
      if (dealt > 0) {
        fx.spawnText(
          e.x + randFloat(-10, 10),
          e.y - 34,
          isCrit || step === 2 ? `${dealt}!` : `${dealt}`,
          step === 2 || isCrit ? '#fde047' : '#ffffff',
          step === 2 ? 22 : isCrit ? 20 : 15,
        );
        fx.spawnSparks(
          e.x,
          e.y - 12,
          step === 2 || isCrit ? 0xfde047 : 0x34d399,
          step === 2 ? 8 : isCrit ? 7 : 4,
          150,
          ang,
        );
      }
    }
  }

  triggerSkill(
    skillId: ExpeditionSkillId,
    activeTier: ExpeditionTierIndex,
    px: number,
    py: number,
    aimX: number,
    aimY: number,
    stats: ComputedExpeditionStats,
    encounters: EncounterSystem,
    fx: SharedFxPool,
    callbacks: EncounterCallbacks,
    onSkillFeedback: (opts: {
      healPct?: number;
      hitStopMs?: number;
      shake?: number;
      flipLeft: boolean;
      grantFlaskCharge?: boolean;
    }) => void,
    blessings?: ReadonlySet<string>,
    pointerAim?: { x: number; y: number } | null,
  ): boolean {
    if (this.skillCds[skillId] > 0) return false;
    const hasteMult = 1 / (1 + Math.max(0, stats.hastePct) / 100);
    this.skillCds[skillId] = Math.round(SKILL_META[skillId].baseCdMs * hasteMult);

    let ang: number;
    if (pointerAim) {
      ang = Math.atan2(pointerAim.y - py, pointerAim.x - px);
    } else {
      const nearest = encounters.findNearestInTier(activeTier, px, py, 440);
      ang = nearest ? Math.atan2(nearest.y - py, nearest.x - px) : Math.atan2(aimY, aimX);
    }
    const flipLeft = Math.cos(ang) < 0;
    const gauntletX = px + (flipLeft ? -20 : 20);
    const gauntletY = py - 34;

    const staggerBonus = stats.staggerMult ?? 1;
    if (skillId === 'solar_arc') {
      const hasSolarCleave = Boolean(blessings?.has('solar_cleave'));
      const arcVfxRadius = hasSolarCleave ? 205 : 152;
      const arcHitRadius = hasSolarCleave ? 226 : 168;
      const arcDmgMult = hasSolarCleave ? 2.34 : 1.95;

      fx.spawnSlashArc(gauntletX, gauntletY + 8, ang, arcVfxRadius, Math.PI * 0.92, 0xfacc15, 18, 250);
      fx.spawnRing(px, py, hasSolarCleave ? 190 : 140, 0xfde047, 220);
      soundEngine.playExplosion();
      haptics.trigger('crit');

      let hits = 0;
      for (const e of [...encounters.enemies]) {
        if (e.tierIndex !== activeTier || e.hp <= 0) continue;
        const dx = e.x - px;
        const dy = e.y - py;
        const d = Math.hypot(dx, dy);
        if (d > arcHitRadius + e.radius) continue;
        let diff = Math.atan2(dy, dx) - ang;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > Math.PI * 0.52) continue;

        const { dmg, isCrit } = this.rollCrit(stats.atk * arcDmgMult, stats.critPct + 12);
        const dealt = encounters.damageEnemy(
          e,
          dmg,
          {
            knockX: Math.cos(ang) * 280,
            knockY: Math.sin(ang) * 280,
            stagger: Math.round(32 * staggerBonus),
            attackerX: px,
            attackerY: py,
          },
          callbacks,
        );
        if (dealt > 0) {
          hits += 1;
          fx.spawnText(e.x, e.y - 40, isCrit ? `${dealt}!` : `${dealt}`, '#fde047', isCrit ? 24 : 19);
          fx.spawnSparks(e.x, e.y - 12, 0xfacc15, 9, 185, ang);
        }
      }
      onSkillFeedback({ hitStopMs: hits > 0 ? 42 : 0, shake: hits > 0 ? 0.006 : 0, flipLeft });
      return true;
    }

    if (skillId === 'transparency_lance') {
      const hasPrismCrit = Boolean(blessings?.has('prism_crit'));
      const lanceDmgMult = hasPrismCrit ? 2.48 : 2.15;
      const lanceCritBonus = hasPrismCrit ? 35 : 10;

      const len = 340;
      const ex = gauntletX + Math.cos(ang) * len;
      const ey = gauntletY + Math.sin(ang) * len;
      fx.spawnBeam(gauntletX, gauntletY, ex, ey, 0x38bdf8, 22, 300);
      soundEngine.playLanceBeam();
      haptics.trigger('dash');

      let hits = 0;
      const cos = Math.cos(-ang);
      const sin = Math.sin(-ang);
      for (const e of [...encounters.enemies]) {
        if (e.tierIndex !== activeTier || e.hp <= 0) continue;
        const dx = e.x - px;
        const dy = e.y - py;
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        if (lx < -12 || lx > len + e.radius || Math.abs(ly) > 36 + e.radius) continue;

        const { dmg, isCrit } = this.rollCrit(stats.atk * lanceDmgMult, stats.critPct + lanceCritBonus);
        const dealt = encounters.damageEnemy(
          e,
          dmg,
          {
            pierceShield: true,
            exposeMs: 4500,
            stagger: Math.round(38 * staggerBonus),
            attackerX: px,
            attackerY: py,
            knockX: Math.cos(ang) * 160,
            knockY: Math.sin(ang) * 160,
          },
          callbacks,
        );
        if (dealt > 0) {
          hits += 1;
          fx.spawnText(e.x, e.y - 44, `${dealt}${isCrit ? '!' : ''}`, '#38bdf8', isCrit ? 24 : 19);
          fx.spawnText(e.x, e.y - 64, 'EXPOSED +30%', '#bae6fd', 12, -32, 850);
          fx.spawnSparks(e.x, e.y - 12, 0x38bdf8, 10, 195, ang);
        }
      }
      onSkillFeedback({ hitStopMs: hits > 0 ? 36 : 0, shake: hits > 0 ? 0.005 : 0, flipLeft });
      return true;
    }

    // civic_slam: 360° stun shockwave + telegraph interrupt + 12% Max HP heal
    const hasCivicFlask = Boolean(blessings?.has('civic_flask'));
    const slamRadius = hasCivicFlask ? 230 : 185;

    fx.spawnDecal(px, py + 8, slamRadius * 0.62, 0x10b981, 1800, 0.22);
    fx.spawnRing(px, py, slamRadius, 0x34d399, 360);
    fx.spawnRing(px, py, hasCivicFlask ? 155 : 125, 0xfacc15, 260);
    fx.spawnSparks(px, py, 0xfde047, 14, 210);
    soundEngine.playCivicSlam();
    haptics.trigger('law');

    let hits = 0;
    for (const e of [...encounters.enemies]) {
      if (e.tierIndex !== activeTier || e.hp <= 0) continue;
      const dx = e.x - px;
      const dy = e.y - py;
      const d = Math.hypot(dx, dy);
      if (d > slamRadius + e.radius) continue;
      const nx = d > 0.1 ? dx / d : 1;
      const ny = d > 0.1 ? dy / d : 0;

      const { dmg, isCrit } = this.rollCrit(stats.atk * 2.4, stats.critPct + 15);
      const dealt = encounters.damageEnemy(
        e,
        dmg,
        {
          pierceShield: true,
          stunMs: 1350,
          stagger: Math.round(55 * staggerBonus),
          attackerX: px,
          attackerY: py,
          knockX: nx * 310,
          knockY: ny * 310,
        },
        callbacks,
      );
      if (dealt > 0) {
        hits += 1;
        fx.spawnText(e.x, e.y - 44, `${dealt}!`, '#4ade80', isCrit ? 25 : 20);
        if (!e.isLieutenant) {
          fx.spawnText(e.x, e.y - 66, 'STUN!', '#fde047', 13, -30, 800);
        }
      }
    }
    onSkillFeedback({
      healPct: 0.12,
      hitStopMs: hits > 0 ? 55 : 0,
      shake: hits > 0 ? 0.0085 : 0,
      flipLeft,
      ...(hasCivicFlask ? { grantFlaskCharge: true } : {}),
    });
    return true;
  }

  /** Helper so ExpeditionScene knows if any enemy is close enough to show auto-attack ring. */
  hasTargetInRange(
    activeTier: ExpeditionTierIndex,
    px: number,
    py: number,
    encounters: EncounterSystem,
  ): ExpeditionEnemy | null {
    return encounters.findNearestInTier(activeTier, px, py, 165);
  }
}
