import type { LocalizedText } from '../i18n/translations';
import type { MapId } from './mapIds';
import type { WeaponId } from './weapons';
import { MAX_PASSIVE_SLOTS } from './passives';

/**
 * The 8-map mandate ladder rewards: every first clear permanently strengthens Gabriel on EVERY map.
 */
export interface RewardChip {
  icon: string;
  text: LocalizedText;
}

export interface MapReward {
  gratitude: number;
  chips: RewardChip[];
}

const ALLY_MAPS: MapId[] = ['goiania', 'river', 'fire', 'caatinga'];

export const allyCapFor = (cleared: readonly string[]) => 2 + 2 * ALLY_MAPS.filter((m) => cleared.includes(m)).length;
export const passiveSlotsFor = (cleared: readonly string[]) =>
  MAX_PASSIVE_SLOTS + (cleared.includes('river') ? 1 : 0) + (cleared.includes('pantanal') ? 1 : 0);
export const damageBonusFor = (cleared: readonly string[]) =>
  1 +
  (cleared.includes('fire') ? 0.1 : 0) +
  (cleared.includes('atlantica') ? 0.1 : 0) +
  (cleared.includes('araucaria') ? 0.1 : 0);
export const startsWithRevive = (cleared: readonly string[]) => cleared.includes('goiania');

/** Chooseable starting weapons (v7.0 — 8 starters across the 8-chapter campaign). */
export type StarterWeaponId =
  | 'solar_pulse'
  | 'transparency_beam'
  | 'dumont_blades'
  | 'ciclovia_solar'
  | 'catavento_cerrado'
  | 'rede_mangue'
  | 'escudo_prisma'
  | 'coro_popular';

export interface StarterWeaponDef {
  id: StarterWeaponId;
  shortName: LocalizedText;
  /** Map whose clear unlocks starting with this weapon; null = always available. */
  unlockedBy: MapId | null;
}

export const STARTER_WEAPONS: readonly StarterWeaponDef[] = [
  { id: 'solar_pulse', shortName: { pt: 'Pulso Solar', en: 'Solar Pulse' }, unlockedBy: null },
  { id: 'transparency_beam', shortName: { pt: 'Transparência', en: 'Transp. Beam' }, unlockedBy: 'goiania' },
  { id: 'dumont_blades', shortName: { pt: 'Drones Dumont', en: 'Dumont Drones' }, unlockedBy: 'river' },
  { id: 'ciclovia_solar', shortName: { pt: 'Ciclovia Solar', en: 'Solar Bike' }, unlockedBy: 'fire' },
  { id: 'catavento_cerrado', shortName: { pt: 'Cata-Vento', en: 'Pinwheel' }, unlockedBy: 'congress' },
  { id: 'rede_mangue', shortName: { pt: 'Rede Mangue', en: 'Snare Net' }, unlockedBy: 'caatinga' },
  { id: 'escudo_prisma', shortName: { pt: 'Prisma Cívico', en: 'Civic Prism' }, unlockedBy: 'pantanal' },
  { id: 'coro_popular', shortName: { pt: 'Tambor Mutirão', en: 'Drumbeat' }, unlockedBy: 'atlantica' },
];

export const isStarterWeaponId = (id: unknown): id is StarterWeaponId =>
  typeof id === 'string' && STARTER_WEAPONS.some((s) => s.id === id);

export function isStarterWeaponUnlocked(id: StarterWeaponId, cleared: readonly string[]): boolean {
  const def = STARTER_WEAPONS.find((s) => s.id === id);
  return Boolean(def && (def.unlockedBy === null || cleared.includes(def.unlockedBy)));
}

export function resolveStarterWeapon(id: unknown, cleared: readonly string[]): StarterWeaponId {
  return isStarterWeaponId(id) && isStarterWeaponUnlocked(id, cleared) ? id : 'solar_pulse';
}

