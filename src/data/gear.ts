import type { LocalizedText } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';
import type { MapId } from './maps';

export type GearSlot = 'visor' | 'mantle' | 'tool' | 'emblem';
export type GearRarity = 'common' | 'rare' | 'epic' | 'solar';

export const GEAR_SLOTS: readonly GearSlot[] = ['visor', 'mantle', 'tool', 'emblem'];

export const GEAR_SLOT_ICON_URL: Record<GearSlot, string> = {
  visor: assetUrl('/assets/expedition/icons/icon_slot_visor.webp'),
  mantle: assetUrl('/assets/expedition/icons/icon_slot_mantle.webp'),
  tool: assetUrl('/assets/expedition/icons/icon_slot_tool.webp'),
  emblem: assetUrl('/assets/expedition/icons/icon_slot_emblem.webp'),
};

export const RARITY_META: Record<
  GearRarity,
  { label: LocalizedText; color: string; hex: number; border: string; bg: string; powerMult: number }
> = {
  common: {
    label: { pt: 'Comum', en: 'Common' },
    color: '#34d399',
    hex: 0x34d399,
    border: '#10b981',
    bg: 'rgba(16, 185, 129, 0.16)',
    powerMult: 1,
  },
  rare: {
    label: { pt: 'Raro', en: 'Rare' },
    color: '#38bdf8',
    hex: 0x38bdf8,
    border: '#0ea5e9',
    bg: 'rgba(56, 189, 248, 0.16)',
    powerMult: 1.35,
  },
  epic: {
    label: { pt: 'Épico', en: 'Epic' },
    color: '#c084fc',
    hex: 0xc084fc,
    border: '#a855f7',
    bg: 'rgba(168, 85, 247, 0.18)',
    powerMult: 1.75,
  },
  solar: {
    label: { pt: 'Solar', en: 'Solar' },
    color: '#facc15',
    hex: 0xfacc15,
    border: '#eab308',
    bg: 'rgba(250, 204, 21, 0.2)',
    powerMult: 2.25,
  },
};

export interface GearRpgStats {
  atk?: number;
  maxHp?: number;
  armor?: number;
  critPct?: number;
  hastePct?: number;
  speedPct?: number;
  gatherPct?: number;
}

export interface ArenaGearPerks {
  /** Bonus starting Max HP in Act II Arena (capped at +24). */
  bonusMaxHp: number;
  /** Bonus starting weapon damage % in Act II Arena (capped at +12%). */
  damageBonusPct: number;
  /** Dash cooldown reduction % in Act II Arena (capped at 12%). */
  dashCdReductionPct: number;
  /** Starting Gratitude bonus in Act II Arena (capped at +15). */
  startGratitude: number;
  /** Pickup magnet range bonus % in Act II Arena (capped at +12%). */
  magnetBonusPct: number;
  /** 4-piece biome set rule: OLÉ! emits a speed/knockback burst in Act II Arena. */
  oleWindBurst?: boolean;
}

export const ARENA_PERK_CAPS: ArenaGearPerks = {
  bonusMaxHp: 24,
  damageBonusPct: 12,
  dashCdReductionPct: 12,
  startGratitude: 15,
  magnetBonusPct: 12,
};

export const ZERO_ARENA_PERKS: ArenaGearPerks = {
  bonusMaxHp: 0,
  damageBonusPct: 0,
  dashCdReductionPct: 0,
  startGratitude: 0,
  magnetBonusPct: 0,
};

export interface GearItemDef {
  id: string;
  slot: GearSlot;
  rarity: GearRarity;
  mapOrigin: MapId | 'starter';
  icon: string;
  accentColor: string;
  name: LocalizedText;
  description: LocalizedText;
  /** Expedition Act I base RPG stats (scaled per upgrade level Lv.1..Lv.5). */
  rpgStats: GearRpgStats;
  /** Bounded contribution toward Act II Arena Mandate perks (zeroed in Daily Challenge). */
  arenaPerk: Partial<ArenaGearPerks>;
  /** Visual overlay preset rendered on Gabriel in GearShowcaseModal. */
  visualKey: string;
}

