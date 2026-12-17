import type { LocalizedText } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';
import { rand } from '../services/seed';

export type ExpeditionBlessingId =
  | 'solar_cleave'
  | 'prism_crit'
  | 'civic_flask'
  | 'ole_master'
  | 'ember_haste'
  | 'solar_vanguard'
  // Phase 5 — 14 new Expedition Blessings (6 -> 20)
  | 'finisher_fury'
  | 'stagger_breaker'
  | 'wind_runner'
  | 'iron_mutirao'
  | 'shard_magnet'
  | 'sun_parry'
  | 'lance_overload'
  | 'slam_sanctuary'
  | 'cerrado_bloom'
  | 'river_flow'
  | 'sertanejo_grit'
  | 'pantanal_sight'
  | 'atlantic_surge'
  | 'summit_resonance';

export interface ExpeditionBlessingDef {
  id: ExpeditionBlessingId;
  name: LocalizedText;
  desc: LocalizedText;
  tag: LocalizedText;
  accentClass: string;
  iconSrc: string;
  /** Numeric stat modifiers applied automatically in ExpeditionScene / CombatSystem. */
  stats?: {
    atkPct?: number;
    maxHpBonus?: number;
    armorBonus?: number;
    critPct?: number;
    hastePct?: number;
    speedPct?: number;
    gatherPct?: number;
    staggerMult?: number;
    finisherMult?: number;
  };
}

