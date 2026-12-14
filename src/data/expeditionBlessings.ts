import type { LocalizedText } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';

export type ExpeditionBlessingId =
  | 'solar_cleave'
  | 'prism_crit'
  | 'civic_flask'
  | 'ole_master'
  | 'ember_haste'
  | 'solar_vanguard';

export interface ExpeditionBlessingDef {
  id: ExpeditionBlessingId;
  name: LocalizedText;
  desc: LocalizedText;
  tag: LocalizedText;
  accentClass: string;
  iconSrc: string;
}

export const EXPEDITION_BLESSINGS: readonly ExpeditionBlessingDef[] = [
  {
    id: 'solar_cleave',
    name: { pt: 'Corte Solar Amplo', en: 'Wide Solar Cleave' },
    desc: {
      pt: '+30% alcance e +20% dano no combo da Manopla Solar.',
      en: '+30% reach and +20% damage on Solar Gauntlet combos.',
    },
    tag: { pt: 'Corte', en: 'Cleave' },
    accentClass: 'bg-amber-200 text-amber-950',
    iconSrc: assetUrl('/assets/expedition/icons/icon_skill_solar_arc.webp'),
  },
  {
    id: 'prism_crit',
    name: { pt: 'Lança Prismática', en: 'Prismatic Lance' },
    desc: {
      pt: '+18% chance de crítico e raios solares perfuram alvos.',
      en: '+18% crit chance and solar bolts pierce targets.',
    },
    tag: { pt: 'Lança', en: 'Lance' },
    accentClass: 'bg-sky-200 text-sky-950',
    iconSrc: assetUrl('/assets/icons/weapon_transparency_beam.webp'),
  },
  {
    id: 'civic_flask',
    name: { pt: 'Impacto do Mutirão', en: 'Mutirão Impact' },
    desc: {
      pt: 'Cura +35% HP e dispara onda de choque ao abater elites.',
      en: 'Heals +35% HP and emits a shockwave when felling elites.',
    },
    tag: { pt: 'Impacto', en: 'Impact' },
    accentClass: 'bg-emerald-200 text-emerald-950',
    iconSrc: assetUrl('/assets/icons/hud_heal.webp'),
  },
  {
    id: 'ole_master',
    name: { pt: 'Mestre do Olé', en: 'Olé Master' },
    desc: {
      pt: 'Esquiva perfeita reduz recarga em 45% e libera contra-ataque.',
      en: 'Perfect dodge cuts cooldown by 45% and triggers a counter pulse.',
    },
    tag: { pt: 'Esquiva', en: 'Dodge' },
    accentClass: 'bg-violet-200 text-violet-950',
    iconSrc: assetUrl('/assets/icons/passive_havaianas.webp'),
  },
  {
    id: 'ember_haste',
    name: { pt: 'Ritmo da Brasa', en: 'Ember Haste' },
    desc: {
      pt: '+22% velocidade de ataque e recarga acelerada das habilidades.',
      en: '+22% attack speed and faster active skill recharge.',
    },
    tag: { pt: 'Ritmo', en: 'Haste' },
    accentClass: 'bg-orange-200 text-orange-950',
    iconSrc: assetUrl('/assets/icons/passive_cafezinho.webp'),
  },
  {
    id: 'solar_vanguard',
    name: { pt: 'Vanguarda Solar', en: 'Solar Vanguard' },
    desc: {
      pt: '+45 HP máximo e escudo cívico absorve o primeiro golpe por sala.',
      en: '+45 Max HP and a civic shield blocks the first hit each room.',
    },
    tag: { pt: 'Defesa', en: 'Defense' },
    accentClass: 'bg-teal-200 text-teal-950',
    iconSrc: assetUrl('/assets/icons/law_civic_shield.webp'),
  },
];

export const EXPEDITION_BLESSINGS_BY_ID: Record<ExpeditionBlessingId, ExpeditionBlessingDef> = Object.fromEntries(
  EXPEDITION_BLESSINGS.map((b) => [b.id, b]),
) as Record<ExpeditionBlessingId, ExpeditionBlessingDef>;

export function pickRandomBlessings(
  owned: ReadonlySet<ExpeditionBlessingId>,
  count = 3,
): ExpeditionBlessingDef[] {
  const unowned = EXPEDITION_BLESSINGS.filter((b) => !owned.has(b.id));
  const pool = unowned.length > 0 ? [...unowned] : [...EXPEDITION_BLESSINGS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}
