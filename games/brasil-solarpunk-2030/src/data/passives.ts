import type { LocalizedText } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';

/** Passive items (v7.0 — 12 total): 4–5 slots, 5 levels each. Each pairs with weapons for Lv 5 evolutions. */
export type PassiveId =
  | 'cafezinho'
  | 'bandeira'
  | 'ima_feira'
  | 'espirito_mutirao'
  | 'havaianas'
  | 'colete'
  // Phase 5 — 6 new Brazilian Solarpunk passives (6 -> 12)
  | 'chapeu_solar'
  | 'terere'
  | 'bussola_cerrado'
  | 'fita_bonfim'
  | 'rede_balanco'
  | 'chimarrao';

export interface PassiveDef {
  id: PassiveId;
  /** Emoji fallback if the WebP emblem fails to load. */
  icon: string;
  /** 96×96 hand-drawn comic emblem WebP (optional; falls back cleanly to emoji icon). */
  iconSrc?: string;
  color: string;
  name: LocalizedText;
  description: LocalizedText;
  maxLevel: number;
}

export const MAX_WEAPON_SLOTS = 4;
export const MAX_PASSIVE_SLOTS = 4;

/** Per-level effect sizes; ProgressionSystem multiplies/adds these into live Arena stats. */
export const PASSIVE_PER_LEVEL = {
  cafezinho: 0.08, // −8% weapon cooldowns
  bandeira: 0.1, // +10% weapon area
  ima_feira: 0.3, // +30% pickup radius
  espirito_mutirao: 0.15, // +15% Gratitude found
  havaianas: 0.08, // +8% move speed
  colete: 1, // −1 damage per hit
  chapeu_solar: 0.09, // +9% weapon damage
  terere: 0.14, // +14% XP gained
  bussola_cerrado: 0.14, // +14% civic fix speed
  fita_bonfim: 0.12, // +12% ally damage
  rede_balanco: 0.6, // +0.6 HP/s regen + +8 Max HP
  chimarrao: 0.08, // −8% dash cooldown + +5% area
} as const satisfies Record<PassiveId, number>;

export const PASSIVES: PassiveDef[] = [
  {
    id: 'cafezinho',
    icon: '☕',
    iconSrc: assetUrl('/assets/icons/passive_cafezinho.webp'),
    color: '#a16207',
    name: { pt: 'Cafezinho', en: 'Cafezinho' },
    description: { pt: '−8% de recarga em todas as armas.', en: '−8% cooldown on every weapon.' },
    maxLevel: 5,
  },
  {
    id: 'bandeira',
    icon: '🚩',
    iconSrc: assetUrl('/assets/icons/passive_bandeira.webp'),
    color: '#16a34a',
    name: { pt: 'Bandeira do Bairro', en: 'Neighborhood Flag' },
    description: { pt: '+10% de área das armas.', en: '+10% weapon area.' },
    maxLevel: 5,
  },
  {
    id: 'ima_feira',
    icon: '🧲',
    iconSrc: assetUrl('/assets/icons/passive_ima_feira.webp'),
    color: '#dc2626',
    name: { pt: 'Ímã da Feira', en: 'Street-Market Magnet' },
    description: { pt: '+30% de alcance para coletar XP e Gratidão.', en: '+30% pickup radius for XP and Gratitude.' },
    maxLevel: 5,
  },
  {
    id: 'espirito_mutirao',
    icon: '🤝',
    iconSrc: assetUrl('/assets/icons/passive_espirito_mutirao.webp'),
    color: '#f59e0b',
    name: { pt: 'Espírito de Mutirão', en: 'Mutirão Spirit' },
    description: { pt: '+15% de Gratidão encontrada.', en: '+15% Gratitude found.' },
    maxLevel: 5,
  },
  {
    id: 'havaianas',
    icon: '🩴',
    iconSrc: assetUrl('/assets/icons/passive_havaianas.webp'),
    color: '#0ea5e9',
    name: { pt: 'Havaianas Turbo', en: 'Turbo Flip-Flops' },
    description: { pt: '+8% de velocidade de movimento.', en: '+8% move speed.' },
    maxLevel: 5,
  },
  {
    id: 'colete',
    icon: '🦺',
    iconSrc: assetUrl('/assets/icons/passive_colete.webp'),
    color: '#f97316',
    name: { pt: 'Colete Comunitário', en: 'Community Vest' },
    description: { pt: '−1 de dano recebido por golpe.', en: '−1 damage taken per hit.' },
    maxLevel: 5,
  },
  // ── Phase 5: 6 new regional Brazilian passives ─────────────────────────────
  {
    id: 'chapeu_solar',
    icon: '🤠',
    color: '#d97706',
    name: { pt: 'Chapéu de Couro Solar', en: 'Solar Sertão Hat' },
    description: { pt: '+9% de dano em todas as armas.', en: '+9% damage on every weapon.' },
    maxLevel: 5,
  },
  {
    id: 'terere',
    icon: '🧉',
    color: '#10b981',
    name: { pt: 'Tereré Gelado', en: 'Chilled Tereré' },
    description: { pt: '+14% de XP coletado por nível.', en: '+14% XP gained per level.' },
    maxLevel: 5,
  },
  {
    id: 'bussola_cerrado',
    icon: '🧭',
    color: '#0284c7',
    name: { pt: 'Bússola de Campo', en: 'Field Compass' },
    description: { pt: '+14% velocidade ao resolver Problemas Cívicos.', en: '+14% faster Civic Fixes.' },
    maxLevel: 5,
  },
  {
    id: 'fita_bonfim',
    icon: '🎗️',
    color: '#ec4899',
    name: { pt: 'Fita do Bonfim', en: 'Bonfim Ribbon' },
    description: { pt: '+12% de dano de todos os aliados.', en: '+12% damage for all allies.' },
    maxLevel: 5,
  },
  {
    id: 'rede_balanco',
    icon: '🌿',
    color: '#14b8a6',
    name: { pt: 'Rede de Descanso', en: 'Veranda Hammock' },
    description: { pt: '+0,6 HP/s de regeneração e +8 Vida Máxima.', en: '+0.6 HP/s regeneration & +8 Max HP.' },
    maxLevel: 5,
  },
  {
    id: 'chimarrao',
    icon: '🍵',
    color: '#65a30d',
    name: { pt: 'Cuia de Chimarrão', en: 'Chimarrão Gourd' },
    description: { pt: '−8% recarga do Dash e +5% área das armas.', en: '−8% Dash cooldown & +5% weapon area.' },
    maxLevel: 5,
  },
];

export const PASSIVES_BY_ID = Object.fromEntries(PASSIVES.map((p) => [p.id, p])) as Record<PassiveId, PassiveDef>;
