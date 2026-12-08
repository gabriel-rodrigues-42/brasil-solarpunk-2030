import type { LocalizedText } from '../i18n/translations';

/** Passive items (v4.5): 4 slots, 5 levels each. Each pairs with one weapon for its Lv 5 evolution. */
export type PassiveId = 'cafezinho' | 'bandeira' | 'ima_feira' | 'espirito_mutirao' | 'havaianas' | 'colete';

export interface PassiveDef {
  id: PassiveId;
  icon: string;
  color: string;
  name: LocalizedText;
  description: LocalizedText;
  maxLevel: number;
}

export const MAX_WEAPON_SLOTS = 4;
export const MAX_PASSIVE_SLOTS = 4;

/** Per-level effect sizes; the scene multiplies these into its existing stat fields. */
export const PASSIVE_PER_LEVEL = {
  cafezinho: 0.08, // −8% weapon cooldowns
  bandeira: 0.1, // +10% weapon area
  ima_feira: 0.3, // +30% pickup radius
  espirito_mutirao: 0.15, // +15% Gratitude found
  havaianas: 0.08, // +8% move speed
  colete: 1, // −1 damage per hit
} as const satisfies Record<PassiveId, number>;

export const PASSIVES: PassiveDef[] = [
  {
    id: 'cafezinho',
    icon: '☕',
    color: '#a16207',
    name: { pt: 'Cafezinho', en: 'Cafezinho' },
    description: { pt: '−8% de recarga em todas as armas.', en: '−8% cooldown on every weapon.' },
    maxLevel: 5,
  },
  {
    id: 'bandeira',
    icon: '🚩',
    color: '#16a34a',
    name: { pt: 'Bandeira do Bairro', en: 'Neighborhood Flag' },
    description: { pt: '+10% de área das armas.', en: '+10% weapon area.' },
    maxLevel: 5,
  },
  {
    id: 'ima_feira',
    icon: '🧲',
    color: '#dc2626',
    name: { pt: 'Ímã da Feira', en: 'Street-Market Magnet' },
    description: { pt: '+30% de alcance para coletar XP e Gratidão.', en: '+30% pickup radius for XP and Gratitude.' },
    maxLevel: 5,
  },
  {
    id: 'espirito_mutirao',
    icon: '🤝',
    color: '#f59e0b',
    name: { pt: 'Espírito de Mutirão', en: 'Mutirão Spirit' },
    description: { pt: '+15% de Gratidão encontrada.', en: '+15% Gratitude found.' },
    maxLevel: 5,
  },
  {
    id: 'havaianas',
    icon: '🩴',
    color: '#0ea5e9',
    name: { pt: 'Havaianas Turbo', en: 'Turbo Flip-Flops' },
    description: { pt: '+8% de velocidade de movimento.', en: '+8% move speed.' },
    maxLevel: 5,
  },
  {
    id: 'colete',
    icon: '🦺',
    color: '#f97316',
    name: { pt: 'Colete Comunitário', en: 'Community Vest' },
    description: { pt: '−1 de dano recebido por golpe.', en: '−1 damage taken per hit.' },
    maxLevel: 5,
  },
];

export const PASSIVES_BY_ID = Object.fromEntries(PASSIVES.map((p) => [p.id, p])) as Record<PassiveId, PassiveDef>;