export interface OwnedGearItem {
  id: string;
  level: number;
  obtainedAt: string;
}

export type EquippedGearMap = Partial<Record<GearSlot, string>>;

export const MAX_GEAR_LEVEL = 5;

export const GEAR_CATALOG: GearItemDef[] = [
  // ── TOOLS (Ferramenta — ATK + Arena Weapon Damage) ─────────────────────────
  {
    id: 'tool_manopla_base',
    slot: 'tool',
    rarity: 'common',
    mapOrigin: 'starter',
    icon: '⚡',
    accentColor: '#34d399',
    name: { pt: 'Manopla Solar de Campo', en: 'Field Solar Gauntlet' },
    description: {
      pt: 'Protótipo comunitário que canaliza pulsos solares em golpes curtos.',
      en: 'Community prototype channeling solar pulses into crisp strikes.',
    },
    rpgStats: { atk: 14, critPct: 4 },
    arenaPerk: { damageBonusPct: 3 },
    visualKey: 'gauntlet_emerald',
  },
  {
    id: 'tool_caneta_audit',
    slot: 'tool',
    rarity: 'rare',
    mapOrigin: 'goiania',
    icon: '🖊️',
    accentColor: '#38bdf8',
    name: { pt: 'Estilete de Auditoria', en: 'Audit Stylus Blade' },
    description: {
      pt: 'Corta contratos opacos e expõe falhas na blindagem de lobistas.',
      en: 'Slices opaque contracts and exposes weak spots in lobbyist armor.',
    },
    rpgStats: { atk: 24, critPct: 9 },
    arenaPerk: { damageBonusPct: 6 },
    visualKey: 'gauntlet_cyan',
  },
  {
    id: 'tool_lanca_chuva',
    slot: 'tool',
    rarity: 'epic',
    mapOrigin: 'fire',
    icon: '🌊',
    accentColor: '#c084fc',
    name: { pt: 'Lança-Chuva Solar', en: 'Solar Rain-Lance' },
    description: {
      pt: 'Forjada com brigadistas da Serra do Fogo; vaporiza chamas e blindados.',
      en: 'Forged with Serra do Fogo rangers; vaporizes flames and armored rigs.',
    },
    rpgStats: { atk: 36, critPct: 14, hastePct: 6 },
    arenaPerk: { damageBonusPct: 9 },
    visualKey: 'gauntlet_violet',
  },
  {
    id: 'tool_cetro_reforma',
    slot: 'tool',
    rarity: 'solar',
    mapOrigin: 'congress',
    icon: '☀️',
    accentColor: '#facc15',
    name: { pt: 'Manopla do Sol 2030', en: 'Solarpunk 2030 Gauntlet' },
    description: {
      pt: 'Relíquia final de Brasília: poder máximo em campo e brilho solar puro.',
      en: 'Final Brasília relic: peak expedition power with pure solar radiance.',
    },
    rpgStats: { atk: 48, critPct: 20, hastePct: 10 },
    arenaPerk: { damageBonusPct: 12 },
    visualKey: 'gauntlet_gold',
  },

  // ── VISORS (Visor — Crit & Skill Haste + Arena Dash CD) ────────────────────
  {
    id: 'visor_lente_bairro',
    slot: 'visor',
    rarity: 'common',
    mapOrigin: 'goiania',
    icon: '👓',
    accentColor: '#34d399',
    name: { pt: 'Óculos de Vistoria', en: 'Civic Survey Glasses' },
    description: {
      pt: 'Marca rotas rápidas e destaca pontos de coleta no bairro.',
      en: 'Highlights quick routes and nearby civic resource nodes.',
    },
    rpgStats: { critPct: 6, hastePct: 6, gatherPct: 12 },
    arenaPerk: { dashCdReductionPct: 4 },
    visualKey: 'visor_emerald',
  },
  {
    id: 'visor_cerrado_hud',
    slot: 'visor',
    rarity: 'rare',
    mapOrigin: 'goiania',
    icon: '🕶️',
    accentColor: '#38bdf8',
    name: { pt: 'Visor do Cerrado', en: 'Cerrado HUD Visor' },
    description: {
      pt: 'Lente tática que lê telégrafos inimigos e acelera suas habilidades.',
      en: 'Tactical lens reading enemy telegraphs and hastening active skills.',
    },
    rpgStats: { critPct: 12, hastePct: 12, speedPct: 5 },
    arenaPerk: { dashCdReductionPct: 7 },
    visualKey: 'visor_cyan',
  },
  {
    id: 'visor_satelite_mata',
    slot: 'visor',
    rarity: 'epic',
    mapOrigin: 'fire',
    icon: '📡',
    accentColor: '#c084fc',
    name: { pt: 'Visor Satélite INPE', en: 'Canopy Satellite Visor' },
    description: {
      pt: 'Monitoramento em tempo real que prevê ataques e eleva acertos críticos.',
      en: 'Real-time canopy telemetry predicting strikes and boosting crits.',
    },
    rpgStats: { critPct: 18, hastePct: 18, speedPct: 8 },
    arenaPerk: { dashCdReductionPct: 10 },
    visualKey: 'visor_violet',
  },
  {
    id: 'visor_transparencia',
    slot: 'visor',
    rarity: 'solar',
    mapOrigin: 'congress',
    icon: '✨',
    accentColor: '#facc15',
    name: { pt: 'Visor Transparência Total', en: 'Total Transparency Visor' },
    description: {
      pt: 'Nada passa escondido no plenário: reflexos instantâneos e críticos solares.',
      en: 'Nothing hides on the Congress floor: instant reflexes and solar crits.',
    },
    rpgStats: { critPct: 24, hastePct: 24, speedPct: 10 },
    arenaPerk: { dashCdReductionPct: 12 },
    visualKey: 'visor_gold',
  },

  // ── MANTLES (Manto — Max HP & Armor + Arena Max HP) ────────────────────────
  {
    id: 'mantle_colete_mutirao',
    slot: 'mantle',
    rarity: 'common',
    mapOrigin: 'goiania',
    icon: '🦺',
    accentColor: '#34d399',
    name: { pt: 'Colete de Mutirão', en: 'Mutirão Field Vest' },
    description: {
      pt: 'Tecido leve com fibras recicladas para aguentar trancos nas ruas.',
      en: 'Light recycled-fiber vest built for street skirmishes.',
    },
    rpgStats: { maxHp: 35, armor: 2 },
    arenaPerk: { bonusMaxHp: 8 },
    visualKey: 'mantle_emerald',
  },
  {
    id: 'mantle_mares',
    slot: 'mantle',
    rarity: 'rare',
    mapOrigin: 'river',
    icon: '🧥',
    accentColor: '#38bdf8',
    name: { pt: 'Manto das Marés', en: 'Tidebreaker Mantle' },
    description: {
      pt: 'Capa impermeável tecida nas palafitas de Maré Alta.',
      en: 'Waterproof solar cloak woven on the stilt piers of Maré Alta.',
    },
    rpgStats: { maxHp: 65, armor: 5 },
    arenaPerk: { bonusMaxHp: 14 },
    visualKey: 'mantle_cyan',
  },
  {
    id: 'mantle_brigada',
    slot: 'mantle',
    rarity: 'epic',
    mapOrigin: 'fire',
    icon: '🛡️',
    accentColor: '#c084fc',
    name: { pt: 'Manto Antichamas', en: 'Firebreak Mantle' },
    description: {
      pt: 'Proteção térmica de brigadista que absorve impactos pesados.',
      en: 'Thermal ranger cloak shrugging off heavy impacts and embers.',
    },
    rpgStats: { maxHp: 105, armor: 9 },
    arenaPerk: { bonusMaxHp: 20 },
    visualKey: 'mantle_violet',
  },
  {
    id: 'mantle_ipe_ouro',
    slot: 'mantle',
    rarity: 'solar',
    mapOrigin: 'congress',
    icon: '🌼',
    accentColor: '#facc15',
    name: { pt: 'Manto Ipê Dourado', en: 'Golden Ipê Mantle' },
    description: {
      pt: 'Símbolo vivo do Cerrado solar: defesa suprema e aura radiante.',
      en: 'Living emblem of the solar Cerrado: supreme defense and radiant aura.',
    },
    rpgStats: { maxHp: 145, armor: 13 },
    arenaPerk: { bonusMaxHp: 24 },
    visualKey: 'mantle_gold',
  },

  // ── EMBLEMS (Brasão — Speed & Gather + Arena Gratitude & Magnet) ───────────
  {
    id: 'emblem_semente_ipe',
    slot: 'emblem',
    rarity: 'common',
    mapOrigin: 'goiania',
    icon: '🌱',
    accentColor: '#34d399',
    name: { pt: 'Broche Semente de Ipê', en: 'Ipê Seed Pin' },
    description: {
      pt: 'Acelera coletas em campo e inspira vizinhos no início do mandato.',
      en: 'Speeds up field gathering and rallies neighbors at mandate start.',
    },
    rpgStats: { speedPct: 5, gatherPct: 18 },
    arenaPerk: { startGratitude: 5, magnetBonusPct: 4 },
    visualKey: 'emblem_emerald',
  },
  {
    id: 'emblem_boto_guardiao',
    slot: 'emblem',
    rarity: 'rare',
    mapOrigin: 'river',
    icon: '🐬',
    accentColor: '#38bdf8',
    name: { pt: 'Amuleto do Boto Solar', en: 'Solar River Dolphin Crest' },
    description: {
      pt: 'Passos ágeis sobre o rio e coleta magnética de recursos.',
      en: 'Swift footing over floodplains and wider resource magnetism.',
    },
    rpgStats: { speedPct: 9, gatherPct: 28, maxHp: 20 },
    arenaPerk: { startGratitude: 8, magnetBonusPct: 7 },
    visualKey: 'emblem_cyan',
  },
  {
    id: 'emblem_floresta_viva',
    slot: 'emblem',
    rarity: 'epic',
    mapOrigin: 'fire',
    icon: '🌿',
    accentColor: '#c084fc',
    name: { pt: 'Brasão Floresta em Pé', en: 'Standing Forest Crest' },
    description: {
      pt: 'Energia da floresta que acelera deslocamento e multiplica fragmentos.',
      en: 'Living forest vitality accelerating strides and boosting shard yields.',
    },
    rpgStats: { speedPct: 13, gatherPct: 40, atk: 8 },
    arenaPerk: { startGratitude: 12, magnetBonusPct: 10 },
    visualKey: 'emblem_violet',
  },
  {
    id: 'emblem_republica_solar',
    slot: 'emblem',
    rarity: 'solar',
    mapOrigin: 'congress',
    icon: '🇧🇷',
    accentColor: '#facc15',
    name: { pt: 'Brasão República Solar', en: 'Solar Republic Crest' },
    description: {
      pt: 'A mais alta honraria cívica de 2030: velocidade, coleta e gratidão no topo.',
      en: 'Highest civic honor of 2030: peak speed, gathering, and starting gratitude.',
    },
    rpgStats: { speedPct: 18, gatherPct: 55, atk: 14, maxHp: 35 },
    arenaPerk: { startGratitude: 15, magnetBonusPct: 12 },
    visualKey: 'emblem_gold',
  },
];

