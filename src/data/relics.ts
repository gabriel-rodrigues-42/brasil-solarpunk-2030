import type { LocalizedText } from '../i18n/translations';

export type RelicId =
  | 'sacola_feira'
  | 'chapeu_palha'
  | 'cafe_coado'
  | 'apito_mutirao'
  | 'moeda_solidaria'
  | 'botas_cerrado'
  | 'chave_oficina'
  | 'lupa_cidada';

export interface RelicEffects {
  magnetBonus?: number;
  armorBonus?: number;
  maxHpBonus?: number;
  fireRateMult?: number;
  fixGratitudeMult?: number;
  enemyGratDropChance?: number;
  moveSpeedMult?: number;
  dashCooldownMult?: number;
  fixSpeedMult?: number;
  xpMult?: number;
  damageMult?: number;
}

export interface RelicDef {
  id: RelicId;
  icon: string;
  accent: string;
  baseCost: number;
  name: LocalizedText;
  shortEffect: LocalizedText;
  flavor: LocalizedText;
  effects: RelicEffects;
}

/** 8 run-only Feira Livre relics: small, stack-free perks bought with Gratitude (✦). */
export const RELICS: RelicDef[] = [
  {
    id: 'sacola_feira',
    icon: '🧺',
    accent: 'bg-amber-200',
    baseCost: 40,
    name: { pt: 'Sacola de Feira', en: 'Market Tote' },
    shortEffect: {
      pt: '+15% alcance do ímã de XP e Gratidão.',
      en: '+15% XP & Gratitude pickup range.',
    },
    flavor: {
      pt: 'Cabe tudo da banca e ainda sobra espaço.',
      en: 'Fits the whole market haul with room to spare.',
    },
    effects: { magnetBonus: 0.15 },
  },
  {
    id: 'chapeu_palha',
    icon: '👒',
    accent: 'bg-yellow-200',
    baseCost: 45,
    name: { pt: 'Chapéu de Palha', en: 'Straw Hat' },
    shortEffect: {
      pt: '+1 armadura (reduz dano recebido) e +15 Vida Máxima.',
      en: '+1 armour (less damage taken) & +15 Max HP.',
    },
    flavor: {
      pt: 'Sombra fresca no sol de meio-dia.',
      en: 'Cool shade under the midday sun.',
    },
    effects: { armorBonus: 1, maxHpBonus: 15 },
  },
  {
    id: 'cafe_coado',
    icon: '☕',
    accent: 'bg-orange-200',
    baseCost: 50,
    name: { pt: 'Café Coado na Hora', en: 'Fresh Pour-Over' },
    shortEffect: {
      pt: '+10% cadência em todas as armas.',
      en: '+10% fire rate on all weapons.',
    },
    flavor: {
      pt: 'Aquele copo quente direto do bule da feira.',
      en: 'A steaming cup straight from the market kettle.',
    },
    effects: { fireRateMult: 1.1 },
  },
  {
    id: 'apito_mutirao',
    icon: '📣',
    accent: 'bg-emerald-200',
    baseCost: 45,
    name: { pt: 'Apito de Mutirão', en: 'Mutirão Whistle' },
    shortEffect: {
      pt: '+15% Gratidão (✦) em Problemas Cívicos.',
      en: '+15% Gratitude (✦) from Civic Fixes.',
    },
    flavor: {
      pt: 'Um assopro e o quarteirão inteiro aparece.',
      en: 'One blow and the whole block shows up.',
    },
    effects: { fixGratitudeMult: 1.15 },
  },
  {
    id: 'moeda_solidaria',
    icon: '🪙',
    accent: 'bg-lime-200',
    baseCost: 55,
    name: { pt: 'Moeda Solidária', en: 'Community Coin' },
    shortEffect: {
      pt: '5% de chance de inimigos derrotados soltarem +3 ✦.',
      en: '5% chance defeated enemies drop +3 ✦.',
    },
    flavor: {
      pt: 'Economia local girando de mão em mão.',
      en: 'Local value circulating hand to hand.',
    },
    effects: { enemyGratDropChance: 0.05 },
  },
  {
    id: 'botas_cerrado',
    icon: '🥾',
    accent: 'bg-sky-200',
    baseCost: 45,
    name: { pt: 'Botas do Cerrado', en: 'Cerrado Boots' },
    shortEffect: {
      pt: '+10% velocidade e −12% recarga do Dash.',
      en: '+10% move speed & −12% Dash cooldown.',
    },
    flavor: {
      pt: 'Feitas pra cruzar avenida e trilha sem cansar.',
      en: 'Built to cross avenues and trails effortlessly.',
    },
    effects: { moveSpeedMult: 1.1, dashCooldownMult: 0.88 },
  },
  {
    id: 'chave_oficina',
    icon: '🔧',
    accent: 'bg-teal-200',
    baseCost: 50,
    name: { pt: 'Chave da Oficina', en: 'Workshop Wrench' },
    shortEffect: {
      pt: '+18% velocidade para resolver Problemas Cívicos.',
      en: '+18% faster Civic Fixes.',
    },
    flavor: {
      pt: 'Aperta qualquer parafuso da cidade em segundos.',
      en: 'Tightens every loose bolt in the city in seconds.',
    },
    effects: { fixSpeedMult: 1.18 },
  },
  {
    id: 'lupa_cidada',
    icon: '🔎',
    accent: 'bg-indigo-200',
    baseCost: 55,
    name: { pt: 'Lupa Cidadã', en: "Citizen's Loupe" },
    shortEffect: {
      pt: '+12% XP coletado e +8% dano das armas.',
      en: '+12% XP gained & +8% weapon damage.',
    },
    flavor: {
      pt: 'Nenhum detalhe passa batido na prestação de contas.',
      en: 'Not a single line item slips past review.',
    },
    effects: { xpMult: 1.12, damageMult: 1.08 },
  },
];

export const RELICS_BY_ID: Record<RelicId, RelicDef> = Object.fromEntries(
  RELICS.map((r) => [r.id, r]),
) as Record<RelicId, RelicDef>;

/** Scales relic cost gently with run time, clamped to 40–80 ✦ and rounded to the nearest 5. */
export function getRelicCost(relic: RelicDef, timeSurvivedSec: number): number {
  const scale = 1 + Math.min(0.45, Math.max(0, timeSurvivedSec) / 480);
  const raw = Math.round((relic.baseCost * scale) / 5) * 5;
  return Math.max(40, Math.min(80, raw));
}
