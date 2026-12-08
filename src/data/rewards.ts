import type { LocalizedText } from '../i18n/translations';
import type { MapId } from './maps';
import { MAX_PASSIVE_SLOTS } from './passives';

/**
 * The mandate ladder's rewards: every first clear makes Gabriel stronger on EVERY map.
 *
 * | Clear | Ally slots | Perk                                   | ✦ to the Proposals shop |
 * | ---   | 2 at start |                                        |                         |
 * | Map 1 | 4          | Every run starts with the revive ready | +150                    |
 * | Map 2 | 6          | 5th item slot (+ Boto & Rede allies)   | +250                    |
 * | Map 3 | 8          | +10% damage (+ Avião-Tanque, Brigadista)| +400                   |
 * | Map 4 | —          | Caneta da Reforma, Mandato Livre, golden outfit | +600           |
 */
export interface RewardChip {
  icon: string;
  text: LocalizedText;
}

export interface MapReward {
  gratitude: number;
  chips: RewardChip[];
}

const ALLY_MAPS: MapId[] = ['goiania', 'river', 'fire'];

export const allyCapFor = (cleared: readonly string[]) => 2 + 2 * ALLY_MAPS.filter((m) => cleared.includes(m)).length;
export const passiveSlotsFor = (cleared: readonly string[]) => MAX_PASSIVE_SLOTS + (cleared.includes('river') ? 1 : 0);
export const damageBonusFor = (cleared: readonly string[]) => (cleared.includes('fire') ? 1.1 : 1);
export const startsWithRevive = (cleared: readonly string[]) => cleared.includes('goiania');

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
};