export const GEAR_BY_ID: Record<string, GearItemDef> = Object.fromEntries(GEAR_CATALOG.map((g) => [g.id, g]));

export function isGearId(id: string): boolean {
  return id in GEAR_BY_ID;
}

export function getGearUpgradeCost(def: GearItemDef, currentLevel: number): number {
  if (currentLevel >= MAX_GEAR_LEVEL) return 0;
  const rarityBase: Record<GearRarity, number> = { common: 12, rare: 20, epic: 32, solar: 48 };
  return Math.round(rarityBase[def.rarity] * currentLevel * 1.15);
}

/** Scales an item's Expedition RPG stats by its upgrade level (Lv.1 = 1.0x, Lv.5 = 1.8x). */
export function scaledItemStats(def: GearItemDef, level: number): Required<GearRpgStats> {
  const mult = 1 + (Math.max(1, Math.min(MAX_GEAR_LEVEL, level)) - 1) * 0.2;
  return {
    atk: Math.round((def.rpgStats.atk ?? 0) * mult),
    maxHp: Math.round((def.rpgStats.maxHp ?? 0) * mult),
    armor: Math.round((def.rpgStats.armor ?? 0) * mult),
    critPct: Math.round((def.rpgStats.critPct ?? 0) * mult),
    hastePct: Math.round((def.rpgStats.hastePct ?? 0) * mult),
    speedPct: Math.round((def.rpgStats.speedPct ?? 0) * mult),
    gatherPct: Math.round((def.rpgStats.gatherPct ?? 0) * mult),
  };
}