export const EXPEDITION_BLESSINGS: readonly ExpeditionBlessingDef[] = [
  {
    id: 'solar_cleave',
    name: { pt: 'Corte Solar Amplo', en: 'Wide Solar Cleave' },
    desc: {
      pt: '+30% alcance e +20% dano no Corte Solar e combo da Manopla.',
      en: '+30% reach and +20% damage on Solar Arc & Gauntlet combos.',
    },
    tag: { pt: 'Corte', en: 'Cleave' },
    accentClass: 'bg-amber-200 text-amber-950',
    iconSrc: assetUrl('/assets/expedition/icons/icon_skill_solar_arc.webp'),
    stats: { atkPct: 12 },
  },
  {
    id: 'prism_crit',
    name: { pt: 'Lança Prismática', en: 'Prismatic Lance' },
    desc: {
      pt: '+18% chance de crítico e Lança Clara causa dano perfurante ampliado.',
      en: '+18% crit chance and Clear Lance deals amplified piercing damage.',
    },
    tag: { pt: 'Lança', en: 'Lance' },
    accentClass: 'bg-sky-200 text-sky-950',
    iconSrc: assetUrl('/assets/icons/weapon_transparency_beam.webp'),
    stats: { critPct: 18 },
  },
  {
    id: 'civic_flask',
    name: { pt: 'Impacto do Mutirão', en: 'Mutirão Impact' },
    desc: {
      pt: 'Impacto Cívico mais amplo, recarrega Cantil e cura ao abater elites.',
      en: 'Wider Civic Slam, refills Flask and heals when felling elites.',
    },
    tag: { pt: 'Impacto', en: 'Impact' },
    accentClass: 'bg-emerald-200 text-emerald-950',
    iconSrc: assetUrl('/assets/icons/hud_heal.webp'),
  },
  {
    id: 'ole_master',
    name: { pt: 'Mestre do Olé', en: 'Olé Master' },
    desc: {
      pt: 'Esquiva perfeita reduz recargas em 45% e libera pulso contra-ataque.',
      en: 'Perfect dodge cuts cooldowns by 45% and triggers a counter pulse.',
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
    stats: { hastePct: 22 },
  },
  {
    id: 'solar_vanguard',
    name: { pt: 'Vanguarda Solar', en: 'Solar Vanguard' },
    desc: {
      pt: '+45 HP máximo e escudo cívico absorve o primeiro golpe por terraço.',
      en: '+45 Max HP and a civic shield blocks the first hit each terrace.',
    },
    tag: { pt: 'Defesa', en: 'Defense' },
    accentClass: 'bg-teal-200 text-teal-950',
    iconSrc: assetUrl('/assets/icons/law_civic_shield.webp'),
    stats: { maxHpBonus: 45 },
  },
  // ── Phase 5: 14 new blessings ──────────────────────────────────────────────
  {
    id: 'finisher_fury',
    name: { pt: 'Golpe do Terceiro Tempo', en: 'Third-Beat Finisher' },
    desc: {
      pt: '+45% dano no 3º golpe do combo básico e +8% ATK geral.',
      en: '+45% damage on the 3rd basic combo finisher & +8% ATK.',
    },
    tag: { pt: 'Combo', en: 'Combo' },
    accentClass: 'bg-yellow-200 text-yellow-950',
    iconSrc: assetUrl('/assets/icons/weapon_solar_pulse.webp'),
    stats: { atkPct: 8, finisherMult: 1.45 },
  },
  {
    id: 'stagger_breaker',
    name: { pt: 'Quebra-Blindagem', en: 'Guard Breaker' },
    desc: {
      pt: '+55% Pressão de Atordoamento contra Elites e Tenentes.',
      en: '+55% Pressure/Stagger buildup against Elites & Lieutenants.',
    },
    tag: { pt: 'Pressão', en: 'Stagger' },
    accentClass: 'bg-rose-200 text-rose-950',
    iconSrc: assetUrl('/assets/icons/weapon_civic_nova.webp'),
    stats: { staggerMult: 1.55, atkPct: 6 },
  },
  {
    id: 'wind_runner',
    name: { pt: 'Passada dos Ventos', en: 'Tailwind Stride' },
    desc: {
      pt: '+18% velocidade de movimento e +10% aceleração de habilidades.',
      en: '+18% move speed and +10% skill haste.',
    },
    tag: { pt: 'Agilidade', en: 'Agility' },
    accentClass: 'bg-cyan-200 text-cyan-950',
    iconSrc: assetUrl('/assets/icons/passive_havaianas.webp'),
    stats: { speedPct: 18, hastePct: 10 },
  },
  {
    id: 'iron_mutirao',
    name: { pt: 'Muralha do Mutirão', en: 'Mutirão Bulwark' },
    desc: { pt: '+6 Armadura e +35 Vida Máxima instantânea.', en: '+6 Armor and +35 instant Max HP.' },
    tag: { pt: 'Blindagem', en: 'Armor' },
    accentClass: 'bg-emerald-200 text-emerald-950',
    iconSrc: assetUrl('/assets/icons/passive_colete.webp'),
    stats: { armorBonus: 6, maxHpBonus: 35 },
  },
  {
    id: 'shard_magnet',
    name: { pt: 'Colheita Solar', en: 'Solar Harvest' },
    desc: {
      pt: '+45% Fragmentos Solares em baús e nós de coleta + +10% ATK.',
      en: '+45% Solar Shards from chests and nodes + +10% ATK.',
    },
    tag: { pt: 'Coleta', en: 'Gather' },
    accentClass: 'bg-amber-200 text-amber-950',
    iconSrc: assetUrl('/assets/icons/passive_ima_feira.webp'),
    stats: { gatherPct: 45, atkPct: 10 },
  },
  {
    id: 'sun_parry',
    name: { pt: 'Reflexo Solar', en: 'Solar Reflex' },
    desc: { pt: '+14% crítico, +12% aceleração e +4 Armadura.', en: '+14% crit, +12% haste and +4 Armor.' },
    tag: { pt: 'Precisão', en: 'Precision' },
    accentClass: 'bg-yellow-200 text-yellow-950',
    iconSrc: assetUrl('/assets/icons/weapon_dumont_blades.webp'),
    stats: { critPct: 14, hastePct: 12, armorBonus: 4 },
  },
  {
    id: 'lance_overload',
    name: { pt: 'Sobrecarga Fotônica', en: 'Photonic Overload' },
    desc: { pt: '+20% ATK e +30% Pressão nas habilidades ativas.', en: '+20% ATK and +30% Stagger on active skills.' },
    tag: { pt: 'Poder', en: 'Power' },
    accentClass: 'bg-sky-200 text-sky-950',
    iconSrc: assetUrl('/assets/icons/weapon_photovoltaic_cannon.webp'),
    stats: { atkPct: 20, staggerMult: 1.3 },
  },
  {
    id: 'slam_sanctuary',
    name: { pt: 'Santuário da Praça', en: 'Plaza Sanctuary' },
    desc: {
      pt: '+55 Vida Máxima e cura +30% HP imediatamente ao escolher.',
      en: '+55 Max HP and immediately heals +30% HP on pickup.',
    },
    tag: { pt: 'Cura', en: 'Heal' },
    accentClass: 'bg-lime-200 text-lime-950',
    iconSrc: assetUrl('/assets/icons/law_sponge_city.webp'),
    stats: { maxHpBonus: 55 },
  },
  {
    id: 'cerrado_bloom',
    name: { pt: 'Florada do Cerrado', en: 'Cerrado Bloom' },
    desc: {
      pt: '+14% ATK, +10% velocidade e +25% Fragmentos coletados.',
      en: '+14% ATK, +10% speed and +25% Shards gathered.',
    },
    tag: { pt: 'Cerrado', en: 'Cerrado' },
    accentClass: 'bg-amber-200 text-amber-950',
    iconSrc: assetUrl('/assets/icons/weapon_seed_bomb.webp'),
    stats: { atkPct: 14, speedPct: 10, gatherPct: 25 },
  },
  {
    id: 'river_flow',
    name: { pt: 'Fluxo do Igarapé', en: 'Creek Current' },
    desc: { pt: '+18% aceleração de habilidades e +14% velocidade.', en: '+18% skill haste and +14% move speed.' },
    tag: { pt: 'Corrente', en: 'Flow' },
    accentClass: 'bg-teal-200 text-teal-950',
    iconSrc: assetUrl('/assets/icons/law_drenagem_urbana.webp'),
    stats: { hastePct: 18, speedPct: 14 },
  },
  {
    id: 'sertanejo_grit',
    name: { pt: 'Firmeza do Sertão', en: 'Sertão Resilience' },
    desc: { pt: '+40 Vida Máxima, +5 Armadura e +12% ATK.', en: '+40 Max HP, +5 Armor and +12% ATK.' },
    tag: { pt: 'Sertão', en: 'Sertão' },
    accentClass: 'bg-orange-200 text-orange-950',
    iconSrc: assetUrl('/assets/icons/law_green_street.webp'),
    stats: { maxHpBonus: 40, armorBonus: 5, atkPct: 12 },
  },
  {
    id: 'pantanal_sight',
    name: { pt: 'Olhar de Tuiuiú', en: 'Jabiru Sight' },
    desc: {
      pt: '+22% chance de crítico e +20% dano no golpe final.',
      en: '+22% crit chance and +20% combo finisher damage.',
    },
    tag: { pt: 'Crítico', en: 'Crit' },
    accentClass: 'bg-cyan-200 text-cyan-950',
    iconSrc: assetUrl('/assets/icons/law_transparencia_ativa.webp'),
    stats: { critPct: 22, finisherMult: 1.2 },
  },
  {
    id: 'atlantic_surge',
    name: { pt: 'Impulso Atlântico', en: 'Atlantic Surge' },
    desc: { pt: '+16% velocidade, +16% ATK e +10% aceleração.', en: '+16% speed, +16% ATK and +10% haste.' },
    tag: { pt: 'Atlântica', en: 'Atlantic' },
    accentClass: 'bg-emerald-200 text-emerald-950',
    iconSrc: assetUrl('/assets/icons/law_metro_mobility.webp'),
    stats: { speedPct: 16, atkPct: 16, hastePct: 10 },
  },
  {
    id: 'summit_resonance',
    name: { pt: 'Ressonância 2030', en: '2030 Resonance' },
    desc: {
      pt: '+15% ATK, +12% crítico, +12% aceleração e +25 HP.',
      en: '+15% ATK, +12% crit, +12% haste and +25 HP.',
    },
    tag: { pt: 'Cúpula', en: 'Summit' },
    accentClass: 'bg-violet-200 text-violet-950',
    iconSrc: assetUrl('/assets/icons/law_open_budget.webp'),
    stats: { atkPct: 15, critPct: 12, hastePct: 12, maxHpBonus: 25 },
  },
];

export const EXPEDITION_BLESSINGS_BY_ID: Record<ExpeditionBlessingId, ExpeditionBlessingDef> = Object.fromEntries(
  EXPEDITION_BLESSINGS.map((b) => [b.id, b]),
) as Record<ExpeditionBlessingId, ExpeditionBlessingDef>;

export function pickRandomBlessings(owned: ReadonlySet<ExpeditionBlessingId>, count = 3): ExpeditionBlessingDef[] {
  const unowned = EXPEDITION_BLESSINGS.filter((b) => !owned.has(b.id));
  const pool = unowned.length > 0 ? [...unowned] : [...EXPEDITION_BLESSINGS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(count, pool.length));
}
