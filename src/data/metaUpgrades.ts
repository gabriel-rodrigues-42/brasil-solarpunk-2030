import type { LocalizedText } from '../i18n/translations';

export type MetaUpgradeId = 'solar_clinic' | 'community_magnet' | 'civic_seed' | 'express_bike';

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  name: LocalizedText;
  description: LocalizedText;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    id: 'solar_clinic',
    name: { pt: 'Posto de Saúde Solar', en: 'Solar Health Clinic' },
    description: { pt: '+15 Vida Máxima inicial por nível.', en: '+15 starting Max HP per level.' },
    maxLevel: 5,
    baseCost: 25,
    costStep: 20,
  },
  {
    id: 'community_magnet',
    name: { pt: 'Rede de Vizinhos', en: 'Neighborhood Network' },
    description: { pt: '+18% alcance de coleta de XP/Gratidão e +8% velocidade de conserto.', en: '+18% pickup magnet & +8% faster civic fixes.' },
    maxLevel: 5,
    baseCost: 25,
    costStep: 20,
  },
  {
    id: 'civic_seed',
    name: { pt: 'Fundo Cívico Inicial', en: 'Civic Seed Fund' },
    description: { pt: 'Comece cada jornada com +10 ✦ de Gratidão por nível.', en: 'Start every run with +10 ✦ Gratitude per level.' },
    maxLevel: 4,
    baseCost: 30,
    costStep: 25,
  },
  {
    id: 'express_bike',
    name: { pt: 'Ciclovia Expressa', en: 'Express Bike Lane' },
    description: { pt: '-10% recarga do Dash e +5% velocidade base por nível.', en: '-10% Dash cooldown & +5% base move speed per level.' },
    maxLevel: 4,
    baseCost: 30,
    costStep: 25,
  },
];

export function getMetaUpgradeCost(def: MetaUpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}
