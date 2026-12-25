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
  /** Bonus starting Max HP in Act II Arena (capped at +40). */
  bonusMaxHp: number;
  /** Bonus starting weapon damage % in Act II Arena (capped at +20%). */
  damageBonusPct: number;
  /** Dash cooldown reduction % in Act II Arena (capped at 20%). */
  dashCdReductionPct: number;
  /** Starting Gratitude bonus in Act II Arena (capped at +30). */
  startGratitude: number;
  /** Pickup magnet range bonus % in Act II Arena (capped at +20%). */
  magnetBonusPct: number;
  /** 4-piece biome set rule: OLÉ! emits a speed/knockback burst in Act II Arena. */
  oleWindBurst?: boolean;
}

export const ARENA_PERK_CAPS: ArenaGearPerks = {
  bonusMaxHp: 40,
  damageBonusPct: 20,
  dashCdReductionPct: 20,
  startGratitude: 30,
  magnetBonusPct: 20,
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

  // ── Phase 5: Complete 4-Piece Sets for Maps 1–4 + Full 4-Piece Sets for Maps 5–8 + 16 Iconic Pieces (16 -> 48) ──
  // Missing Map 2 (River) tool & visor so Maré Alta has a full 4pc set
  {
    id: 'tool_remo_solar',
    slot: 'tool',
    rarity: 'rare',
    mapOrigin: 'river',
    icon: '🚣',
    accentColor: '#38bdf8',
    name: { pt: 'Manopla da Maré Limpa', en: 'Clean-Tide Gauntlet' },
    description: {
      pt: 'Descarrega pulsos hidroelétricos forjados nas oficinas ribeirinhas.',
      en: 'Channels hydro-electric bursts forged in riverside workshops.',
    },
    rpgStats: { atk: 27, critPct: 10, speedPct: 4 },
    arenaPerk: { damageBonusPct: 6 },
    visualKey: 'gauntlet_cyan',
  },
  {
    id: 'visor_radar_mare',
    slot: 'visor',
    rarity: 'rare',
    mapOrigin: 'river',
    icon: '🌊',
    accentColor: '#38bdf8',
    name: { pt: 'Visor Hidrológico', en: 'Hydrological Tide Visor' },
    description: {
      pt: 'Prevê a subida da maré e destaca rotas secas nas palafitas.',
      en: 'Tracks rising tides and highlights dry stilt routes.',
    },
    rpgStats: { critPct: 13, hastePct: 13, gatherPct: 16 },
    arenaPerk: { dashCdReductionPct: 7 },
    visualKey: 'visor_cyan',
  },
  // Map 5 (Caatinga — Chapada do Sol) Full 4-piece Set
  {
    id: 'tool_manopla_sertaneja',
    slot: 'tool',
    rarity: 'rare',
    mapOrigin: 'caatinga',
    icon: '🌬️',
    accentColor: '#f59e0b',
    name: { pt: 'Manopla Eólica do Sertão', en: 'Sertão Wind Gauntlet' },
    description: {
      pt: 'Turbina compacta que impulsiona golpes solares com rajadas de vento.',
      en: 'Compact wind turbine accelerating solar strikes with hot gusts.',
    },
    rpgStats: { atk: 32, critPct: 12, hastePct: 6 },
    arenaPerk: { damageBonusPct: 8 },
    visualKey: 'gauntlet_gold',
  },
  {
    id: 'visor_sol_chapada',
    slot: 'visor',
    rarity: 'rare',
    mapOrigin: 'caatinga',
    icon: '🕶️',
    accentColor: '#f59e0b',
    name: { pt: 'Visor Antirreflexo da Chapada', en: 'Chapada Sun-Glare Visor' },
    description: {
      pt: 'Filtra o clarão do meio-dia e revela frestas nas barreiras inimigas.',
      en: 'Filters desert glare and exposes weak gaps in enemy shields.',
    },
    rpgStats: { critPct: 15, hastePct: 14, speedPct: 6 },
    arenaPerk: { dashCdReductionPct: 8 },
    visualKey: 'visor_gold',
  },
  {
    id: 'mantle_gibao_solar',
    slot: 'mantle',
    rarity: 'epic',
    mapOrigin: 'caatinga',
    icon: '🌵',
    accentColor: '#f59e0b',
    name: { pt: 'Gibão Solar do Vaqueiro', en: 'Solar Sertão Leather Cloak' },
    description: {
      pt: 'Tecido respirável inspirado no gibão sertanejo com células solares.',
      en: 'Breathable Sertão cloak woven with flexible solar filaments.',
    },
    rpgStats: { maxHp: 90, armor: 8, speedPct: 4 },
    arenaPerk: { bonusMaxHp: 18 },
    visualKey: 'mantle_gold',
  },
  {
    id: 'emblem_cisterna_viva',
    slot: 'emblem',
    rarity: 'epic',
    mapOrigin: 'caatinga',
    icon: '💧',
    accentColor: '#f59e0b',
    name: { pt: 'Brasão da Cisterna Viva', en: 'Living Cistern Crest' },
    description: {
      pt: 'Símbolo da convivência inteligente com o semiárido.',
      en: 'Emblem of water sovereignty across the semi-arid Sertão.',
    },
    rpgStats: { speedPct: 11, gatherPct: 36, maxHp: 25 },
    arenaPerk: { startGratitude: 11, magnetBonusPct: 9 },
    visualKey: 'emblem_gold',
  },
  // Map 6 (Pantanal — Corumbá das Águas) Full 4-piece Set
  {
    id: 'tool_lanca_tuiuiu',
    slot: 'tool',
    rarity: 'epic',
    mapOrigin: 'pantanal',
    icon: '🕊️',
    accentColor: '#2dd4bf',
    name: { pt: 'Lança-Asa do Tuiuiú', en: 'Jabiru Wing-Gauntlet' },
    description: {
      pt: 'Leve como pluma e precisa como o voo sobre as baías pantaneiras.',
      en: 'Featherlight gauntlet delivering pinpoint strikes across wetlands.',
    },
    rpgStats: { atk: 38, critPct: 16, speedPct: 6 },
    arenaPerk: { damageBonusPct: 9 },
    visualKey: 'gauntlet_cyan',
  },
  {
    id: 'visor_aguape',
    slot: 'visor',
    rarity: 'epic',
    mapOrigin: 'pantanal',
    icon: '🔭',
    accentColor: '#2dd4bf',
    name: { pt: 'Lente Biofiltro Pantaneira', en: 'Pantanal Bio-Lens Visor' },
    description: {
      pt: 'Detecta poluentes invisíveis e multiplica precisão crítica.',
      en: 'Detects hidden toxins and sharpens critical targeting.',
    },
    rpgStats: { critPct: 20, hastePct: 18, gatherPct: 20 },
    arenaPerk: { dashCdReductionPct: 10 },
    visualKey: 'visor_cyan',
  },
  {
    id: 'mantle_vitoria_regia',
    slot: 'mantle',
    rarity: 'epic',
    mapOrigin: 'pantanal',
    icon: '🪷',
    accentColor: '#2dd4bf',
    name: { pt: 'Manto Vitória-Régia', en: 'Giant Lily-Pad Mantle' },
    description: {
      pt: 'Malha hidrofóbica inspirada nas nervuras da vitória-régia.',
      en: 'Hydrophobic mesh modeled on giant lily-pad structural ribs.',
    },
    rpgStats: { maxHp: 112, armor: 10, gatherPct: 14 },
    arenaPerk: { bonusMaxHp: 20 },
    visualKey: 'mantle_cyan',
  },
  {
    id: 'emblem_pacto_aguas',
    slot: 'emblem',
    rarity: 'epic',
    mapOrigin: 'pantanal',
    icon: '🦢',
    accentColor: '#2dd4bf',
    name: { pt: 'Brasão Pacto das Águas', en: 'Waters Pact Crest' },
    description: {
      pt: 'Aliança das nascentes ao Pantanal: agilidade e coleta ampliadas.',
      en: 'Headwaters-to-wetland alliance boosting speed and harvest.',
    },
    rpgStats: { speedPct: 14, gatherPct: 44, critPct: 6 },
    arenaPerk: { startGratitude: 12, magnetBonusPct: 10 },
    visualKey: 'emblem_cyan',
  },
  // Map 7 (Mata Atlântica — Porto Verde) Full 4-piece Set
  {
    id: 'tool_arco_vlt',
    slot: 'tool',
    rarity: 'epic',
    mapOrigin: 'atlantica',
    icon: '🚊',
    accentColor: '#10b981',
    name: { pt: 'Manopla Indutiva VLT', en: 'VLT Induction Gauntlet' },
    description: {
      pt: 'Bobinas regenerativas de bonde elétrico convertidas em golpes de impacto.',
      en: 'Regenerative tram coils converted into high-impact strikes.',
    },
    rpgStats: { atk: 42, critPct: 17, hastePct: 9 },
    arenaPerk: { damageBonusPct: 10 },
    visualKey: 'gauntlet_emerald',
  },
  {
    id: 'visor_serra_mar',
    slot: 'visor',
    rarity: 'epic',
    mapOrigin: 'atlantica',
    icon: '🏔️',
    accentColor: '#10b981',
    name: { pt: 'Visor da Serra do Mar', en: 'Serra do Mar Optics' },
    description: {
      pt: 'Perfura neblina costeira e acelera reflexos de esquiva.',
      en: 'Cuts coastal mist and sharpens dodge reflexes.',
    },
    rpgStats: { critPct: 21, hastePct: 21, speedPct: 9 },
    arenaPerk: { dashCdReductionPct: 11 },
    visualKey: 'visor_emerald',
  },
  {
    id: 'mantle_mata_atlantica',
    slot: 'mantle',
    rarity: 'solar',
    mapOrigin: 'atlantica',
    icon: '🌿',
    accentColor: '#10b981',
    name: { pt: 'Manto da Mata Atlântica', en: 'Atlantic Canopy Mantle' },
    description: {
      pt: 'Fibras biocompostas da floresta costeira com blindagem viva.',
      en: 'Living coastal bio-fiber cloak built for high-intensity assaults.',
    },
    rpgStats: { maxHp: 132, armor: 12, speedPct: 6 },
    arenaPerk: { bonusMaxHp: 22 },
    visualKey: 'mantle_emerald',
  },
  {
    id: 'emblem_tarifa_zero',
    slot: 'emblem',
    rarity: 'solar',
    mapOrigin: 'atlantica',
    icon: '⛵',
    accentColor: '#10b981',
    name: { pt: 'Brasão Porto Verde', en: 'Green Harbor Crest' },
    description: {
      pt: 'Mobilidade limpa do morro ao cais: passo veloz e gratidão farta.',
      en: 'Clean transit from hillside to pier: swift strides and high yield.',
    },
    rpgStats: { speedPct: 16, gatherPct: 48, atk: 10 },
    arenaPerk: { startGratitude: 14, magnetBonusPct: 11 },
    visualKey: 'emblem_emerald',
  },
  // Map 8 (Serra Geral: Cúpula 2030 — Araucária) Full 4-piece Solar Set
  {
    id: 'tool_arco_continental',
    slot: 'tool',
    rarity: 'solar',
    mapOrigin: 'araucaria',
    icon: '⚡',
    accentColor: '#38bdf8',
    name: { pt: 'Manopla Hidrossolar 2030', en: 'Hydro-Solar 2030 Gauntlet' },
    description: {
      pt: 'Canaliza a potência limpa de toda a rede sul-americana em cada golpe.',
      en: 'Channels clean continental hydro-solar power into every strike.',
    },
    rpgStats: { atk: 54, critPct: 22, hastePct: 12 },
    arenaPerk: { damageBonusPct: 12 },
    visualKey: 'gauntlet_gold',
  },
  {
    id: 'visor_cupula_2030',
    slot: 'visor',
    rarity: 'solar',
    mapOrigin: 'araucaria',
    icon: '🔬',
    accentColor: '#38bdf8',
    name: { pt: 'Visor da Cúpula 2030', en: 'Summit 2030 Telemetry Visor' },
    description: {
      pt: 'Telemetria climática em tempo real: críticos certeiros e recarga relâmpago.',
      en: 'Real-time climate telemetry granting pinpoint crits and rapid haste.',
    },
    rpgStats: { critPct: 26, hastePct: 26, speedPct: 12 },
    arenaPerk: { dashCdReductionPct: 12 },
    visualKey: 'visor_gold',
  },
  {
    id: 'mantle_araucaria_real',
    slot: 'mantle',
    rarity: 'solar',
    mapOrigin: 'araucaria',
    icon: '🌲',
    accentColor: '#38bdf8',
    name: { pt: 'Manto das Araucárias', en: 'Araucária Highland Mantle' },
    description: {
      pt: 'Capa térmica da Serra Geral que resiste ao vento minuano e blindados.',
      en: 'Highland thermal cloak shrugging off frost gales and heavy hits.',
    },
    rpgStats: { maxHp: 160, armor: 15, critPct: 6 },
    arenaPerk: { bonusMaxHp: 24 },
    visualKey: 'mantle_gold',
  },
  {
    id: 'emblem_brasil_2030',
    slot: 'emblem',
    rarity: 'solar',
    mapOrigin: 'araucaria',
    icon: '🌟',
    accentColor: '#38bdf8',
    name: { pt: 'Insígnia Brasil 2030', en: 'Brasil 2030 Sovereign Insignia' },
    description: {
      pt: 'Consagra a união dos oito biomas solares sob um futuro próspero.',
      en: 'Crowns the union of all eight solar biomes in a thriving future.',
    },
    rpgStats: { speedPct: 20, gatherPct: 60, atk: 18, maxHp: 45 },
    arenaPerk: { startGratitude: 15, magnetBonusPct: 12 },
    visualKey: 'emblem_gold',
  },
  // ── 14 Additional Iconic Regional / Civic Pieces (Total = 48 Gear Items) ───
  {
    id: 'tool_chave_oficina_pro',
    slot: 'tool',
    rarity: 'common',
    mapOrigin: 'goiania',
    icon: '🔧',
    accentColor: '#34d399',
    name: { pt: 'Chave Solar de Oficina', en: 'Solar Workshop Wrench' },
    description: {
      pt: 'Ferramenta robusta de mutirão que desmonta drones de desinformação.',
      en: 'Sturdy neighborhood tool dismantling disinformation drones.',
    },
    rpgStats: { atk: 18, armor: 2, gatherPct: 10 },
    arenaPerk: { damageBonusPct: 4 },
    visualKey: 'gauntlet_emerald',
  },
  {
    id: 'tool_jato_brigada',
    slot: 'tool',
    rarity: 'rare',
    mapOrigin: 'fire',
    icon: '🚒',
    accentColor: '#0ea5e9',
    name: { pt: 'Manopla Jato-Brigada', en: 'Brigade Hydro-Gauntlet' },
    description: {
      pt: 'Alta pressão comunitária que apaga brasas e afasta mercenários.',
      en: 'High-pressure hydro gauntlet snuffing embers and mercenaries.',
    },
    rpgStats: { atk: 30, armor: 3, hastePct: 6 },
    arenaPerk: { damageBonusPct: 7 },
    visualKey: 'gauntlet_cyan',
  },
  {
    id: 'tool_caneta_ouro',
    slot: 'tool',
    rarity: 'epic',
    mapOrigin: 'congress',
    icon: '🖋️',
    accentColor: '#c084fc',
    name: { pt: 'Estilete do Plenário', en: 'Plenary Reform Stylus' },
    description: {
      pt: 'Derruba jabutis e atravessa escudos burocráticos sem esforço.',
      en: 'Strikes down hidden clauses and pierces bureaucratic shields.',
    },
    rpgStats: { atk: 40, critPct: 15, hastePct: 8 },
    arenaPerk: { damageBonusPct: 10 },
    visualKey: 'gauntlet_violet',
  },
  {
    id: 'tool_turbina_mao',
    slot: 'tool',
    rarity: 'epic',
    mapOrigin: 'caatinga',
    icon: '⚡',
    accentColor: '#f59e0b',
    name: { pt: 'Rotor Eólico Portátil', en: 'Hand-Held Wind Rotor' },
    description: {
      pt: 'Lâminas leves de fibra natural que aceleram o combo básico.',
      en: 'Natural-fiber turbine blades accelerating basic attack chains.',
    },
    rpgStats: { atk: 39, hastePct: 12, speedPct: 6 },
    arenaPerk: { damageBonusPct: 9 },
    visualKey: 'gauntlet_gold',
  },
  {
    id: 'visor_lupa_dados',
    slot: 'visor',
    rarity: 'common',
    mapOrigin: 'starter',
    icon: '🔎',
    accentColor: '#34d399',
    name: { pt: 'Monóculo de Dados Abertos', en: 'Open-Data Monocle' },
    description: {
      pt: 'Leitor simples que revela rotas de coleta e pontos fracos.',
      en: 'Simple reader spotlighting gathering routes and weak spots.',
    },
    rpgStats: { critPct: 8, gatherPct: 15 },
    arenaPerk: { dashCdReductionPct: 4 },
    visualKey: 'visor_emerald',
  },
  {
    id: 'visor_termal_fogo',
    slot: 'visor',
    rarity: 'rare',
    mapOrigin: 'fire',
    icon: '🔥',
    accentColor: '#fb923c',
    name: { pt: 'Visor Térmico Prevfogo', en: 'Firewatch Thermal Visor' },
    description: {
      pt: 'Mapeia focos de calor na fumaça e amplia o alcance de reação.',
      en: 'Maps heat spots through smoke and boosts reaction timing.',
    },
    rpgStats: { critPct: 14, hastePct: 14, armor: 2 },
    arenaPerk: { dashCdReductionPct: 8 },
    visualKey: 'visor_violet',
  },
  {
    id: 'visor_tuiuiu_drone',
    slot: 'visor',
    rarity: 'solar',
    mapOrigin: 'pantanal',
    icon: '👁️',
    accentColor: '#2dd4bf',
    name: { pt: 'Ótica Satélite do Pantanal', en: 'Pantanal Aerial Optics' },
    description: {
      pt: 'Visão panorâmica das águas: precisão máxima e velocidade extra.',
      en: 'Panoramic wetland optics granting peak crit and speed.',
    },
    rpgStats: { critPct: 24, hastePct: 20, speedPct: 10 },
    arenaPerk: { dashCdReductionPct: 11 },
    visualKey: 'visor_cyan',
  },
  {
    id: 'mantle_capa_chuva',
    slot: 'mantle',
    rarity: 'common',
    mapOrigin: 'starter',
    icon: '🧥',
    accentColor: '#34d399',
    name: { pt: 'Capa da Cidade Esponja', en: 'Sponge-City Rain Cloak' },
    description: {
      pt: 'Protege contra temporais urbanos e amortece empurrões.',
      en: 'Shields against urban downpours and cushions knocks.',
    },
    rpgStats: { maxHp: 45, armor: 3 },
    arenaPerk: { bonusMaxHp: 9 },
    visualKey: 'mantle_emerald',
  },
  {
    id: 'mantle_jaqueta_ipe',
    slot: 'mantle',
    rarity: 'rare',
    mapOrigin: 'goiania',
    icon: '🌼',
    accentColor: '#facc15',
    name: { pt: 'Jaqueta Flor de Ipê', en: 'Ipê Blossom Jacket' },
    description: {
      pt: 'Costurada em cooperativa goiana; combina leveza e vigor.',
      en: 'Sewn in a Goiânia co-op, blending agile comfort and grit.',
    },
    rpgStats: { maxHp: 72, armor: 6, speedPct: 5 },
    arenaPerk: { bonusMaxHp: 14 },
    visualKey: 'mantle_gold',
  },
  {
    id: 'mantle_poncho_serra',
    slot: 'mantle',
    rarity: 'epic',
    mapOrigin: 'araucaria',
    icon: '🧣',
    accentColor: '#38bdf8',
    name: { pt: 'Poncho Térmico da Serra', en: 'Highland Thermal Poncho' },
    description: {
      pt: 'Lã ecológica de cooperativa sulista com filamento solar.',
      en: 'Eco-wool southern poncho lined with solar warming thread.',
    },
    rpgStats: { maxHp: 124, armor: 11, hastePct: 6 },
    arenaPerk: { bonusMaxHp: 21 },
    visualKey: 'mantle_cyan',
  },
  {
    id: 'emblem_bike_amarela',
    slot: 'emblem',
    rarity: 'common',
    mapOrigin: 'starter',
    icon: '🚲',
    accentColor: '#facc15',
    name: { pt: 'Pin da Ciclovia Viva', en: 'Living Bike-Lane Pin' },
    description: {
      pt: 'Acelera deslocamento entre terraços e coleta de recursos.',
      en: 'Boosts terrace sprint pace and resource gathering.',
    },
    rpgStats: { speedPct: 7, gatherPct: 16 },
    arenaPerk: { startGratitude: 6, magnetBonusPct: 5 },
    visualKey: 'emblem_emerald',
  },
  {
    id: 'emblem_maracatu',
    slot: 'emblem',
    rarity: 'rare',
    mapOrigin: 'caatinga',
    icon: '🥁',
    accentColor: '#f59e0b',
    name: { pt: 'Amuleto do Xote Solar', en: 'Solar Xote Talisman' },
    description: {
      pt: 'Ritmo nordestino que mantém a cadência de combate no auge.',
      en: 'Northeastern groove keeping combat cadence razor-sharp.',
    },
    rpgStats: { speedPct: 10, hastePct: 10, gatherPct: 26 },
    arenaPerk: { startGratitude: 9, magnetBonusPct: 8 },
    visualKey: 'emblem_gold',
  },
  {
    id: 'emblem_porto_limpo',
    slot: 'emblem',
    rarity: 'epic',
    mapOrigin: 'atlantica',
    icon: '⚓',
    accentColor: '#10b981',
    name: { pt: 'Distintivo dos Estivadores Verdes', en: 'Green Dockworkers Badge' },
    description: {
      pt: 'Força coletiva do cais eletrificado: mais vida, ataque e coleta.',
      en: 'Collective electrified-dock strength boosting HP, ATK & gather.',
    },
    rpgStats: { atk: 12, maxHp: 30, gatherPct: 38 },
    arenaPerk: { startGratitude: 12, magnetBonusPct: 10 },
    visualKey: 'emblem_emerald',
  },
  {
    id: 'emblem_coruja_ciencia',
    slot: 'emblem',
    rarity: 'solar',
    mapOrigin: 'araucaria',
    icon: '🦉',
    accentColor: '#a78bfa',
    name: { pt: 'Medalhão Ciência Aberta', en: 'Open Science Medallion' },
    description: {
      pt: 'Conhecimento livre irradiando críticos, aceleração e gratidão.',
      en: 'Open knowledge radiating crits, haste, and gratitude.',
    },
    rpgStats: { critPct: 12, hastePct: 14, gatherPct: 50, speedPct: 14 },
    arenaPerk: { startGratitude: 15, magnetBonusPct: 12 },
    visualKey: 'emblem_violet',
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
  /** Multiplier for Act I 3rd-hit combo finisher damage (default 1, boosted by Expedition blessings). */
  finisherMult?: number;
  /** Multiplier for Act I Pressure/Stagger buildup (default 1, boosted by Expedition blessings). */
  staggerMult?: number;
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
export function computeArenaGearPerks(equipped: EquippedGearMap, owned: readonly OwnedGearItem[]): ArenaGearPerks {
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
    const lvlBonus = 1 + (Math.max(1, item.level) - 1) * 0.16;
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
  const mapItems = GEAR_CATALOG.filter(
    (g) => g.mapOrigin === mapId || (mapId === 'goiania' && g.mapOrigin === 'starter' && g.id !== 'tool_manopla_base'),
  );
  if (mapItems.length > 0) return mapItems;
  return GEAR_CATALOG.filter((g) => g.rarity === 'common' || g.rarity === 'rare');
}

/**
 * Picks a gear drop for an Arena boss defeat or run victory, preferring unowned items
 * from the active map's loot pool (falling back to any unowned item, then map pool duplicate -> shards).
 */
export function rollArenaGearDrop(
  mapId: MapId,
  ownedIds: ReadonlySet<string>,
  rng: () => number = Math.random,
): GearItemDef {
  const mapPool = getLootPoolForMap(mapId);
  const unownedInMap = mapPool.filter((g) => !ownedIds.has(g.id));
  if (unownedInMap.length > 0) {
    return unownedInMap[Math.floor(rng() * unownedInMap.length)];
  }
  const anyUnowned = GEAR_CATALOG.filter((g) => g.id !== 'tool_manopla_base' && !ownedIds.has(g.id));
  if (anyUnowned.length > 0) {
    return anyUnowned[Math.floor(rng() * anyUnowned.length)];
  }
  return mapPool[Math.floor(rng() * mapPool.length)];
}