export const STARTER_WEAPON_IDS: readonly WeaponId[] = STARTER_WEAPONS.map((s) => s.id);

export const MAP_REWARDS: Record<MapId, MapReward> = {
  goiania: {
    gratitude: 150,
    chips: [
      { icon: '🤝', text: { pt: '+2 aliados (até 4)', en: '+2 allies (up to 4)' } },
      { icon: '✊', text: { pt: 'Reviver pronto em toda partida', en: 'Revive ready every run' } },
      { icon: '✦', text: { pt: '+150 Gratidão', en: '+150 Gratitude' } },
    ],
  },
  river: {
    gratitude: 250,
    chips: [
      { icon: '🤝', text: { pt: '+2 aliados (até 6)', en: '+2 allies (up to 6)' } },
      { icon: '🎒', text: { pt: '5º espaço de item', en: '5th item slot' } },
      { icon: '🐬', text: { pt: 'Aliados Boto & Rede', en: 'Dolphin & Net allies' } },
      { icon: '✦', text: { pt: '+250 Gratidão', en: '+250 Gratitude' } },
    ],
  },
  fire: {
    gratitude: 400,
    chips: [
      { icon: '🤝', text: { pt: '+2 aliados (até 8)', en: '+2 allies (up to 8)' } },
      { icon: '⚔️', text: { pt: '+10% de dano', en: '+10% damage' } },
      { icon: '✈️', text: { pt: 'Avião-Tanque & Brigadista', en: 'Water Bomber & Brigadista' } },
      { icon: '✦', text: { pt: '+400 Gratidão', en: '+400 Gratitude' } },
    ],
  },
  congress: {
    gratitude: 600,
    chips: [
      { icon: '🖋️', text: { pt: 'Caneta da Reforma', en: 'Reform Pen' } },
      { icon: '♾️', text: { pt: 'Mandato Livre (modo sem fim)', en: 'Free Mandate (endless)' } },
      { icon: '🥇', text: { pt: 'Traje Dourado do Mandato', en: 'Golden Mandate Suit' } },
      { icon: '✦', text: { pt: '+600 Gratidão', en: '+600 Gratitude' } },
    ],
  },
  caatinga: {
    gratitude: 700,
    chips: [
      { icon: '🤝', text: { pt: '+2 aliados (até 10)', en: '+2 allies (up to 10)' } },
      { icon: '🌬️', text: { pt: 'Turbina Sertaneja & Eng. Cisternas', en: 'Wind Turbine & Cistern Eng.' } },
      { icon: '✦', text: { pt: '+700 Gratidão', en: '+700 Gratitude' } },
    ],
  },
  pantanal: {
    gratitude: 800,
    chips: [
      { icon: '🎒', text: { pt: '6º espaço de item', en: '6th item slot' } },
      { icon: '🕊️', text: { pt: 'Esquadrão Tuiuiú & Bióloga', en: 'Tuiuiú Swarm & Biologist' } },
      { icon: '✦', text: { pt: '+800 Gratidão', en: '+800 Gratitude' } },
    ],
  },
  atlantica: {
    gratitude: 900,
    chips: [
      { icon: '⚔️', text: { pt: '+10% dano global', en: '+10% global damage' } },
      { icon: '🚊', text: { pt: 'Bonde VLT Solar & Op. Cooperado', en: 'Solar VLT Tram & Co-op Eng.' } },
      { icon: '✦', text: { pt: '+900 Gratidão', en: '+900 Gratitude' } },
    ],
  },
  araucaria: {
    gratitude: 1200,
    chips: [
      { icon: '⚡', text: { pt: 'Arco Hidrossolar & Cientista 2030', en: 'Hydro-Solar Arc & 2030 Scientist' } },
      { icon: '⚔️', text: { pt: '+10% dano final (+30% total)', en: '+10% final damage (+30% total)' } },
      { icon: '✦', text: { pt: '+1200 Gratidão', en: '+1200 Gratitude' } },
    ],
  },
};