export interface ComputedExpeditionStats {
  atk: number;
  maxHp: number;
  armor: number;
  critPct: number;
  hastePct: number;
  speedPct: number;
  gatherPct: number;
  powerScore: number;
  highestRarity: GearRarity;
  /** Active biome set bonus count (2pc = +12% ATK/+8% Crit; 4pc = +20% ATK/+12% Crit + Arena OLÉ wind burst). */
  activeSetBonus: { setMap: MapId; count: 2 | 4 } | null;
}

const RARITY_ORDER: GearRarity[] = ['common', 'rare', 'epic', 'solar'];

export function computeExpeditionStats(
  equipped: EquippedGearMap,
  owned: readonly OwnedGearItem[],
  heroLevel = 1,
): ComputedExpeditionStats {
  const ownedById = new Map(owned.map((o) => [o.id, o]));
  let atk = 22 + (heroLevel - 1) * 4;
  let maxHp = 150 + (heroLevel - 1) * 18;
  let armor = Math.floor((heroLevel - 1) * 0.8);
  let critPct = 6;
  let hastePct = 0;
  let speedPct = 0;
  let gatherPct = 0;
  let highestIdx = 0;
  const setCounts = new Map<MapId, number>();

  for (const slot of GEAR_SLOTS) {
    const id = equipped[slot];
    if (!id) continue;
    const def = GEAR_BY_ID[id];
    const item = ownedById.get(id);
    if (!def || !item) continue;
    const s = scaledItemStats(def, item.level);
    atk += s.atk;
    maxHp += s.maxHp;
    armor += s.armor;
    critPct += s.critPct;
    hastePct += s.hastePct;
    speedPct += s.speedPct;
    gatherPct += s.gatherPct;
    highestIdx = Math.max(highestIdx, RARITY_ORDER.indexOf(def.rarity));
    if (def.mapOrigin !== 'starter') {
      setCounts.set(def.mapOrigin, (setCounts.get(def.mapOrigin) ?? 0) + 1);
    }
  }

  let activeSetBonus: { setMap: MapId; count: 2 | 4 } | null = null;
  for (const [setMap, cnt] of setCounts.entries()) {
    if (cnt >= 4) {
      activeSetBonus = { setMap, count: 4 };
      break;
    } else if (cnt >= 2 && !activeSetBonus) {
      activeSetBonus = { setMap, count: 2 };
    }
  }
  if (activeSetBonus) {
    atk = Math.round(atk * (activeSetBonus.count === 4 ? 1.2 : 1.12));
    critPct += activeSetBonus.count === 4 ? 12 : 8;
  }

  critPct = Math.min(60, critPct);
  hastePct = Math.min(45, hastePct);
  speedPct = Math.min(35, speedPct);

  const powerScore = Math.round(atk * 4 + maxHp * 0.65 + armor * 8 + critPct * 3 + hastePct * 2.5 + speedPct * 2);

  return {
    atk,
    maxHp,
    armor,
    critPct,
    hastePct,
    speedPct,
    gatherPct,
    powerScore,
    highestRarity: RARITY_ORDER[highestIdx] ?? 'common',
    activeSetBonus,
  };
}

