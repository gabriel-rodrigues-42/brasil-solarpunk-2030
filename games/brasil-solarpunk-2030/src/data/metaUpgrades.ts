import type { LocalizedText } from '../i18n/translations';
import type { MapId } from './maps';

export type MetaUpgradeId =
  | 'solar_clinic'
  | 'community_magnet'
  | 'civic_seed'
  | 'express_bike'
  | 'free_reroll'
  | 'extra_card'
  | 'starting_ally'
  | 'cheaper_laws';

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  tier: 1 | 2;
  /** Map that must be cleared to unlock this upgrade; omitted for Tier 1. */
  requiresMap?: MapId;
  name: LocalizedText;
  description: LocalizedText;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export const META_UPGRADES: MetaUpgradeDef[] = [
  // Tier 1 — Always open
  {
    id: 'solar_clinic',
    tier: 1,
    name: { pt: 'Posto de Saúde Solar', en: 'Solar Health Clinic' },
    description: { pt: '+15 Vida Máxima inicial por nível.', en: '+15 starting Max HP per level.' },
    maxLevel: 5,
    baseCost: 25,
    costStep: 20,
  },
  {
    id: 'community_magnet',
    tier: 1,
    name: { pt: 'Rede de Vizinhos', en: 'Neighborhood Network' },
    description: {
      pt: '+18% alcance de coleta de XP/Gratidão e +8% velocidade de conserto.',
      en: '+18% pickup magnet & +8% faster civic fixes.',
    },
    maxLevel: 5,
    baseCost: 25,
    costStep: 20,
  },
  {
    id: 'civic_seed',
    tier: 1,
    name: { pt: 'Fundo Cívico Inicial', en: 'Civic Seed Fund' },
    description: {
      pt: 'Comece cada jornada com +10 ✦ de Gratidão por nível.',
      en: 'Start every run with +10 ✦ Gratitude per level.',
    },
    maxLevel: 4,
    baseCost: 30,
    costStep: 25,
  },
  {
    id: 'express_bike',
    tier: 1,
    name: { pt: 'Ciclovia Expressa', en: 'Express Bike Lane' },
    description: {
      pt: '-10% recarga do Dash e +5% velocidade base por nível.',
      en: '-10% Dash cooldown & +5% base move speed per level.',
    },
    maxLevel: 4,
    baseCost: 30,
    costStep: 25,
  },

  // Tier 2 — Unlocks after clearing Map 1 (Prefeitura / goiania)
  {
    id: 'free_reroll',
    tier: 2,
    requiresMap: 'goiania',
    name: { pt: 'Sorteio Extra', en: 'Free Reroll' },
    description: {
      pt: '+1 sorteio grátis por partida ao subir de nível (por nível).',
      en: '+1 free level-up reroll per run (per level).',
    },
    maxLevel: 2,
    baseCost: 120,
    costStep: 130,
  },
  {
    id: 'extra_card',
    tier: 2,
    requiresMap: 'goiania',
    name: { pt: 'Escolha Ampliada', en: 'Extra Card Choice' },
    description: {
      pt: 'Mostra 4 cartas em vez de 3 nos diálogos de subir de nível.',
      en: 'Level-up dialogs show 4 cards instead of 3.',
    },
    maxLevel: 1,
    baseCost: 250,
    costStep: 0,
  },
  {
    id: 'starting_ally',
    tier: 2,
    requiresMap: 'goiania',
    name: { pt: 'Apoio de Largada', en: 'Starting Ally' },
    description: {
      pt: 'Comece cada partida já com 1 aliado ao seu lado (respeita o limite).',
      en: 'Start each run with 1 ally already by your side (respects ally cap).',
    },
    maxLevel: 1,
    baseCost: 300,
    costStep: 0,
  },
  {
    id: 'cheaper_laws',
    tier: 2,
    requiresMap: 'goiania',
    name: { pt: 'Apoio Legislativo', en: 'Legislative Support' },
    description: {
      pt: '-15% no custo de Gratidão para aprovar Leis por nível.',
      en: '-15% Gratitude cost to pass Laws per level.',
    },
    maxLevel: 2,
    baseCost: 150,
    costStep: 200,
  },
];

export const META_UPGRADES_BY_ID: Record<MetaUpgradeId, MetaUpgradeDef> = Object.fromEntries(
  META_UPGRADES.map((u) => [u.id, u]),
) as Record<MetaUpgradeId, MetaUpgradeDef>;

export function isMetaUpgradeUnlocked(def: MetaUpgradeDef, clearedMaps: readonly string[]): boolean {
  return !def.requiresMap || clearedMaps.includes(def.requiresMap);
}

export function getMetaUpgradeCost(def: MetaUpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}
