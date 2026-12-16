/**
 * Unified, build-validated effect vocabulary `{ trigger, condition, effect, value }` shared by
 * passives, laws, relics, blessings, and gear sets so descriptions can never promise an unimplemented behavior.
 */

export const EFFECT_TRIGGERS = [
  'passive',
  'on_hit',
  'on_crit',
  'on_kill',
  'on_dash',
  'on_ole',
  'on_skill',
  'on_district_clear',
  'on_law_passed',
  'on_heal',
] as const;

export type EffectTrigger = (typeof EFFECT_TRIGGERS)[number];

export const EFFECT_CONDITIONS = [
  'always',
  'target_exposed',
  'target_shielded',
  'target_elite_or_boss',
  'hp_below_50',
  'in_hazard',
  'combo_at_least_1_5',
] as const;

export type EffectCondition = (typeof EFFECT_CONDITIONS)[number];

export const EFFECT_KINDS = [
  'damage_mult',
  'crit_pct',
  'haste_pct',
  'speed_pct',
  'max_hp_flat',
  'armor_flat',
  'heal_pct_max_hp',
  'dash_cd_mult',
  'skill_cd_refund_pct',
  'gratitude_mult',
  'xp_mult',
  'knockback_mult',
  'expose_ms',
  'stun_ms',
  'spawn_shockwave_radius',
  'grant_flask_charge',
] as const;

export type EffectKind = (typeof EFFECT_KINDS)[number];

export interface EffectSpec {
  id?: string;
  trigger: EffectTrigger;
  condition?: EffectCondition;
  effect: EffectKind;
  value: number;
}

export interface EffectEvalContext {
  targetExposed?: boolean;
  targetShielded?: boolean;
  targetEliteOrBoss?: boolean;
  hpRatio?: number;
  inHazard?: boolean;
  comboMult?: number;
}

const VALID_TRIGGERS = new Set<string>(EFFECT_TRIGGERS);
const VALID_CONDITIONS = new Set<string>(EFFECT_CONDITIONS);
const VALID_KINDS = new Set<string>(EFFECT_KINDS);

/** Validates effect definitions at test/build time; returns an array of human-readable errors (empty = valid). */
export function validateEffectSpecs(specs: readonly EffectSpec[]): string[] {
  const errors: string[] = [];
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    const tag = s.id ? `Effect "${s.id}"` : `Effect[${i}]`;
    if (!VALID_TRIGGERS.has(s.trigger)) errors.push(`${tag}: unknown trigger "${String(s.trigger)}"`);
    if (s.condition !== undefined && !VALID_CONDITIONS.has(s.condition)) {
      errors.push(`${tag}: unknown condition "${String(s.condition)}"`);
    }
    if (!VALID_KINDS.has(s.effect)) errors.push(`${tag}: unknown effect kind "${String(s.effect)}"`);
    if (typeof s.value !== 'number' || !Number.isFinite(s.value)) {
      errors.push(`${tag}: non-finite value "${String(s.value)}"`);
    }
  }
  return errors;
}

export function conditionMatches(cond: EffectCondition | undefined, ctx: EffectEvalContext): boolean {
  if (!cond || cond === 'always') return true;
  switch (cond) {
    case 'target_exposed':
      return Boolean(ctx.targetExposed);
    case 'target_shielded':
      return Boolean(ctx.targetShielded);
    case 'target_elite_or_boss':
      return Boolean(ctx.targetEliteOrBoss);
    case 'hp_below_50':
      return (ctx.hpRatio ?? 1) < 0.5;
    case 'in_hazard':
      return Boolean(ctx.inHazard);
    case 'combo_at_least_1_5':
      return (ctx.comboMult ?? 1) >= 1.5;
  }
}

/**
 * Evaluates all matching `EffectSpec`s for a given `trigger` and `ctx`, aggregating numeric values per `EffectKind`.
 */
export function evaluateEffects(
  specs: readonly EffectSpec[],
  trigger: EffectTrigger,
  ctx: EffectEvalContext = {},
): Partial<Record<EffectKind, number>> {
  const out: Partial<Record<EffectKind, number>> = {};
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    if (s.trigger !== trigger) continue;
    if (!conditionMatches(s.condition, ctx)) continue;
    out[s.effect] = (out[s.effect] ?? 0) + s.value;
  }
  return out;
}