/** Single source of truth for gear item power score used by both Hero Stats and Gear Showcase deltas. */
export function computeGearItemPower(def: GearItemDef, level: number): number {
  const s = scaledItemStats(def, level);
  return Math.round(s.atk * 4 + s.maxHp * 0.65 + s.armor * 8 + s.critPct * 3 + s.hastePct * 2.5 + s.speedPct * 2);
}

/**
 * Computes bounded Act II Arena Mandate perks from equipped gear.
 * Always capped by ARENA_PERK_CAPS so roguelite balance stays tight; zeroed out in Daily Challenge.
 */
export function computeArenaGearPerks(
  equipped: EquippedGearMap,
  owned: readonly OwnedGearItem[],
): ArenaGearPerks {
  const ownedById = new Map(owned.map((o) => [o.id, o]));
  const raw: ArenaGearPerks = { ...ZERO_ARENA_PERKS };

  const setCounts = new Map<MapId, number>();
  for (const slot of GEAR_SLOTS) {
    const id = equipped[slot];
    if (!id) continue;
    const def = GEAR_BY_ID[id];
    const item = ownedById.get(id);
    if (!def || !item) continue;
    if (def.mapOrigin !== 'starter') setCounts.set(def.mapOrigin, (setCounts.get(def.mapOrigin) ?? 0) + 1);
    const lvlBonus = 1 + (Math.max(1, item.level) - 1) * 0.08;
    raw.bonusMaxHp += Math.round((def.arenaPerk.bonusMaxHp ?? 0) * lvlBonus);
    raw.damageBonusPct += Math.round((def.arenaPerk.damageBonusPct ?? 0) * lvlBonus);
    raw.dashCdReductionPct += Math.round((def.arenaPerk.dashCdReductionPct ?? 0) * lvlBonus);
    raw.startGratitude += Math.round((def.arenaPerk.startGratitude ?? 0) * lvlBonus);
    raw.magnetBonusPct += Math.round((def.arenaPerk.magnetBonusPct ?? 0) * lvlBonus);
  }
  const has4pcSet = [...setCounts.values()].some((c) => c >= 4);

  return {
    bonusMaxHp: Math.min(ARENA_PERK_CAPS.bonusMaxHp, raw.bonusMaxHp),
    damageBonusPct: Math.min(ARENA_PERK_CAPS.damageBonusPct, raw.damageBonusPct),
    dashCdReductionPct: Math.min(ARENA_PERK_CAPS.dashCdReductionPct, raw.dashCdReductionPct),
    startGratitude: Math.min(ARENA_PERK_CAPS.startGratitude, raw.startGratitude),
    magnetBonusPct: Math.min(ARENA_PERK_CAPS.magnetBonusPct, raw.magnetBonusPct),
    oleWindBurst: has4pcSet,
  };
}

/** Returns loot pool candidates appropriate for a given map and rarity tier. */
export function getLootPoolForMap(mapId: MapId): GearItemDef[] {
  const mapItems = GEAR_CATALOG.filter((g) => g.mapOrigin === mapId);
  if (mapItems.length > 0) return mapItems;
  return GEAR_CATALOG.filter((g) => g.rarity === 'common' || g.rarity === 'rare');
}
