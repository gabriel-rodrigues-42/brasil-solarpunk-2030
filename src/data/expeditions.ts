import type { LocalizedText } from '../i18n/translations';
import type { MapId } from './maps';
import type { EnemyKind } from './enemies';
import type { ExpeditionTierIndex } from '../game/expedition/types';

export interface ExpeditionMobSpawn {
  kind: Exclude<EnemyKind, 'boss_baron' | 'camp'>;
  x: number;
  y: number;
  hpMult?: number;
  isElite?: boolean;
  /** Optional side-clearing shrine guards: never block main terrace ladder unlock. */
  optional?: boolean;
}

export interface ExpeditionLieutenantDef {
  name: LocalizedText;
  subtitle: LocalizedText;
  /** Texture key for the boss/lieutenant sprite (uses existing map boss sheets!). */
  textureKey: string;
  tint?: number;
  x: number;
  y: number;
  maxHp: number;
  damage: number;
  speed: number;
  guaranteedDropId: string;
  /** True for Tier 3 Mid-Chapter Bosses (smaller than Summit Boss, drops Blessing + gear). */
  isMidBoss?: boolean;
  /** Drives unique biome-specific attack scripts in EncounterSystem. */
  bossSignature?: MapId;
}

export interface ExpeditionBarricadeDef {
  x: number;
  y: number;
  r?: number;
}

export interface SolarRelayDef {
  id: string;
  name: LocalizedText;
  x: number;
  y: number;
  shards: number;
  xp: number;
  waveMobs: ExpeditionMobSpawn[];
}

export interface OptionalShrineDef {
  id: string;
  name: LocalizedText;
  x: number;
  y: number;
  guardian: ExpeditionMobSpawn;
  rewardChest: ResourceNodeDef;
}

export interface ExitSanctuaryDef {
  gateX: number;
  gateY: number;
  gateHalfW: number;
  alcoveTopY: number;
  portalX: number;
  portalY: number;
  vaultChest: ResourceNodeDef;
}

export interface ResourceNodeDef {
  id: string;
  name: LocalizedText;
  x: number;
  y: number;
  shards: number;
  xp: number;
  gratitude: number;
  /** Hidden Solar Chest tucked in a side clearing: guaranteed Gear drop + big Shard burst! */
  isChest?: boolean;
}

export interface TerraceLandmarkDef {
  x: number;
  y: number;
  kind: 'treeA' | 'treeB' | 'bldgA' | 'bldgB';
  colR: number;
}

/**
 * Per-biome interactive terrain hazard definition.
 * All hazard coordinates `(x, y)` represent the hazard center in world space.
 */
export type BiomeHazardDef =
  /** Goiânia sunlit speed-bloom wind pad: grants +30% sprint/haste burst for 2.5s. */
  | { kind: 'wind_pad'; x: number; y: number; r: number }
  /** Maré Alta shallow tidal water channel spanning horizontally with a dry wooden footbridge gap at `bridgeX ± bridgeW/2`. */
  | { kind: 'tidal_water'; x: number; y: number; w: number; h: number; bridgeX?: number; bridgeW?: number }
  /** Serra do Fogo volcanic ember vent: dormant 3.2s -> 1.0s warning ring -> 0.45s eruption damaging player & enemies. */
  | { kind: 'ember_vent'; x: number; y: number; r: number; phaseOffsetSec?: number }
  /** Brasília modernist security pylon with a sweeping crimson laser beam that can be dashed through for OLÉ. */
  | { kind: 'laser_pillar'; x: number; y: number; length: number; rotSpeed: number; startAngle?: number };

export interface LadderDef {
  id: string;
  x: number;
  /** Bottom anchor in lower terrace. */
  bottomY: number;
  /** Top anchor in upper terrace. */
  topY: number;
}

export interface ExpeditionTierDef {
  index: ExpeditionTierIndex;
  name: LocalizedText;
  storyBeat: LocalizedText;
  /** Walkable Y bounds for this terrace [yMin, yMax]. */
  yMin: number;
  yMax: number;
  /** Checkpoint / campfire rest position on this terrace (refills Solar Flask to 3/3!). */
  campPos: { x: number; y: number };
  /** Ladder climbing up to the next terrace (omitted on Tier 6 summit). */
  ladderUp?: LadderDef;
  /** Optional additional branching ladders (e.g. side-route shortcut behind destructible barricades). */
  extraLadders?: LadderDef[];
  /** Interior cover islands forming left/center/right tactical lanes. */
  landmarks: TerraceLandmarkDef[];
  /** Destructible barricades smashable by Dash, Corte Solar, Civic Slam, or Alvorada Solar. */
  barricades?: ExpeditionBarricadeDef[];
  /** Interactive Solar Relay ambush skirmish on this terrace. */
  relay?: SolarRelayDef;
  /** Optional risk/reward Shrine guardian & reliquary chest on this terrace. */
  shrine?: OptionalShrineDef;
  /** Biome-specific environmental hazards on this terrace. */
  hazards: BiomeHazardDef[];
  nodes: ResourceNodeDef[];
  mobs: ExpeditionMobSpawn[];
  lieutenant?: ExpeditionLieutenantDef;
}

export interface ExpeditionDef {
  mapId: MapId;
  chapterNum: number;
  title: LocalizedText;
  subtitle: LocalizedText;
  introBrief: LocalizedText;
  victoryBrief: LocalizedText;
  worldWidth: number;
  worldHeight: number;
  palette: {
    bgHex: string;
    cliffTint: number;
    floorTint: number;
    ambientColor: number;
    ambientAlpha: number;
    pathColor: number;
    accentColor: number;
  };
  tiers: ExpeditionTierDef[];
  /** Northern Exit Sanctuary that unseals when the final Summit Boss falls. */
  exitSanctuary?: ExitSanctuaryDef;
  clearReward: {
    metaGratitude: number;
    solarShards: number;
    guaranteedGearId: string;
  };
}

export const EXPEDITION_WORLD_W = 2960;
export const EXPEDITION_WORLD_H = 9200;
const BASE_EXP_W = 1480;

// Shared 4-terrace vertical layout geometry (~4–5 min tactical ARPG adventure):
// Tier 1 (bottom):    y 3340 .. 4300  (cliff wall 3190 .. 3340)
// Tier 2 (lower-mid): y 2230 .. 3190  (cliff wall 2080 .. 2230)
// Tier 3 (upper-mid): y 1120 .. 2080  (cliff wall  970 .. 1120)
// Tier 4 (summit):    y  150 ..  970

/** Goiânia: diagonal solar plaza groves opening sweeping diagonal sprint corridors. */
function makeGoianiaLandmarks(yMin: number, yMax: number, flip = false): TerraceLandmarkDef[] {
  const span = yMax - yMin;
  return flip
    ? [
        { x: 1130, y: Math.round(yMax - span * 0.24), kind: 'treeB', colR: 42 },
        { x: 940, y: Math.round(yMax - span * 0.44), kind: 'bldgB', colR: 50 },
        { x: 520, y: Math.round(yMin + span * 0.42), kind: 'treeA', colR: 42 },
        { x: 360, y: Math.round(yMin + span * 0.22), kind: 'bldgA', colR: 50 },
      ]
    : [
        { x: 350, y: Math.round(yMax - span * 0.24), kind: 'treeA', colR: 42 },
        { x: 540, y: Math.round(yMax - span * 0.44), kind: 'bldgA', colR: 50 },
        { x: 960, y: Math.round(yMin + span * 0.42), kind: 'treeB', colR: 42 },
        { x: 1120, y: Math.round(yMin + span * 0.22), kind: 'bldgB', colR: 50 },
      ];
}

/** Maré Alta: staggered stilt pier houses & mangrove pockets perched on dry banks flanking tidal channels. */
function makeRiverLandmarks(yMin: number, yMax: number, flip = false): TerraceLandmarkDef[] {
  return [
    { x: flip ? 385 : 1095, y: yMax - 195, kind: 'bldgA', colR: 50 },
    { x: flip ? 1085 : 395, y: yMax - 205, kind: 'treeA', colR: 42 },
    { x: flip ? 1010 : 470, y: yMin + 388, kind: 'bldgB', colR: 50 },
    { x: flip ? 415 : 1065, y: yMin + 108, kind: 'treeB', colR: 42 },
  ];
}

/** Serra do Fogo: asymmetric canyon rock/tree choke pockets funneling fights around volcanic ember vents. */
function makeFireLandmarks(yMin: number, yMax: number, flip = false): TerraceLandmarkDef[] {
  return [
    { x: flip ? 505 : 465, y: yMax - 255, kind: 'treeA', colR: 44 },
    { x: flip ? 1015 : 975, y: yMax - 275, kind: 'bldgA', colR: 50 },
    { x: flip ? 375 : 1045, y: yMin + 415, kind: 'bldgB', colR: 50 },
    { x: flip ? 995 : 485, y: yMin + 240, kind: 'treeB', colR: 44 },
  ];
}

/** Brasília: symmetrical-flank modernist pavilions framing ceremonial reflecting lanes. */
function makeCongressLandmarks(yMin: number, yMax: number, flip = false): TerraceLandmarkDef[] {
  return [
    { x: 375, y: yMax - 255, kind: 'bldgA', colR: 50 },
    { x: 1105, y: yMax - 255, kind: 'bldgB', colR: 50 },
    { x: 375, y: yMin + 255, kind: flip ? 'treeA' : 'bldgB', colR: flip ? 42 : 50 },
    { x: 1105, y: yMin + 255, kind: flip ? 'treeB' : 'bldgA', colR: flip ? 42 : 50 },
  ];
}

export const EXPEDITIONS: Record<MapId, ExpeditionDef> = {
  goiania: {
    mapId: 'goiania',
    chapterNum: 1,
    title: { pt: 'Ato I: Trilha do Cerrado Solar', en: 'Act I: Solar Cerrado Trail' },
    subtitle: { pt: 'Reconhecimento em Goiânia • 4 Terraços', en: 'Goiânia Field Recon • 4 Terraces' },
    introBrief: {
      pt: 'Suba os 4 terraços até o Mirante da Prefeitura, saqueie Baús Solares, enfrente Capitães de Elite e libere o Mandato de Goiânia!',
      en: 'Ascend 4 terraces to City Hall Overlook, loot Solar Chests, defeat Elite Captains, and unlock the Goiânia Mandate!',
    },
    victoryBrief: {
      pt: 'O Fiscal do Cartório recuou! As ruas de Goiânia agora estão abertas para o Mandato Solar (Ato II).',
      en: 'The Red-Tape Inspector retreated! Goiânia’s streets are now open for the Solar Mandate (Act II).',
    },
    worldWidth: EXPEDITION_WORLD_W,
    worldHeight: EXPEDITION_WORLD_H,
    palette: {
      bgHex: '#17231f',
      cliffTint: 0x9fb59d,
      floorTint: 0xe6f2e1,
      ambientColor: 0xfde68a,
      ambientAlpha: 0.08,
      pathColor: 0x94a398,
      accentColor: 0x34d399,
    },
    tiers: [
      {
        index: 1,
        name: { pt: 'Terraço 1 • Calçadão Cinza', en: 'Terrace 1 • Grey Promenade' },
        storyBeat: {
          pt: 'Explore os corredores laterais atrás de Baús Solares e derrote o Capitão Lobista para liberar a escada!',
          en: 'Scout the side lanes for Solar Chests and defeat the Elite Lobbyist guarding the ladder!',
        },
        yMin: 3340,
        yMax: 4300,
        campPos: { x: 740, y: 4175 },
        ladderUp: { id: 'goi_lad_1', x: 860, bottomY: 3350, topY: 3175 },
        landmarks: makeGoianiaLandmarks(3340, 4300, false),
        hazards: [
          { kind: 'wind_pad', x: 740, y: 4005, r: 52 },
          { kind: 'wind_pad', x: 365, y: 3625, r: 52 },
          { kind: 'wind_pad', x: 1095, y: 3930, r: 52 },
        ],
        nodes: [
          {
            id: 'goi_n1',
            name: { pt: 'Semente de Ipê Solar', en: 'Solar Ipê Seed Pod' },
            x: 235,
            y: 3965,
            shards: 7,
            xp: 35,
            gratitude: 12,
          },
          {
            id: 'goi_n2',
            name: { pt: 'Painel de Bairro', en: 'Neighborhood Solar Cell' },
            x: 1245,
            y: 3760,
            shards: 8,
            xp: 40,
            gratitude: 14,
          },
          {
            id: 'goi_c1',
            name: { pt: 'Baú Solar do Calçadão', en: 'Promenade Solar Chest' },
            x: 215,
            y: 3485,
            shards: 18,
            xp: 65,
            gratitude: 22,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'lobbyist', x: 640, y: 3920 },
          { kind: 'lobbyist', x: 845, y: 3905 },
          { kind: 'disinfo_bot', x: 260, y: 3760 },
          { kind: 'lobbyist', x: 1205, y: 3630 },
          { kind: 'disinfo_bot', x: 720, y: 3640 },
          { kind: 'lobbyist', x: 690, y: 3465 },
          { kind: 'lobbyist', x: 875, y: 3455, isElite: true },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Praça das Filas', en: 'Terrace 2 • Queue Square' },
        storyBeat: {
          pt: 'Influenciadores blindam Mercenários! Use a Lança (Skill 2) para perfurar escudos e recarregue o Frasco no acampamento.',
          en: 'Influencers shield Mercenaries! Pierce shields with Transparency Lance (Skill 2) and refill your Flask at camp.',
        },
        yMin: 2230,
        yMax: 3190,
        campPos: { x: 975, y: 3095 },
        ladderUp: { id: 'goi_lad_2', x: 600, bottomY: 2240, topY: 2065 },
        landmarks: makeGoianiaLandmarks(2230, 3190, true),
        hazards: [
          { kind: 'wind_pad', x: 420, y: 2945, r: 52 },
          { kind: 'wind_pad', x: 740, y: 2690, r: 52 },
          { kind: 'wind_pad', x: 1070, y: 2435, r: 52 },
        ],
        nodes: [
          {
            id: 'goi_n3',
            name: { pt: 'Semente de Ipê Solar', en: 'Solar Ipê Seed Pod' },
            x: 230,
            y: 2880,
            shards: 9,
            xp: 45,
            gratitude: 15,
          },
          {
            id: 'goi_n4',
            name: { pt: 'Terminal Cívico', en: 'Civic Data Node' },
            x: 1250,
            y: 2610,
            shards: 10,
            xp: 50,
            gratitude: 16,
          },
          {
            id: 'goi_c2',
            name: { pt: 'Baú Solar da Praça', en: 'Square Solar Chest' },
            x: 1255,
            y: 2360,
            shards: 20,
            xp: 75,
            gratitude: 24,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'mercenary', x: 615, y: 2840 },
          { kind: 'lobbyist', x: 860, y: 2805 },
          { kind: 'influencer', x: 300, y: 2645 },
          { kind: 'mercenary', x: 240, y: 2530 },
          { kind: 'disinfo_bot', x: 1185, y: 2515 },
          { kind: 'influencer', x: 750, y: 2535 },
          { kind: 'mercenary', x: 525, y: 2375 },
          { kind: 'mercenary', x: 645, y: 2340, isElite: true },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Jardins da Câmara', en: 'Terrace 3 • Council Gardens' },
        storyBeat: {
          pt: 'Tropa de Choque e Bots bloqueiam os jardins. Quebre a guarda com Impacto Cívico (Skill 3) e use as ilhas como cobertura!',
          en: 'Riot Enforcers and Bots guard the gardens. Break guard with Civic Slam (Skill 3) and weave around cover!',
        },
        yMin: 1120,
        yMax: 2080,
        campPos: { x: 485, y: 1985 },
        ladderUp: { id: 'goi_lad_3', x: 740, bottomY: 1130, topY: 955 },
        landmarks: makeGoianiaLandmarks(1120, 2080, false),
        hazards: [
          { kind: 'wind_pad', x: 960, y: 1875, r: 52 },
          { kind: 'wind_pad', x: 445, y: 1410, r: 52 },
          { kind: 'wind_pad', x: 985, y: 1225, r: 52 },
        ],
        nodes: [
          {
            id: 'goi_n5',
            name: { pt: 'Painel Comunitário', en: 'Community Solar Panel' },
            x: 1240,
            y: 1795,
            shards: 11,
            xp: 55,
            gratitude: 18,
          },
          {
            id: 'goi_n6',
            name: { pt: 'Terminal Cívico', en: 'Civic Data Node' },
            x: 240,
            y: 1510,
            shards: 12,
            xp: 60,
            gratitude: 18,
          },
          {
            id: 'goi_c3',
            name: { pt: 'Baú Solar dos Jardins', en: 'Gardens Solar Chest' },
            x: 225,
            y: 1245,
            shards: 24,
            xp: 90,
            gratitude: 28,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 675, y: 1760 },
          { kind: 'disinfo_bot', x: 865, y: 1735 },
          { kind: 'mercenary', x: 1210, y: 1615 },
          { kind: 'influencer', x: 1150, y: 1510 },
          { kind: 'lobbyist', x: 270, y: 1410 },
          { kind: 'mercenary', x: 740, y: 1455 },
          { kind: 'influencer', x: 620, y: 1265 },
          { kind: 'enforcer', x: 765, y: 1235, isElite: true },
        ],
      },
      {
        index: 4,
        name: { pt: 'Terraço 4 • Mirante da Prefeitura', en: 'Terrace 4 • City Hall Overlook' },
        storyBeat: {
          pt: 'O Fiscal do Cartório aguarda no topo! Abaixo de 50% de HP ele entra em fúria — guarde o DASH e o Frasco Solar!',
          en: 'The Red-Tape Inspector awaits at the summit! Below 50% HP he enrages — time your DASH and Solar Flask!',
        },
        yMin: 150,
        yMax: 970,
        campPos: { x: 625, y: 880 },
        landmarks: [
          { x: 340, y: 635, kind: 'treeA', colR: 42 },
          { x: 1140, y: 545, kind: 'treeB', colR: 42 },
        ],
        hazards: [
          { kind: 'wind_pad', x: 910, y: 805, r: 52 },
          { kind: 'wind_pad', x: 350, y: 420, r: 52 },
          { kind: 'wind_pad', x: 1130, y: 365, r: 52 },
        ],
        nodes: [
          {
            id: 'goi_n7',
            name: { pt: 'Flor de Ipê Radiante', en: 'Radiant Ipê Bloom' },
            x: 1245,
            y: 740,
            shards: 14,
            xp: 75,
            gratitude: 24,
          },
          {
            id: 'goi_c4',
            name: { pt: 'Baú do Mirante', en: 'Overlook Solar Chest' },
            x: 235,
            y: 740,
            shards: 26,
            xp: 95,
            gratitude: 30,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 525, y: 660 },
          { kind: 'influencer', x: 740, y: 615 },
          { kind: 'mercenary', x: 960, y: 660 },
        ],
        lieutenant: {
          name: { pt: 'Fiscal do Cartório', en: 'Red-Tape Inspector' },
          subtitle: { pt: 'Tenente do Terraço • Chefe do Ato I', en: 'Terrace Lieutenant • Act I Boss' },
          textureKey: 'enemy_boss',
          tint: 0xffe4b5,
          x: 740,
          y: 340,
          maxHp: 1320,
          damage: 22,
          speed: 82,
          guaranteedDropId: 'visor_cerrado_hud',
        },
      },
    ],
    clearReward: {
      metaGratitude: 65,
      solarShards: 42,
      guaranteedGearId: 'visor_cerrado_hud',
    },
  },

  river: {
    mapId: 'river',
    chapterNum: 2,
    title: { pt: 'Ato I: Palafitas da Maré Alta', en: 'Act I: High-Tide Stilts' },
    subtitle: { pt: 'Reconhecimento em Maré Alta • 4 Terraços', en: 'Maré Alta Field Recon • 4 Terraces' },
    introBrief: {
      pt: 'Atravesse os 4 terraços de trapiches e diques de Maré Alta, saqueie os Baús das Marés e abra o Mandato do Estado!',
      en: 'Cross 4 stilt-pier terraces and dykes of Maré Alta, loot Tidal Chests, and open the State Mandate!',
    },
    victoryBrief: {
      pt: 'O Capataz do Aterro caiu e os canais voltaram a respirar! O Ato II (Mandato de Maré Alta) está liberado.',
      en: 'The Landfill Foreman fell and the creeks breathe again! Act II (Maré Alta Mandate) is unlocked.',
    },
    worldWidth: EXPEDITION_WORLD_W,
    worldHeight: EXPEDITION_WORLD_H,
    palette: {
      bgHex: '#10242b',
      cliffTint: 0x7cb8b0,
      floorTint: 0xcbe8e2,
      ambientColor: 0x38bdf8,
      ambientAlpha: 0.1,
      pathColor: 0x8a6d4b,
      accentColor: 0x38bdf8,
    },
    tiers: [
      {
        index: 1,
        name: { pt: 'Terraço 1 • Trapiche da Feira', en: 'Terrace 1 • Market Pier' },
        storyBeat: {
          pt: 'Grileiros e Drones cercam o mercado flutuante. Explore as docas laterais atrás de mudas e do Baú das Marés!',
          en: 'Land Grabbers and Drones crowd the floating market. Check the side docks for saplings and a Solar Chest!',
        },
        yMin: 3340,
        yMax: 4300,
        campPos: { x: 740, y: 4175 },
        ladderUp: { id: 'riv_lad_1', x: 610, bottomY: 3350, topY: 3175 },
        landmarks: makeRiverLandmarks(3340, 4300, true),
        hazards: [
          { kind: 'tidal_water', x: 740, y: 3870, w: 1320, h: 88, bridgeX: 520, bridgeW: 156 },
          { kind: 'tidal_water', x: 740, y: 3585, w: 1320, h: 88, bridgeX: 940, bridgeW: 156 },
        ],
        nodes: [
          {
            id: 'riv_n1',
            name: { pt: 'Muda de Mangue', en: 'Mangrove Sapling' },
            x: 1245,
            y: 3960,
            shards: 10,
            xp: 45,
            gratitude: 14,
          },
          {
            id: 'riv_n2',
            name: { pt: 'Filtro de Igarapé', en: 'Creek Water Filter' },
            x: 235,
            y: 3755,
            shards: 11,
            xp: 50,
            gratitude: 16,
          },
          {
            id: 'riv_c1',
            name: { pt: 'Baú Solar do Trapiche', en: 'Pier Solar Chest' },
            x: 1255,
            y: 3495,
            shards: 22,
            xp: 75,
            gratitude: 24,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'lobbyist', x: 625, y: 3915, hpMult: 1.2 },
          { kind: 'disinfo_bot', x: 865, y: 3900, hpMult: 1.2 },
          { kind: 'lobbyist', x: 1210, y: 3725, hpMult: 1.2 },
          { kind: 'disinfo_bot', x: 270, y: 3630, hpMult: 1.2 },
          { kind: 'lobbyist', x: 740, y: 3645, hpMult: 1.25 },
          { kind: 'disinfo_bot', x: 725, y: 3465, hpMult: 1.25 },
          { kind: 'lobbyist', x: 590, y: 3445, hpMult: 1.25, isElite: true },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Passarela das Palafitas', en: 'Terrace 2 • Stilt Walkway' },
        storyBeat: {
          pt: 'Jagunços atiram da ponte enquanto o Coach de Palco amplia a defesa deles. Desvie no timing para OLÉ!',
          en: 'Hired Guns fire across the pier while Stage Coaches buff them. Time your Dash for an OLÉ!',
        },
        yMin: 2230,
        yMax: 3190,
        campPos: { x: 495, y: 3095 },
        ladderUp: { id: 'riv_lad_2', x: 880, bottomY: 2240, topY: 2065 },
        landmarks: makeRiverLandmarks(2230, 3190, false),
        hazards: [
          { kind: 'tidal_water', x: 740, y: 2760, w: 1320, h: 88, bridgeX: 950, bridgeW: 154 },
          { kind: 'tidal_water', x: 740, y: 2475, w: 1320, h: 88, bridgeX: 510, bridgeW: 154 },
        ],
        nodes: [
          {
            id: 'riv_n3',
            name: { pt: 'Muda de Mangue', en: 'Mangrove Sapling' },
            x: 1245,
            y: 2875,
            shards: 12,
            xp: 55,
            gratitude: 18,
          },
          {
            id: 'riv_n4',
            name: { pt: 'Caixa d’Água Solar', en: 'Solar Water Tank' },
            x: 235,
            y: 2605,
            shards: 13,
            xp: 60,
            gratitude: 18,
          },
          {
            id: 'riv_c2',
            name: { pt: 'Baú das Palafitas', en: 'Stilts Solar Chest' },
            x: 225,
            y: 2355,
            shards: 25,
            xp: 85,
            gratitude: 28,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'mercenary', x: 595, y: 2835, hpMult: 1.25 },
          { kind: 'lobbyist', x: 865, y: 2810, hpMult: 1.25 },
          { kind: 'influencer', x: 1185, y: 2630, hpMult: 1.25 },
          { kind: 'mercenary', x: 1240, y: 2525, hpMult: 1.25 },
          { kind: 'disinfo_bot', x: 270, y: 2505, hpMult: 1.25 },
          { kind: 'influencer', x: 745, y: 2530, hpMult: 1.25 },
          { kind: 'mercenary', x: 770, y: 2370, hpMult: 1.3 },
          { kind: 'mercenary', x: 895, y: 2345, hpMult: 1.3, isElite: true },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Comporta dos Canais', en: 'Terrace 3 • Canal Sluice' },
        storyBeat: {
          pt: 'Barqueiros Armados guardam as comportas! Derrube o Capitão Blindado para abrir caminho até o Dique.',
          en: 'Armed Boatmen hold the sluice gates! Defeat the Armored Captain to reach the Landfill Dyke.',
        },
        yMin: 1120,
        yMax: 2080,
        campPos: { x: 995, y: 1985 },
        ladderUp: { id: 'riv_lad_3', x: 740, bottomY: 1130, topY: 955 },
        landmarks: makeRiverLandmarks(1120, 2080, true),
        hazards: [
          { kind: 'tidal_water', x: 740, y: 1650, w: 1320, h: 88, bridgeX: 500, bridgeW: 150 },
          { kind: 'tidal_water', x: 740, y: 1365, w: 1320, h: 88, bridgeX: 960, bridgeW: 150 },
        ],
        nodes: [
          {
            id: 'riv_n5',
            name: { pt: 'Filtro de Igarapé', en: 'Creek Water Filter' },
            x: 240,
            y: 1790,
            shards: 14,
            xp: 65,
            gratitude: 20,
          },
          {
            id: 'riv_n6',
            name: { pt: 'Turbina de Maré', en: 'Tidal Micro-Turbine' },
            x: 1245,
            y: 1515,
            shards: 15,
            xp: 70,
            gratitude: 22,
          },
          {
            id: 'riv_c3',
            name: { pt: 'Baú da Comporta', en: 'Sluice Solar Chest' },
            x: 1255,
            y: 1250,
            shards: 28,
            xp: 100,
            gratitude: 32,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 645, y: 1755, hpMult: 1.3 },
          { kind: 'mercenary', x: 875, y: 1730, hpMult: 1.3 },
          { kind: 'disinfo_bot', x: 265, y: 1610, hpMult: 1.3 },
          { kind: 'influencer', x: 315, y: 1495, hpMult: 1.3 },
          { kind: 'mercenary', x: 1210, y: 1410, hpMult: 1.3 },
          { kind: 'enforcer', x: 740, y: 1455, hpMult: 1.35 },
          { kind: 'influencer', x: 610, y: 1260, hpMult: 1.35 },
          { kind: 'enforcer', x: 765, y: 1235, hpMult: 1.35, isElite: true },
        ],
      },
      {
        index: 4,
        name: { pt: 'Terraço 4 • Dique do Aterro', en: 'Terrace 4 • Landfill Dyke' },
        storyBeat: {
          pt: 'Barqueiros Armados e o Capataz do Aterro defendem a barragem ilegal. Derrube-os para libertar o rio!',
          en: 'Armed Boatmen and the Landfill Foreman hold the illegal dam. Bring them down to free the river!',
        },
        yMin: 150,
        yMax: 970,
        campPos: { x: 855, y: 880 },
        landmarks: [
          { x: 355, y: 625, kind: 'bldgA', colR: 48 },
          { x: 1125, y: 615, kind: 'bldgB', colR: 48 },
        ],
        hazards: [
          { kind: 'tidal_water', x: 740, y: 500, w: 1320, h: 84, bridgeX: 740, bridgeW: 210 },
          { kind: 'tidal_water', x: 315, y: 315, w: 380, h: 110, bridgeX: 315, bridgeW: 110 },
          { kind: 'tidal_water', x: 1165, y: 315, w: 380, h: 110, bridgeX: 1165, bridgeW: 110 },
        ],
        nodes: [
          {
            id: 'riv_n7',
            name: { pt: 'Açaí Solar Silvestre', en: 'Wild Solar Açaí' },
            x: 235,
            y: 740,
            shards: 17,
            xp: 85,
            gratitude: 26,
          },
          {
            id: 'riv_c4',
            name: { pt: 'Baú do Dique', en: 'Dyke Solar Chest' },
            x: 1245,
            y: 740,
            shards: 32,
            xp: 110,
            gratitude: 34,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 520, y: 655, hpMult: 1.35 },
          { kind: 'influencer', x: 740, y: 615, hpMult: 1.3 },
          { kind: 'mercenary', x: 965, y: 655, hpMult: 1.35 },
        ],
        lieutenant: {
          name: { pt: 'Capataz do Aterro', en: 'Landfill Foreman' },
          subtitle: { pt: 'Tenente das Marés • Chefe do Ato I', en: 'Tidal Lieutenant • Act I Boss' },
          textureKey: 'river_boss_aterro',
          tint: 0xd6f3eb,
          x: 740,
          y: 340,
          maxHp: 1680,
          damage: 26,
          speed: 86,
          guaranteedDropId: 'mantle_mares',
        },
      },
    ],
    clearReward: {
      metaGratitude: 85,
      solarShards: 54,
      guaranteedGearId: 'mantle_mares',
    },
  },

  fire: {
    mapId: 'fire',
    chapterNum: 3,
    title: { pt: 'Ato I: Escalada da Serra do Fogo', en: 'Act I: Fire Ridge Ascent' },
    subtitle: { pt: 'Reconhecimento na Serra do Fogo • 4 Terraços', en: 'Serra do Fogo Recon • 4 Terraces' },
    introBrief: {
      pt: 'Suba os 4 terraços da encosta queimada até a Torre da Serra, desmonte a vanguarda do garimpo e libere a Força-Tarefa Federal!',
      en: 'Climb 4 charred ridge terraces to Summit Watchtower, dismantle the mining vanguard, and unlock the Federal Task Force!',
    },
    victoryBrief: {
      pt: 'A vanguarda da draga foi neutralizada! A Serra do Fogo agora está pronta para o Ato II (Mandato da Floresta).',
      en: 'The dredge vanguard is neutralized! Serra do Fogo is ready for Act II (Forest Mandate).',
    },
    worldWidth: EXPEDITION_WORLD_W,
    worldHeight: EXPEDITION_WORLD_H,
    palette: {
      bgHex: '#231712',
      cliffTint: 0xc28a6b,
      floorTint: 0xf2d5be,
      ambientColor: 0xfb923c,
      ambientAlpha: 0.11,
      pathColor: 0x6b4f3d,
      accentColor: 0xf97316,
    },
    tiers: [
      {
        index: 1,
        name: { pt: 'Terraço 1 • Trilha de Cinzas', en: 'Terrace 1 • Ash Trail' },
        storyBeat: {
          pt: 'Escavadeiras e Drones patrulham a borda da mata. Colete kits de brigadista e saqueie o Baú da Trilha!',
          en: 'Excavators and Drones patrol the forest edge. Collect firebreak kits and raid the trail Solar Chest!',
        },
        yMin: 3340,
        yMax: 4300,
        campPos: { x: 740, y: 4175 },
        ladderUp: { id: 'fir_lad_1', x: 870, bottomY: 3350, topY: 3175 },
        landmarks: makeFireLandmarks(3340, 4300, false),
        hazards: [
          { kind: 'ember_vent', x: 740, y: 4015, r: 68, phaseOffsetSec: 0 },
          { kind: 'ember_vent', x: 430, y: 3775, r: 70, phaseOffsetSec: 1.5 },
          { kind: 'ember_vent', x: 1020, y: 3500, r: 68, phaseOffsetSec: 3.0 },
        ],
        nodes: [
          {
            id: 'fir_n1',
            name: { pt: 'Kit Brigadista', en: 'Firebreak Kit' },
            x: 235,
            y: 3960,
            shards: 13,
            xp: 60,
            gratitude: 18,
          },
          {
            id: 'fir_n2',
            name: { pt: 'Sensor de Mata', en: 'Canopy Sensor' },
            x: 1245,
            y: 3750,
            shards: 14,
            xp: 65,
            gratitude: 20,
          },
          {
            id: 'fir_c1',
            name: { pt: 'Baú da Brigada', en: 'Ranger Solar Chest' },
            x: 225,
            y: 3490,
            shards: 26,
            xp: 90,
            gratitude: 28,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'lobbyist', x: 635, y: 3915, hpMult: 1.45 },
          { kind: 'disinfo_bot', x: 860, y: 3895, hpMult: 1.4 },
          { kind: 'lobbyist', x: 270, y: 3745, hpMult: 1.45 },
          { kind: 'mercenary', x: 1210, y: 3625, hpMult: 1.45 },
          { kind: 'disinfo_bot', x: 740, y: 3640, hpMult: 1.45 },
          { kind: 'lobbyist', x: 715, y: 3465, hpMult: 1.5 },
          { kind: 'mercenary', x: 885, y: 3445, hpMult: 1.5, isElite: true },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Acampamento de Borda', en: 'Terrace 2 • Ridge Camp' },
        storyBeat: {
          pt: 'Seguranças do Garimpo e Certificadores Falsos protegem o combustível. Quebre o elo de escudo primeiro!',
          en: 'Mine Guards and Fake Certifiers guard the fuel line. Break the shield-buffer first!',
        },
        yMin: 2230,
        yMax: 3190,
        campPos: { x: 985, y: 3095 },
        ladderUp: { id: 'fir_lad_2', x: 600, bottomY: 2240, topY: 2065 },
        landmarks: makeFireLandmarks(2230, 3190, true),
        hazards: [
          { kind: 'ember_vent', x: 740, y: 2925, r: 70, phaseOffsetSec: 0.4 },
          { kind: 'ember_vent', x: 585, y: 2645, r: 68, phaseOffsetSec: 1.9 },
          { kind: 'ember_vent', x: 1020, y: 2620, r: 70, phaseOffsetSec: 3.3 },
          { kind: 'ember_vent', x: 790, y: 2370, r: 66, phaseOffsetSec: 1.1 },
        ],
        nodes: [
          {
            id: 'fir_n3',
            name: { pt: 'Kit Brigadista', en: 'Firebreak Kit' },
            x: 235,
            y: 2875,
            shards: 15,
            xp: 70,
            gratitude: 22,
          },
          {
            id: 'fir_n4',
            name: { pt: 'Semente da Amazônia', en: 'Amazon Seed Capsule' },
            x: 1245,
            y: 2610,
            shards: 16,
            xp: 75,
            gratitude: 22,
          },
          {
            id: 'fir_c2',
            name: { pt: 'Baú do Garimpo', en: 'Ridge Solar Chest' },
            x: 1255,
            y: 2355,
            shards: 30,
            xp: 105,
            gratitude: 32,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'mercenary', x: 610, y: 2835, hpMult: 1.5 },
          { kind: 'influencer', x: 855, y: 2805, hpMult: 1.5 },
          { kind: 'mercenary', x: 265, y: 2625, hpMult: 1.5 },
          { kind: 'disinfo_bot', x: 310, y: 2515, hpMult: 1.5 },
          { kind: 'mercenary', x: 1195, y: 2505, hpMult: 1.5 },
          { kind: 'influencer', x: 745, y: 2530, hpMult: 1.5 },
          { kind: 'enforcer', x: 525, y: 2375, hpMult: 1.55 },
          { kind: 'mercenary', x: 640, y: 2345, hpMult: 1.55, isElite: true },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Encosta da Draga', en: 'Terrace 3 • Dredge Slope' },
        storyBeat: {
          pt: 'Blindados do Garimpo fecham a subida! Use Impacto Cívico para atordoar e avance pelos flancos.',
          en: 'Armored Miners block the ascent! Stun them with Civic Slam and push through the side lanes.',
        },
        yMin: 1120,
        yMax: 2080,
        campPos: { x: 485, y: 1985 },
        ladderUp: { id: 'fir_lad_3', x: 740, bottomY: 1130, topY: 955 },
        landmarks: makeFireLandmarks(1120, 2080, false),
        hazards: [
          { kind: 'ember_vent', x: 740, y: 1845, r: 70, phaseOffsetSec: 0.2 },
          { kind: 'ember_vent', x: 450, y: 1580, r: 70, phaseOffsetSec: 1.7 },
          { kind: 'ember_vent', x: 965, y: 1345, r: 68, phaseOffsetSec: 3.1 },
        ],
        nodes: [
          {
            id: 'fir_n5',
            name: { pt: 'Sensor de Mata', en: 'Canopy Sensor' },
            x: 1245,
            y: 1795,
            shards: 17,
            xp: 80,
            gratitude: 24,
          },
          {
            id: 'fir_n6',
            name: { pt: 'Semente da Amazônia', en: 'Amazon Seed Capsule' },
            x: 240,
            y: 1510,
            shards: 18,
            xp: 85,
            gratitude: 26,
          },
          {
            id: 'fir_c3',
            name: { pt: 'Baú da Encosta', en: 'Slope Solar Chest' },
            x: 225,
            y: 1245,
            shards: 34,
            xp: 120,
            gratitude: 36,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 660, y: 1755, hpMult: 1.55 },
          { kind: 'disinfo_bot', x: 870, y: 1730, hpMult: 1.55 },
          { kind: 'mercenary', x: 1210, y: 1610, hpMult: 1.55 },
          { kind: 'influencer', x: 1150, y: 1495, hpMult: 1.55 },
          { kind: 'enforcer', x: 265, y: 1410, hpMult: 1.55 },
          { kind: 'mercenary', x: 740, y: 1455, hpMult: 1.6 },
          { kind: 'influencer', x: 615, y: 1265, hpMult: 1.6 },
          { kind: 'enforcer', x: 765, y: 1235, hpMult: 1.6, isElite: true },
        ],
      },
      {
        index: 4,
        name: { pt: 'Terraço 4 • Torre da Serra', en: 'Terrace 4 • Summit Watchtower' },
        storyBeat: {
          pt: 'Blindados do Garimpo e o Capataz da Draga seguram a torre! Cuidado com a fúria incendiária na Fase 2!',
          en: 'Armored Miners and the Dredge Foreman hold the watchtower! Watch out for fiery Phase 2 slams!',
        },
        yMin: 150,
        yMax: 970,
        campPos: { x: 625, y: 880 },
        landmarks: [
          { x: 350, y: 580, kind: 'treeA', colR: 44 },
          { x: 1130, y: 580, kind: 'treeB', colR: 44 },
        ],
        hazards: [
          { kind: 'ember_vent', x: 485, y: 435, r: 68, phaseOffsetSec: 0 },
          { kind: 'ember_vent', x: 995, y: 435, r: 68, phaseOffsetSec: 1.8 },
          { kind: 'ember_vent', x: 740, y: 740, r: 70, phaseOffsetSec: 3.2 },
        ],
        nodes: [
          {
            id: 'fir_n7',
            name: { pt: 'Cristal de Chuva Solar', en: 'Solar Rain Crystal' },
            x: 1245,
            y: 740,
            shards: 20,
            xp: 100,
            gratitude: 30,
          },
          {
            id: 'fir_c4',
            name: { pt: 'Baú da Torre', en: 'Watchtower Solar Chest' },
            x: 235,
            y: 740,
            shards: 36,
            xp: 130,
            gratitude: 40,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 515, y: 655, hpMult: 1.6 },
          { kind: 'influencer', x: 740, y: 615, hpMult: 1.6 },
          { kind: 'enforcer', x: 965, y: 655, hpMult: 1.6 },
        ],
        lieutenant: {
          name: { pt: 'Capataz da Draga', en: 'Dredge Foreman' },
          subtitle: { pt: 'Tenente da Serra • Chefe do Ato I', en: 'Ridge Lieutenant • Act I Boss' },
          textureKey: 'fire_boss_atravessador',
          tint: 0xfdba74,
          x: 740,
          y: 340,
          maxHp: 2050,
          damage: 30,
          speed: 90,
          guaranteedDropId: 'tool_lanca_chuva',
        },
      },
    ],
    clearReward: {
      metaGratitude: 105,
      solarShards: 68,
      guaranteedGearId: 'tool_lanca_chuva',
    },
  },

  congress: {
    mapId: 'congress',
    chapterNum: 4,
    title: { pt: 'Ato I: Marcha na Esplanada', en: 'Act I: Esplanade March' },
    subtitle: { pt: 'Reconhecimento em Brasília • 4 Terraços', en: 'Brasília Field Recon • 4 Terraces' },
    introBrief: {
      pt: 'Avance pelos 4 terraços de mármore da Esplanada até a Rampa do Plenário para abrir a votação final da Reforma 2030!',
      en: 'Advance up 4 marble terraces of the Esplanade to the Congress Ramp to open the final Reform 2030 vote!',
    },
    victoryBrief: {
      pt: 'A Rampa do Plenário é do povo! Entre no Ato II (Mandato da Presidência) para aprovar o Brasil Solarpunk 2030!',
      en: 'The Congress Ramp belongs to the people! Enter Act II (Presidency Mandate) to pass Solarpunk Brazil 2030!',
    },
    worldWidth: EXPEDITION_WORLD_W,
    worldHeight: EXPEDITION_WORLD_H,
    palette: {
      bgHex: '#192229',
      cliffTint: 0xcbd5e1,
      floorTint: 0xf1f5f9,
      ambientColor: 0xfacc15,
      ambientAlpha: 0.09,
      pathColor: 0x94a3b8,
      accentColor: 0xfacc15,
    },
    tiers: [
      {
        index: 1,
        name: { pt: 'Terraço 1 • Alameda dos Ministérios', en: 'Terrace 1 • Ministries Walk' },
        storyBeat: {
          pt: 'Assessores e Drones bloqueiam os dossiês abertos. Limpe a alameda e encontre o Baú dos Ministérios!',
          en: 'Staffers and Drones block the open-budget dossiers. Clear the promenade and loot the Ministries Chest!',
        },
        yMin: 3340,
        yMax: 4300,
        campPos: { x: 740, y: 4175 },
        ladderUp: { id: 'con_lad_1', x: 740, bottomY: 3350, topY: 3175 },
        landmarks: makeCongressLandmarks(3340, 4300, false),
        hazards: [
          { kind: 'laser_pillar', x: 740, y: 3825, length: 165, rotSpeed: 0.72, startAngle: 0 },
          { kind: 'laser_pillar', x: 560, y: 3555, length: 145, rotSpeed: -0.78, startAngle: 1.57 },
          { kind: 'laser_pillar', x: 960, y: 3555, length: 145, rotSpeed: 0.78, startAngle: 3.14 },
        ],
        nodes: [
          {
            id: 'con_n1',
            name: { pt: 'Dossiê Aberto', en: 'Open-Budget Dossier' },
            x: 235,
            y: 3960,
            shards: 16,
            xp: 75,
            gratitude: 22,
          },
          {
            id: 'con_n2',
            name: { pt: 'Petição Popular', en: "People's Petition" },
            x: 1245,
            y: 3755,
            shards: 18,
            xp: 80,
            gratitude: 24,
          },
          {
            id: 'con_c1',
            name: { pt: 'Baú dos Ministérios', en: 'Ministries Solar Chest' },
            x: 225,
            y: 3490,
            shards: 32,
            xp: 110,
            gratitude: 34,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'lobbyist', x: 630, y: 3915, hpMult: 1.7 },
          { kind: 'disinfo_bot', x: 860, y: 3900, hpMult: 1.65 },
          { kind: 'mercenary', x: 270, y: 3745, hpMult: 1.7 },
          { kind: 'lobbyist', x: 1210, y: 3630, hpMult: 1.7 },
          { kind: 'disinfo_bot', x: 740, y: 3640, hpMult: 1.7 },
          { kind: 'mercenary', x: 620, y: 3465, hpMult: 1.75 },
          { kind: 'enforcer', x: 760, y: 3445, hpMult: 1.7, isElite: true },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Espelho d’Água', en: 'Terrace 2 • Reflecting Pool Terrace' },
        storyBeat: {
          pt: 'Drones Atiradores e Influenciadores dominam o espelho d’água. Desvie dos lasers vermelhos!',
          en: 'Shooter Drones and Capital Influencers dominate the reflecting pool. Dodge the red sightlines!',
        },
        yMin: 2230,
        yMax: 3190,
        campPos: { x: 855, y: 3095 },
        ladderUp: { id: 'con_lad_2', x: 860, bottomY: 2240, topY: 2065 },
        landmarks: makeCongressLandmarks(2230, 3190, true),
        hazards: [
          { kind: 'laser_pillar', x: 575, y: 2745, length: 155, rotSpeed: 0.78, startAngle: 0.4 },
          { kind: 'laser_pillar', x: 905, y: 2745, length: 155, rotSpeed: -0.78, startAngle: 2.6 },
          { kind: 'laser_pillar', x: 645, y: 2445, length: 150, rotSpeed: 0.85, startAngle: 1.2 },
        ],
        nodes: [
          {
            id: 'con_n3',
            name: { pt: 'Dossiê Aberto', en: 'Open-Budget Dossier' },
            x: 235,
            y: 2875,
            shards: 18,
            xp: 85,
            gratitude: 25,
          },
          {
            id: 'con_n4',
            name: { pt: 'Terminal Transparência', en: 'Transparency Terminal' },
            x: 1245,
            y: 2610,
            shards: 20,
            xp: 90,
            gratitude: 26,
          },
          {
            id: 'con_c2',
            name: { pt: 'Baú do Espelho d’Água', en: 'Reflecting Pool Chest' },
            x: 1255,
            y: 2355,
            shards: 36,
            xp: 125,
            gratitude: 38,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'mercenary', x: 605, y: 2835, hpMult: 1.75 },
          { kind: 'influencer', x: 855, y: 2805, hpMult: 1.75 },
          { kind: 'mercenary', x: 265, y: 2625, hpMult: 1.75 },
          { kind: 'disinfo_bot', x: 310, y: 2515, hpMult: 1.75 },
          { kind: 'mercenary', x: 1195, y: 2505, hpMult: 1.75 },
          { kind: 'influencer', x: 745, y: 2530, hpMult: 1.75 },
          { kind: 'mercenary', x: 750, y: 2375, hpMult: 1.8 },
          { kind: 'mercenary', x: 885, y: 2345, hpMult: 1.8, isElite: true },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Salão Negro', en: 'Terrace 3 • Marble Concourse' },
        storyBeat: {
          pt: 'A guarda de elite do lobby fecha o salão! Combine Lança + Impacto para abrir a escada do Plenário.',
          en: 'The lobby’s elite guard locks down the concourse! Chain Lance + Slam to unlock the Congress stairs.',
        },
        yMin: 1120,
        yMax: 2080,
        campPos: { x: 975, y: 1985 },
        ladderUp: { id: 'con_lad_3', x: 740, bottomY: 1130, topY: 955 },
        landmarks: makeCongressLandmarks(1120, 2080, false),
        hazards: [
          { kind: 'laser_pillar', x: 740, y: 1635, length: 170, rotSpeed: 0.82, startAngle: 0 },
          { kind: 'laser_pillar', x: 555, y: 1365, length: 150, rotSpeed: -0.88, startAngle: 0.9 },
          { kind: 'laser_pillar', x: 945, y: 1365, length: 150, rotSpeed: 0.88, startAngle: 2.4 },
        ],
        nodes: [
          {
            id: 'con_n5',
            name: { pt: 'Terminal Transparência', en: 'Transparency Terminal' },
            x: 1245,
            y: 1795,
            shards: 22,
            xp: 95,
            gratitude: 28,
          },
          {
            id: 'con_n6',
            name: { pt: 'Petição Popular', en: "People's Petition" },
            x: 240,
            y: 1510,
            shards: 22,
            xp: 100,
            gratitude: 30,
          },
          {
            id: 'con_c3',
            name: { pt: 'Baú do Salão', en: 'Concourse Solar Chest' },
            x: 225,
            y: 1245,
            shards: 40,
            xp: 140,
            gratitude: 42,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 660, y: 1755, hpMult: 1.8 },
          { kind: 'mercenary', x: 870, y: 1730, hpMult: 1.8 },
          { kind: 'disinfo_bot', x: 1210, y: 1610, hpMult: 1.8 },
          { kind: 'influencer', x: 1150, y: 1495, hpMult: 1.8 },
          { kind: 'enforcer', x: 265, y: 1410, hpMult: 1.8 },
          { kind: 'mercenary', x: 740, y: 1455, hpMult: 1.85 },
          { kind: 'influencer', x: 615, y: 1265, hpMult: 1.85 },
          { kind: 'enforcer', x: 765, y: 1235, hpMult: 1.85, isElite: true },
        ],
      },
      {
        index: 4,
        name: { pt: 'Terraço 4 • Rampa do Plenário', en: 'Terrace 4 • Congress Ramp' },
        storyBeat: {
          pt: 'O Chefe de Gabinete Sombra tenta trancar a rampa. Vença a Fase 2 dele para abrir o Plenário!',
          en: 'The Shadow Chief of Staff tries to lock the ramp. Conquer his Phase 2 to open the Floor!',
        },
        yMin: 150,
        yMax: 970,
        campPos: { x: 625, y: 880 },
        landmarks: [
          { x: 350, y: 615, kind: 'bldgA', colR: 50 },
          { x: 1130, y: 615, kind: 'bldgB', colR: 50 },
        ],
        hazards: [
          { kind: 'laser_pillar', x: 485, y: 455, length: 150, rotSpeed: 0.82, startAngle: 0.3 },
          { kind: 'laser_pillar', x: 995, y: 455, length: 150, rotSpeed: -0.82, startAngle: 2.8 },
          { kind: 'laser_pillar', x: 895, y: 745, length: 130, rotSpeed: 0.75, startAngle: 1.5 },
        ],
        nodes: [
          {
            id: 'con_n7',
            name: { pt: 'Constituição Solar', en: 'Solar Charter Node' },
            x: 1245,
            y: 740,
            shards: 26,
            xp: 120,
            gratitude: 36,
          },
          {
            id: 'con_c4',
            name: { pt: 'Baú da República Solar', en: 'Solar Republic Chest' },
            x: 235,
            y: 740,
            shards: 44,
            xp: 150,
            gratitude: 48,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 515, y: 655, hpMult: 1.85 },
          { kind: 'influencer', x: 740, y: 615, hpMult: 1.85 },
          { kind: 'mercenary', x: 965, y: 655, hpMult: 1.85 },
        ],
        lieutenant: {
          name: { pt: 'Chefe de Gabinete Sombra', en: 'Shadow Chief of Staff' },
          subtitle: { pt: 'Guardião da Rampa • Chefe do Ato I', en: 'Ramp Guardian • Act I Boss' },
          textureKey: 'congress_boss_relator',
          tint: 0xe2e8f0,
          x: 740,
          y: 340,
          maxHp: 2480,
          damage: 34,
          speed: 94,
          guaranteedDropId: 'emblem_republica_solar',
        },
      },
    ],
    clearReward: {
      metaGratitude: 135,
      solarShards: 88,
      guaranteedGearId: 'emblem_republica_solar',
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // CHAPTER 5 — CHAPADA DO SOL (Caatinga • Wind Pads + Sun-Glare Vents)
  // ═══════════════════════════════════════════════════════════════════════════
  caatinga: {
    mapId: 'caatinga',
    chapterNum: 5,
    title: { pt: 'Ato I: Trilha da Chapada do Sol', en: 'Act I: Chapada do Sol Trail' },
    subtitle: { pt: 'Reconhecimento na Caatinga • 4 Terraços', en: 'Caatinga Field Recon • 4 Terraces' },
    introBrief: {
      pt: 'Suba a chapada, abra cisternas comunitárias, enfrente o Capataz da Seca e libere o Consórcio do Semiárido!',
      en: 'Climb the sandstone mesa, open rainwater cisterns, defeat the Drought Foreman & unlock the Semi-Arid Consortium!',
    },
    victoryBrief: {
      pt: 'O Capataz da Seca recuou! Cisternas e turbinas comunitárias já iluminam a Chapada do Sol (Ato II).',
      en: 'The Drought Foreman retreated! Cisterns and community turbines now power Chapada do Sol (Act II).',
    },
    worldWidth: EXPEDITION_WORLD_W,
    worldHeight: EXPEDITION_WORLD_H,
    palette: {
      bgHex: '#2b1808',
      cliffTint: 0xd97706,
      floorTint: 0xfde68a,
      ambientColor: 0xf59e0b,
      ambientAlpha: 0.1,
      pathColor: 0xc2955b,
      accentColor: 0xf59e0b,
    },
    tiers: [
      {
        index: 1,
        name: { pt: 'Terraço 1 • Estrada do Carro-Pipa', en: 'Terrace 1 • Water-Truck Road' },
        storyBeat: {
          pt: 'Atravessadores bloqueiam a cisterna da vila. Abra caminho pela chapada!',
          en: 'Water speculators block the village cistern. Clear a path up the mesa!',
        },
        yMin: 3320,
        yMax: 4250,
        campPos: { x: 640, y: 4040 },
        ladderUp: { id: 'caa_lad_1', x: 1090, bottomY: 3340, topY: 3110 },
        landmarks: [
          { x: 340, y: 3790, kind: 'bldgA', colR: 46 },
          { x: 1120, y: 3820, kind: 'bldgB', colR: 46 },
        ],
        hazards: [
          { kind: 'wind_pad', x: 520, y: 3680, r: 58 },
          { kind: 'wind_pad', x: 960, y: 3560, r: 58 },
        ],
        nodes: [
          {
            id: 'caa_n1',
            name: { pt: 'Cisterna de Placas', en: 'Rainwater Cistern' },
            x: 300,
            y: 3560,
            shards: 18,
            xp: 85,
            gratitude: 22,
          },
          {
            id: 'caa_n2',
            name: { pt: 'Mandacaru Solar', en: 'Solar Mandacaru' },
            x: 1220,
            y: 3520,
            shards: 18,
            xp: 85,
            gratitude: 22,
          },
        ],
        mobs: [
          { kind: 'lobbyist', x: 580, y: 3760, hpMult: 1.55 },
          { kind: 'lobbyist', x: 880, y: 3720, hpMult: 1.55 },
          { kind: 'mercenary', x: 740, y: 3540, hpMult: 1.55 },
          { kind: 'disinfo_bot', x: 1060, y: 3480, hpMult: 1.55 },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Vale Agrivoltaico', en: 'Terrace 2 • Agrivoltaic Valley' },
        storyBeat: {
          pt: 'Pérgolas solares protegem as hortas do calor extremo. Vença o Elite da Cerca!',
          en: 'Solar pergolas shelter crops from scorching glare. Defeat the Fence Elite!',
        },
        yMin: 2240,
        yMax: 3170,
        campPos: { x: 960, y: 3050 },
        ladderUp: { id: 'caa_lad_2', x: 390, bottomY: 2260, topY: 2030 },
        landmarks: [
          { x: 420, y: 2740, kind: 'bldgB', colR: 48 },
          { x: 1080, y: 2660, kind: 'bldgA', colR: 48 },
        ],
        hazards: [
          { kind: 'ember_vent', x: 640, y: 2640, r: 64, phaseOffsetSec: 0 },
          { kind: 'ember_vent', x: 920, y: 2520, r: 64, phaseOffsetSec: 2.1 },
          { kind: 'wind_pad', x: 740, y: 2880, r: 58 },
        ],
        nodes: [
          {
            id: 'caa_n3',
            name: { pt: 'Pérgola Solar', en: 'Agrivoltaic Shade' },
            x: 1240,
            y: 2480,
            shards: 22,
            xp: 100,
            gratitude: 26,
          },
          {
            id: 'caa_c2',
            name: { pt: 'Baú da Chapada', en: 'Chapada Chest' },
            x: 260,
            y: 2440,
            shards: 34,
            xp: 120,
            gratitude: 36,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'mercenary', x: 540, y: 2820, hpMult: 1.65 },
          { kind: 'influencer', x: 880, y: 2740, hpMult: 1.65 },
          { kind: 'enforcer', x: 520, y: 2440, isElite: true, hpMult: 1.9 },
          { kind: 'lobbyist', x: 740, y: 2400, hpMult: 1.65 },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Escarpa das Turbinas', en: 'Terrace 3 • Turbine Ridge' },
        storyBeat: {
          pt: 'Os ventos da serra giram as pás comunitárias. Fure o bloqueio rumo ao cume!',
          en: 'Highland trade winds spin the community blades. Break through to the summit!',
        },
        yMin: 1160,
        yMax: 2090,
        campPos: { x: 520, y: 1960 },
        ladderUp: { id: 'caa_lad_3', x: 740, bottomY: 1180, topY: 950 },
        landmarks: [
          { x: 350, y: 1620, kind: 'bldgA', colR: 48 },
          { x: 1130, y: 1580, kind: 'bldgB', colR: 48 },
        ],
        hazards: [
          { kind: 'wind_pad', x: 460, y: 1760, r: 58 },
          { kind: 'wind_pad', x: 1020, y: 1460, r: 58 },
          { kind: 'ember_vent', x: 740, y: 1580, r: 72, phaseOffsetSec: 1.2 },
        ],
        nodes: [
          {
            id: 'caa_n5',
            name: { pt: 'Rotor Eólico', en: 'Wind Rotor Node' },
            x: 1250,
            y: 1440,
            shards: 24,
            xp: 115,
            gratitude: 30,
          },
          {
            id: 'caa_c3',
            name: { pt: 'Baú dos Ventos', en: 'Gale Chest' },
            x: 250,
            y: 1440,
            shards: 38,
            xp: 135,
            gratitude: 42,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'disinfo_bot', x: 520, y: 1720, hpMult: 1.75 },
          { kind: 'mercenary', x: 960, y: 1680, hpMult: 1.75 },
          { kind: 'enforcer', x: 740, y: 1400, isElite: true, hpMult: 2.0 },
          { kind: 'influencer', x: 920, y: 1380, hpMult: 1.75 },
        ],
      },
      {
        index: 4,
        name: { pt: 'Terraço 4 • Mirante da Chapada', en: 'Terrace 4 • Chapada Overlook' },
        storyBeat: {
          pt: 'O Capataz da Seca guarda as comportas da serra. Vença-o para abrir o Consórcio do Semiárido!',
          en: 'The Drought Foreman guards the mesa sluices. Defeat him to open the Semi-Arid Consortium!',
        },
        yMin: 150,
        yMax: 970,
        campPos: { x: 625, y: 880 },
        landmarks: [
          { x: 350, y: 615, kind: 'bldgA', colR: 50 },
          { x: 1130, y: 615, kind: 'bldgB', colR: 50 },
        ],
        hazards: [
          { kind: 'wind_pad', x: 460, y: 720, r: 58 },
          { kind: 'wind_pad', x: 1020, y: 720, r: 58 },
          { kind: 'ember_vent', x: 740, y: 520, r: 74, phaseOffsetSec: 0.6 },
        ],
        nodes: [
          {
            id: 'caa_n7',
            name: { pt: 'Fonte da Chapada', en: 'Chapada Spring' },
            x: 1245,
            y: 740,
            shards: 28,
            xp: 130,
            gratitude: 38,
          },
          {
            id: 'caa_c4',
            name: { pt: 'Baú do Semiárido', en: 'Semi-Arid Chest' },
            x: 235,
            y: 740,
            shards: 46,
            xp: 160,
            gratitude: 50,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 520, y: 650, hpMult: 1.9 },
          { kind: 'influencer', x: 740, y: 610, hpMult: 1.9 },
          { kind: 'mercenary', x: 960, y: 650, hpMult: 1.9 },
        ],
        lieutenant: {
          name: { pt: 'Capataz da Seca', en: 'The Drought Foreman' },
          subtitle: { pt: 'Guardião da Chapada • Chefe do Ato I', en: 'Mesa Guardian • Act I Boss' },
          textureKey: 'enemy_boss',
          tint: 0xf59e0b,
          x: 740,
          y: 340,
          maxHp: 2680,
          damage: 36,
          speed: 96,
          guaranteedDropId: 'tool_manopla_sertaneja',
        },
      },
    ],
    clearReward: {
      metaGratitude: 150,
      solarShards: 96,
      guaranteedGearId: 'tool_manopla_sertaneja',
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // CHAPTER 6 — CORUMBÁ DAS ÁGUAS (Pantanal • Tidal Channels & Bridges)
  // ═══════════════════════════════════════════════════════════════════════════
  pantanal: {
    mapId: 'pantanal',
    chapterNum: 6,
    title: { pt: 'Ato I: Águas de Corumbá', en: 'Act I: Corumbá Wetlands' },
    subtitle: { pt: 'Reconhecimento no Pantanal • 4 Terraços', en: 'Pantanal Field Recon • 4 Terraces' },
    introBrief: {
      pt: 'Atravesse os canais pantaneiros, limpe rejeitos e vença o Engenheiro do Veneno para liberar o Pacto das Águas!',
      en: 'Cross wetland boardwalks, clear agro-toxins & defeat the Toxin Engineer to unlock the Waters Pact!',
    },
    victoryBrief: {
      pt: 'A comporta clandestina foi fechada! O Pantanal está pronto para o Pacto das Águas (Ato II).',
      en: 'The illegal sluice is sealed! The Pantanal is ready for the Waters Pact (Act II).',
    },
    worldWidth: EXPEDITION_WORLD_W,
    worldHeight: EXPEDITION_WORLD_H,
    palette: {
      bgHex: '#062625',
      cliffTint: 0x0f766e,
      floorTint: 0x99f6e4,
      ambientColor: 0x2dd4bf,
      ambientAlpha: 0.09,
      pathColor: 0x5ea39d,
      accentColor: 0x2dd4bf,
    },
    tiers: [
      {
        index: 1,
        name: { pt: 'Terraço 1 • Baía das Vitórias-Régias', en: 'Terrace 1 • Lily-Pad Bay' },
        storyBeat: {
          pt: 'A correnteza carrega rejeito químico. Atravesse a passarela e limpe a margem!',
          en: 'Chemical runoff fouls the lagoon. Cross the boardwalk and clear the bank!',
        },
        yMin: 3320,
        yMax: 4250,
        campPos: { x: 640, y: 4040 },
        ladderUp: { id: 'pan_lad_1', x: 1090, bottomY: 3340, topY: 3110 },
        landmarks: [
          { x: 340, y: 3820, kind: 'bldgA', colR: 46 },
          { x: 1120, y: 3820, kind: 'bldgB', colR: 46 },
        ],
        hazards: [{ kind: 'tidal_water', x: 740, y: 3650, w: 1180, h: 115, bridgeX: 740, bridgeW: 165 }],
        nodes: [
          {
            id: 'pan_n1',
            name: { pt: 'Aguapé Purificador', en: 'Aguapé Biofilter' },
            x: 300,
            y: 3520,
            shards: 20,
            xp: 92,
            gratitude: 24,
          },
          {
            id: 'pan_n2',
            name: { pt: 'Ninho de Tuiuiú', en: 'Jabiru Perch' },
            x: 1220,
            y: 3500,
            shards: 20,
            xp: 92,
            gratitude: 24,
          },
        ],
        mobs: [
          { kind: 'lobbyist', x: 560, y: 3820, hpMult: 1.65 },
          { kind: 'mercenary', x: 920, y: 3800, hpMult: 1.65 },
          { kind: 'disinfo_bot', x: 680, y: 3480, hpMult: 1.65 },
          { kind: 'lobbyist', x: 960, y: 3480, hpMult: 1.65 },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Passarela das Nascentes', en: 'Terrace 2 • Headwater Boardwalk' },
        storyBeat: {
          pt: 'Comportas clandestinas desviam o rio. Vença o Elite da Comporta!',
          en: 'Illegal sluices divert the watershed. Defeat the Sluice Elite!',
        },
        yMin: 2240,
        yMax: 3170,
        campPos: { x: 960, y: 3050 },
        ladderUp: { id: 'pan_lad_2', x: 390, bottomY: 2260, topY: 2030 },
        landmarks: [
          { x: 420, y: 2740, kind: 'bldgB', colR: 48 },
          { x: 1080, y: 2660, kind: 'bldgA', colR: 48 },
        ],
        hazards: [
          { kind: 'tidal_water', x: 740, y: 2620, w: 1200, h: 120, bridgeX: 480, bridgeW: 160 },
          { kind: 'wind_pad', x: 980, y: 2860, r: 58 },
        ],
        nodes: [
          {
            id: 'pan_n3',
            name: { pt: 'Sensor de Nascente', en: 'Headwater Sensor' },
            x: 1240,
            y: 2450,
            shards: 24,
            xp: 108,
            gratitude: 28,
          },
          {
            id: 'pan_c2',
            name: { pt: 'Baú das Águas', en: 'Wetland Chest' },
            x: 260,
            y: 2420,
            shards: 36,
            xp: 130,
            gratitude: 38,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'mercenary', x: 560, y: 2840, hpMult: 1.75 },
          { kind: 'influencer', x: 900, y: 2780, hpMult: 1.75 },
          { kind: 'enforcer', x: 490, y: 2420, isElite: true, hpMult: 2.0 },
          { kind: 'disinfo_bot', x: 820, y: 2420, hpMult: 1.75 },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Corredor dos Tuiuiús', en: 'Terrace 3 • Jabiru Corridor' },
        storyBeat: {
          pt: 'As aves voltaram a sobrevoar a várzea. Limpe o último canal antes do porto!',
          en: 'Storks are circling above the floodplains again. Clear the last canal before the harbor!',
        },
        yMin: 1160,
        yMax: 2090,
        campPos: { x: 520, y: 1960 },
        ladderUp: { id: 'pan_lad_3', x: 740, bottomY: 1180, topY: 950 },
        landmarks: [
          { x: 350, y: 1620, kind: 'bldgA', colR: 48 },
          { x: 1130, y: 1580, kind: 'bldgB', colR: 48 },
        ],
        hazards: [
          { kind: 'tidal_water', x: 740, y: 1580, w: 1200, h: 120, bridgeX: 980, bridgeW: 160 },
          { kind: 'wind_pad', x: 460, y: 1760, r: 58 },
        ],
        nodes: [
          {
            id: 'pan_n5',
            name: { pt: 'Jardim Flutuante', en: 'Floating Garden' },
            x: 1250,
            y: 1410,
            shards: 26,
            xp: 122,
            gratitude: 34,
          },
          {
            id: 'pan_c3',
            name: { pt: 'Baú do Tuiuiú', en: 'Jabiru Chest' },
            x: 250,
            y: 1410,
            shards: 40,
            xp: 142,
            gratitude: 44,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'disinfo_bot', x: 520, y: 1740, hpMult: 1.85 },
          { kind: 'mercenary', x: 960, y: 1720, hpMult: 1.85 },
          { kind: 'enforcer', x: 740, y: 1380, isElite: true, hpMult: 2.1 },
          { kind: 'influencer', x: 940, y: 1380, hpMult: 1.85 },
        ],
      },
      {
        index: 4,
        name: { pt: 'Terraço 4 • Comporta de Corumbá', en: 'Terrace 4 • Corumbá Sluice' },
        storyBeat: {
          pt: 'O Engenheiro do Veneno controla o despejo na baía. Derrote-o para liberar o Pacto das Águas!',
          en: 'The Toxin Engineer controls the lagoon dump. Defeat him to unlock the Waters Pact!',
        },
        yMin: 150,
        yMax: 970,
        campPos: { x: 625, y: 880 },
        landmarks: [
          { x: 350, y: 615, kind: 'bldgA', colR: 50 },
          { x: 1130, y: 615, kind: 'bldgB', colR: 50 },
        ],
        hazards: [
          { kind: 'tidal_water', x: 740, y: 690, w: 1180, h: 105, bridgeX: 740, bridgeW: 200 },
          { kind: 'wind_pad', x: 460, y: 490, r: 58 },
          { kind: 'wind_pad', x: 1020, y: 490, r: 58 },
        ],
        nodes: [
          {
            id: 'pan_n7',
            name: { pt: 'Balsa Solar', en: 'Solar Eco-Boat' },
            x: 1245,
            y: 740,
            shards: 30,
            xp: 138,
            gratitude: 40,
          },
          {
            id: 'pan_c4',
            name: { pt: 'Baú do Pacto das Águas', en: 'Waters Pact Chest' },
            x: 235,
            y: 740,
            shards: 48,
            xp: 168,
            gratitude: 54,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 520, y: 580, hpMult: 2.0 },
          { kind: 'influencer', x: 740, y: 550, hpMult: 2.0 },
          { kind: 'mercenary', x: 960, y: 580, hpMult: 2.0 },
        ],
        lieutenant: {
          name: { pt: 'Engenheiro do Veneno', en: 'The Toxin Engineer' },
          subtitle: { pt: 'Guardião da Comporta • Chefe do Ato I', en: 'Sluice Warden • Act I Boss' },
          textureKey: 'enemy_boss',
          tint: 0x2dd4bf,
          x: 740,
          y: 340,
          maxHp: 2920,
          damage: 38,
          speed: 98,
          guaranteedDropId: 'tool_lanca_tuiuiu',
        },
      },
    ],
    clearReward: {
      metaGratitude: 165,
      solarShards: 104,
      guaranteedGearId: 'tool_lanca_tuiuiu',
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // CHAPTER 7 — PORTO VERDE (Mata Atlântica • Coastal Rail Lasers & Wind)
  // ═══════════════════════════════════════════════════════════════════════════
  atlantica: {
    mapId: 'atlantica',
    chapterNum: 7,
    title: { pt: 'Ato I: Encosta de Porto Verde', en: 'Act I: Green Harbor Ascent' },
    subtitle: { pt: 'Reconhecimento na Mata Atlântica • 4 Terraços', en: 'Atlantic Coast Recon • 4 Terraces' },
    introBrief: {
      pt: 'Suba os terraços da Serra do Mar, desative os bloqueios do diesel e vença o Capitão do Diesel!',
      en: 'Climb Atlantic coastal terraces, disable toll lasers & defeat the Diesel Captain!',
    },
    victoryBrief: {
      pt: 'O viaduto VLT está livre! Porto Verde está aberto para o Mandato de Mobilidade Limpa (Ato II).',
      en: 'The VLT viaduct is open! Green Harbor is ready for the Clean Transit Mandate (Act II).',
    },
    worldWidth: EXPEDITION_WORLD_W,
    worldHeight: EXPEDITION_WORLD_H,
    palette: {
      bgHex: '#05241c',
      cliffTint: 0x065f46,
      floorTint: 0xa7f3d0,
      ambientColor: 0x10b981,
      ambientAlpha: 0.08,
      pathColor: 0x6ea895,
      accentColor: 0x10b981,
    },
    tiers: [
      {
        index: 1,
        name: { pt: 'Terraço 1 • Orla do Pedágio', en: 'Terrace 1 • Toll Bayfront' },
        storyBeat: {
          pt: 'Cancelas e fumaça bloqueiam a ciclovia da baía. Libere o acesso ao viaduto VLT!',
          en: 'Toll gates and diesel haze block the bay bikeway. Clear the road to the VLT viaduct!',
        },
        yMin: 3320,
        yMax: 4250,
        campPos: { x: 640, y: 4040 },
        ladderUp: { id: 'atl_lad_1', x: 1090, bottomY: 3340, topY: 3110 },
        landmarks: [
          { x: 340, y: 3790, kind: 'bldgA', colR: 46 },
          { x: 1120, y: 3820, kind: 'bldgB', colR: 46 },
        ],
        hazards: [
          { kind: 'wind_pad', x: 520, y: 3680, r: 58 },
          { kind: 'laser_pillar', x: 860, y: 3600, length: 140, rotSpeed: 0.68, startAngle: 0.4 },
        ],
        nodes: [
          {
            id: 'atl_n1',
            name: { pt: 'Estação VLT', en: 'VLT Stop' },
            x: 300,
            y: 3540,
            shards: 22,
            xp: 100,
            gratitude: 26,
          },
          {
            id: 'atl_n2',
            name: { pt: 'Cais Solar', en: 'Solar Pier' },
            x: 1220,
            y: 3500,
            shards: 22,
            xp: 100,
            gratitude: 26,
          },
        ],
        mobs: [
          { kind: 'lobbyist', x: 560, y: 3780, hpMult: 1.75 },
          { kind: 'mercenary', x: 900, y: 3760, hpMult: 1.75 },
          { kind: 'disinfo_bot', x: 700, y: 3520, hpMult: 1.75 },
          { kind: 'influencer', x: 1020, y: 3480, hpMult: 1.75 },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Viaduto Jardim', en: 'Terrace 2 • Garden Viaduct' },
        storyBeat: {
          pt: 'O bonde elétrico espera energia limpa na plataforma. Derrube o Elite do Cais!',
          en: 'The solar VLT waits for clean rail power. Take down the Harbor Elite!',
        },
        yMin: 2240,
        yMax: 3170,
        campPos: { x: 960, y: 3050 },
        ladderUp: { id: 'atl_lad_2', x: 390, bottomY: 2260, topY: 2030 },
        landmarks: [
          { x: 420, y: 2740, kind: 'bldgB', colR: 48 },
          { x: 1080, y: 2660, kind: 'bldgA', colR: 48 },
        ],
        hazards: [
          { kind: 'laser_pillar', x: 600, y: 2640, length: 145, rotSpeed: -0.74, startAngle: 1.1 },
          { kind: 'laser_pillar', x: 940, y: 2540, length: 145, rotSpeed: 0.74, startAngle: 2.4 },
          { kind: 'wind_pad', x: 740, y: 2880, r: 58 },
        ],
        nodes: [
          {
            id: 'atl_n3',
            name: { pt: 'Trilho Regenerativo', en: 'Regen Rail Node' },
            x: 1240,
            y: 2450,
            shards: 26,
            xp: 118,
            gratitude: 32,
          },
          {
            id: 'atl_c2',
            name: { pt: 'Baú da Orla', en: 'Bayfront Chest' },
            x: 260,
            y: 2420,
            shards: 38,
            xp: 138,
            gratitude: 42,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'mercenary', x: 540, y: 2820, hpMult: 1.85 },
          { kind: 'influencer', x: 880, y: 2740, hpMult: 1.85 },
          { kind: 'enforcer', x: 520, y: 2440, isElite: true, hpMult: 2.1 },
          { kind: 'lobbyist', x: 780, y: 2400, hpMult: 1.85 },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Encosta da Mata Atlântica', en: 'Terrace 3 • Atlantic Canopy Slope' },
        storyBeat: {
          pt: 'A floresta costeira abraça os prédios verdes. Suba até a torre de controle do porto!',
          en: 'Coastal rainforest embraces terraced green towers. Climb toward the port control deck!',
        },
        yMin: 1160,
        yMax: 2090,
        campPos: { x: 520, y: 1960 },
        ladderUp: { id: 'atl_lad_3', x: 740, bottomY: 1180, topY: 950 },
        landmarks: [
          { x: 350, y: 1620, kind: 'bldgA', colR: 48 },
          { x: 1130, y: 1580, kind: 'bldgB', colR: 48 },
        ],
        hazards: [
          { kind: 'wind_pad', x: 460, y: 1760, r: 58 },
          { kind: 'wind_pad', x: 1020, y: 1460, r: 58 },
          { kind: 'laser_pillar', x: 740, y: 1560, length: 160, rotSpeed: 0.8, startAngle: 0 },
        ],
        nodes: [
          {
            id: 'atl_n5',
            name: { pt: 'Viveiro da Serra', en: 'Hillside Nursery' },
            x: 1250,
            y: 1410,
            shards: 28,
            xp: 130,
            gratitude: 36,
          },
          {
            id: 'atl_c3',
            name: { pt: 'Baú da Serra do Mar', en: 'Serra do Mar Chest' },
            x: 250,
            y: 1410,
            shards: 42,
            xp: 150,
            gratitude: 48,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'disinfo_bot', x: 520, y: 1720, hpMult: 1.95 },
          { kind: 'mercenary', x: 960, y: 1680, hpMult: 1.95 },
          { kind: 'enforcer', x: 740, y: 1380, isElite: true, hpMult: 2.2 },
          { kind: 'influencer', x: 940, y: 1380, hpMult: 1.95 },
        ],
      },
      {
        index: 4,
        name: { pt: 'Terraço 4 • Mirante Porto Verde', en: 'Terrace 4 • Green Harbor Overlook' },
        storyBeat: {
          pt: 'O Capitão do Diesel tranca a subestação do cais. Derrote-o para eletrificar Porto Verde!',
          en: 'The Diesel Captain locks the harbor substation. Defeat him to electrify Green Harbor!',
        },
        yMin: 150,
        yMax: 970,
        campPos: { x: 625, y: 880 },
        landmarks: [
          { x: 350, y: 615, kind: 'bldgA', colR: 50 },
          { x: 1130, y: 615, kind: 'bldgB', colR: 50 },
        ],
        hazards: [
          { kind: 'laser_pillar', x: 500, y: 470, length: 150, rotSpeed: 0.85, startAngle: 0.2 },
          { kind: 'laser_pillar', x: 980, y: 470, length: 150, rotSpeed: -0.85, startAngle: 2.9 },
          { kind: 'wind_pad', x: 740, y: 740, r: 58 },
        ],
        nodes: [
          {
            id: 'atl_n7',
            name: { pt: 'Subestação Tarifa Zero', en: 'Zero-Fare Substation' },
            x: 1245,
            y: 740,
            shards: 32,
            xp: 146,
            gratitude: 44,
          },
          {
            id: 'atl_c4',
            name: { pt: 'Baú Porto Verde', en: 'Green Harbor Chest' },
            x: 235,
            y: 740,
            shards: 50,
            xp: 176,
            gratitude: 58,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 515, y: 650, hpMult: 2.1 },
          { kind: 'influencer', x: 740, y: 610, hpMult: 2.1 },
          { kind: 'mercenary', x: 965, y: 650, hpMult: 2.1 },
        ],
        lieutenant: {
          name: { pt: 'Capitão do Diesel', en: 'The Diesel Captain' },
          subtitle: { pt: 'Guardião do Cais • Chefe do Ato I', en: 'Dock Warden • Act I Boss' },
          textureKey: 'enemy_boss',
          tint: 0x10b981,
          x: 740,
          y: 340,
          maxHp: 3180,
          damage: 40,
          speed: 100,
          guaranteedDropId: 'tool_arco_vlt',
        },
      },
    ],
    clearReward: {
      metaGratitude: 185,
      solarShards: 115,
      guaranteedGearId: 'tool_arco_vlt',
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // CHAPTER 8 — SERRA GERAL: CÚPULA 2030 (Araucária • Grand Finale)
  // ═══════════════════════════════════════════════════════════════════════════
  araucaria: {
    mapId: 'araucaria',
    chapterNum: 8,
    title: { pt: 'Ato I Final: Cúpula 2030', en: 'Final Act I: Summit 2030' },
    subtitle: { pt: 'Serra Geral & Araucárias • 4 Terraços', en: 'Serra Geral Highlands • 4 Terraces' },
    introBrief: {
      pt: 'Suba os cânions das Araucárias, religue os arcos hidrossolares e vença o Arquiteto do Apagão!',
      en: 'Scale the Araucária canyons, reconnect the hydro-solar arches & defeat the Blackout Architect!',
    },
    victoryBrief: {
      pt: 'A Cúpula 2030 está aberta! Prepare-se para o Grande Mandato Continental (Ato II Final).',
      en: 'Summit 2030 is open! Prepare for the Grand Continental Mandate (Final Act II).',
    },
    worldWidth: EXPEDITION_WORLD_W,
    worldHeight: EXPEDITION_WORLD_H,
    palette: {
      bgHex: '#0f172a',
      cliffTint: 0x475569,
      floorTint: 0xbae6fd,
      ambientColor: 0x38bdf8,
      ambientAlpha: 0.09,
      pathColor: 0x8da4bd,
      accentColor: 0x38bdf8,
    },
    tiers: [
      {
        index: 1,
        name: { pt: 'Terraço 1 • Portal das Araucárias', en: 'Terrace 1 • Araucária Gate' },
        storyBeat: {
          pt: 'Torres de apagão cercam a entrada do cânion. Religando o primeiro arco hidrossolar!',
          en: 'Blackout towers surround the canyon gate. Reconnecting the first hydro-solar arch!',
        },
        yMin: 3320,
        yMax: 4250,
        campPos: { x: 640, y: 4040 },
        ladderUp: { id: 'ara_lad_1', x: 1090, bottomY: 3340, topY: 3110 },
        landmarks: [
          { x: 340, y: 3790, kind: 'bldgA', colR: 46 },
          { x: 1120, y: 3820, kind: 'bldgB', colR: 46 },
        ],
        hazards: [
          { kind: 'laser_pillar', x: 620, y: 3640, length: 145, rotSpeed: 0.72, startAngle: 0.3 },
          { kind: 'ember_vent', x: 960, y: 3560, r: 68, phaseOffsetSec: 1.0 },
        ],
        nodes: [
          {
            id: 'ara_n1',
            name: { pt: 'Arco Hidrossolar I', en: 'Hydro-Solar Arch I' },
            x: 300,
            y: 3540,
            shards: 26,
            xp: 115,
            gratitude: 30,
          },
          {
            id: 'ara_n2',
            name: { pt: 'Pinhão da Serra', en: 'Highland Pine Grove' },
            x: 1220,
            y: 3500,
            shards: 26,
            xp: 115,
            gratitude: 30,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 560, y: 3780, hpMult: 1.9 },
          { kind: 'mercenary', x: 900, y: 3760, hpMult: 1.9 },
          { kind: 'disinfo_bot', x: 700, y: 3520, hpMult: 1.9 },
          { kind: 'influencer', x: 1020, y: 3480, hpMult: 1.9 },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Ponte das Cachoeiras', en: 'Terrace 2 • Waterfall Bridge' },
        storyBeat: {
          pt: 'A névoa se abre sobre as pontes douradas. Quebre o cerco do Cartel Termelétrico!',
          en: 'Highland mist parts over the golden arches. Break the Coal Syndicate blockade!',
        },
        yMin: 2240,
        yMax: 3170,
        campPos: { x: 960, y: 3050 },
        ladderUp: { id: 'ara_lad_2', x: 390, bottomY: 2260, topY: 2030 },
        landmarks: [
          { x: 420, y: 2740, kind: 'bldgB', colR: 48 },
          { x: 1080, y: 2660, kind: 'bldgA', colR: 48 },
        ],
        hazards: [
          { kind: 'laser_pillar', x: 560, y: 2640, length: 150, rotSpeed: -0.78, startAngle: 0.9 },
          { kind: 'ember_vent', x: 920, y: 2540, r: 72, phaseOffsetSec: 2.0 },
          { kind: 'wind_pad', x: 740, y: 2880, r: 58 },
        ],
        nodes: [
          {
            id: 'ara_n3',
            name: { pt: 'Observatório Climático', en: 'Climate Observatory' },
            x: 1240,
            y: 2450,
            shards: 30,
            xp: 132,
            gratitude: 36,
          },
          {
            id: 'ara_c2',
            name: { pt: 'Baú da Serra Geral', en: 'Serra Geral Chest' },
            x: 260,
            y: 2420,
            shards: 44,
            xp: 155,
            gratitude: 48,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'mercenary', x: 540, y: 2820, hpMult: 2.0 },
          { kind: 'influencer', x: 880, y: 2740, hpMult: 2.0 },
          { kind: 'enforcer', x: 520, y: 2440, isElite: true, hpMult: 2.3 },
          { kind: 'disinfo_bot', x: 820, y: 2400, hpMult: 2.0 },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Escadaria da Ciência Aberta', en: 'Terrace 3 • Open Science Ascent' },
        storyBeat: {
          pt: 'Delegações dos 8 biomas aguardam no topo. Rompa a última linha de defesa!',
          en: 'Delegates from all 8 biomes await at the summit. Breach the final defense line!',
        },
        yMin: 1160,
        yMax: 2090,
        campPos: { x: 520, y: 1960 },
        ladderUp: { id: 'ara_lad_3', x: 740, bottomY: 1180, topY: 950 },
        landmarks: [
          { x: 350, y: 1620, kind: 'bldgA', colR: 48 },
          { x: 1130, y: 1580, kind: 'bldgB', colR: 48 },
        ],
        hazards: [
          { kind: 'laser_pillar', x: 480, y: 1580, length: 155, rotSpeed: 0.84, startAngle: 0.4 },
          { kind: 'laser_pillar', x: 1000, y: 1580, length: 155, rotSpeed: -0.84, startAngle: 2.6 },
          { kind: 'ember_vent', x: 740, y: 1700, r: 74, phaseOffsetSec: 1.5 },
        ],
        nodes: [
          {
            id: 'ara_n5',
            name: { pt: 'Nó Continental 2030', en: 'Continental Grid Node' },
            x: 1250,
            y: 1410,
            shards: 34,
            xp: 145,
            gratitude: 42,
          },
          {
            id: 'ara_c3',
            name: { pt: 'Baú da Ciência Aberta', en: 'Open Science Chest' },
            x: 250,
            y: 1410,
            shards: 48,
            xp: 168,
            gratitude: 54,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'disinfo_bot', x: 520, y: 1720, hpMult: 2.1 },
          { kind: 'mercenary', x: 960, y: 1680, hpMult: 2.1 },
          { kind: 'enforcer', x: 740, y: 1380, isElite: true, hpMult: 2.4 },
          { kind: 'influencer', x: 940, y: 1380, hpMult: 2.1 },
        ],
      },
      {
        index: 4,
        name: { pt: 'Terraço 4 • Pavilhão Cúpula 2030', en: 'Terrace 4 • Summit 2030 Dome' },
        storyBeat: {
          pt: 'O Arquiteto do Apagão bloqueia a Cúpula 2030. Vença-o para iniciar o Grande Mandato Final!',
          en: 'The Blackout Architect seals Summit 2030. Defeat him to launch the Grand Finale Mandate!',
        },
        yMin: 150,
        yMax: 970,
        campPos: { x: 625, y: 880 },
        landmarks: [
          { x: 350, y: 615, kind: 'bldgA', colR: 50 },
          { x: 1130, y: 615, kind: 'bldgB', colR: 50 },
        ],
        hazards: [
          { kind: 'laser_pillar', x: 485, y: 465, length: 155, rotSpeed: 0.88, startAngle: 0.3 },
          { kind: 'laser_pillar', x: 995, y: 465, length: 155, rotSpeed: -0.88, startAngle: 2.8 },
          { kind: 'ember_vent', x: 740, y: 720, r: 76, phaseOffsetSec: 0.7 },
        ],
        nodes: [
          {
            id: 'ara_n7',
            name: { pt: 'Núcleo Brasil 2030', en: 'Brasil 2030 Core' },
            x: 1245,
            y: 740,
            shards: 40,
            xp: 170,
            gratitude: 52,
          },
          {
            id: 'ara_c4',
            name: { pt: 'Baú Soberano 2030', en: 'Sovereign 2030 Chest' },
            x: 235,
            y: 740,
            shards: 60,
            xp: 210,
            gratitude: 70,
            isChest: true,
          },
        ],
        mobs: [
          { kind: 'enforcer', x: 515, y: 650, hpMult: 2.25 },
          { kind: 'influencer', x: 740, y: 610, hpMult: 2.25 },
          { kind: 'mercenary', x: 965, y: 650, hpMult: 2.25 },
        ],
        lieutenant: {
          name: { pt: 'Arquiteto do Apagão', en: 'The Blackout Architect' },
          subtitle: { pt: 'Guardião da Cúpula • Chefe Final do Ato I', en: 'Summit Warden • Final Act I Boss' },
          textureKey: 'enemy_boss',
          tint: 0x38bdf8,
          x: 740,
          y: 340,
          maxHp: 3600,
          damage: 44,
          speed: 102,
          guaranteedDropId: 'tool_arco_continental',
        },
      },
    ],
    clearReward: {
      metaGratitude: 220,
      solarShards: 140,
      guaranteedGearId: 'tool_arco_continental',
    },
  },
};

/**
 * Per-biome Mid-Chapter Bosses (Tier 3 Stronghold) & Tier 3/5 narrative flavor
 * so every single chapter feels like an expansive 6-tier Brazilian ARPG campaign (~7–10 min).
 */
const BIOME_MID_BOSS_META: Record<
  MapId,
  {
    tier3Name: LocalizedText;
    tier3Beat: LocalizedText;
    tier5Name: LocalizedText;
    tier5Beat: LocalizedText;
    midBossName: LocalizedText;
    midBossSub: LocalizedText;
    midBossTint: number;
    midDropId: string;
  }
> = {
  goiania: {
    tier3Name: { pt: 'Terraço 3 • Bastilha do Cartório', en: 'Terrace 3 • Red-Tape Bastion' },
    tier3Beat: {
      pt: 'O Auditor das Filas comanda a barricada central! Vença o subchefe para ganhar uma Bênção Solar!',
      en: 'The Queue Auditor holds the central bastion! Defeat the Mid-Boss for a Solar Blessing!',
    },
    tier5Name: { pt: 'Terraço 5 • Avenida dos Ipês', en: 'Terrace 5 • Ipê Boulevard' },
    tier5Beat: {
      pt: 'Ative o Relé Solar e quebre as barricadas laterais para achar o baú secreto antes do Mirante!',
      en: 'Trigger the Solar Relay and smash side barricades for the hidden vault before the Summit!',
    },
    midBossName: { pt: 'Auditor das Filas', en: 'Queue Auditor' },
    midBossSub: { pt: 'Subchefe do Cerrado • Terraço 3', en: 'Cerrado Mid-Boss • Terrace 3' },
    midBossTint: 0xfde68a,
    midDropId: 'tool_caneta_audit',
  },
  river: {
    tier3Name: { pt: 'Terraço 3 • Estaleiro Clandestino', en: 'Terrace 3 • Rogue Shipyard' },
    tier3Beat: {
      pt: 'O Piloto da Balsa bloqueia o canal do meio! Use as pontes secas e quebre a postura dele!',
      en: 'The Barge Captain holds the mid-channel! Use dry footbridges and break his stance!',
    },
    tier5Name: { pt: 'Terraço 5 • Doca das Marés', en: 'Terrace 5 • Tidal Docks' },
    tier5Beat: {
      pt: 'O Relé Hidrossolar chama reforços ribeirinhos. Quebre barricadas para um atalho secreto!',
      en: 'The Hydro Relay triggers an ambush. Smash barricades to uncover a secret shortcut!',
    },
    midBossName: { pt: 'Piloto da Balsa', en: 'Barge Captain' },
    midBossSub: { pt: 'Subchefe das Marés • Terraço 3', en: 'Tidal Mid-Boss • Terrace 3' },
    midBossTint: 0x7dd3fc,
    midDropId: 'tool_remo_solar',
  },
  fire: {
    tier3Name: { pt: 'Terraço 3 • Depósito da Draga', en: 'Terrace 3 • Dredge Depot' },
    tier3Beat: {
      pt: 'O Pirotécnico do Garimpo alimenta as fissuras vulcânicas! Atraia-o para longe das erupções!',
      en: 'The Mining Pyromancer fuels the ember vents! Bait his slams and punish his recovery!',
    },
    tier5Name: { pt: 'Terraço 5 • Crista das Brasas', en: 'Terrace 5 • Ember Crest' },
    tier5Beat: {
      pt: 'Relé da Brigada à frente! Vença a emboscada e saqueie o Santuário antes da Torre da Serra.',
      en: 'Ranger Relay ahead! Clear the ambush and loot the side vault before Summit Watchtower.',
    },
    midBossName: { pt: 'Pirotécnico do Garimpo', en: 'Mining Pyromancer' },
    midBossSub: { pt: 'Subchefe da Serra • Terraço 3', en: 'Ridge Mid-Boss • Terrace 3' },
    midBossTint: 0xfb923c,
    midDropId: 'visor_termal_fogo',
  },
  congress: {
    tier3Name: { pt: 'Terraço 3 • Salão dos Jabutis', en: 'Terrace 3 • Loophole Hall' },
    tier3Beat: {
      pt: 'O Relator das Sombras protege as emendas secretas com torres de laser! Use OLÉ nos feixes!',
      en: 'The Shadow Rapporteur guards secret riders with laser pylons! Dash through beams for OLÉ!',
    },
    tier5Name: { pt: 'Terraço 5 • Galeria Transparência', en: 'Terrace 5 • Transparency Gallery' },
    tier5Beat: {
      pt: 'Ative o Relé de Dados Abertos e estilhace as barreiras de mármore rumo ao Plenário!',
      en: 'Activate the Open-Data Relay and smash marble barricades on the push to the Plenary!',
    },
    midBossName: { pt: 'Relator das Sombras', en: 'Shadow Rapporteur' },
    midBossSub: { pt: 'Subchefe do Plenário • Terraço 3', en: 'Plenary Mid-Boss • Terrace 3' },
    midBossTint: 0xe2e8f0,
    midDropId: 'tool_caneta_ouro',
  },
  caatinga: {
    tier3Name: { pt: 'Terraço 3 • Barragem do Sombra', en: 'Terrace 3 • Shadow Dam' },
    tier3Beat: {
      pt: 'O Coronel dos Caminhões-Pipa fecha o cânion! Quebre o cerco e liberte a cisterna!',
      en: 'The Water-Truck Baron seals the canyon! Break his blockade and free the cistern!',
    },
    tier5Name: { pt: 'Terraço 5 • Platô dos Ventos', en: 'Terrace 5 • Wind Plateau' },
    tier5Beat: {
      pt: 'Use os jatos de vento solar para cruzar o Relé da Chapada e abrir o cofre atrás das barricadas!',
      en: 'Ride solar wind pads across the Chapada Relay and smash barricades for the vault!',
    },
    midBossName: { pt: 'Coronel dos Pipas', en: 'Water-Truck Baron' },
    midBossSub: { pt: 'Subchefe do Sertão • Terraço 3', en: 'Sertão Mid-Boss • Terrace 3' },
    midBossTint: 0xfbbf24,
    midDropId: 'tool_turbina_mao',
  },
  pantanal: {
    tier3Name: { pt: 'Terraço 3 • Comporta do Assoreamento', en: 'Terrace 3 • Silt Sluice' },
    tier3Beat: {
      pt: 'O Dragueiro do Baixo Rio domina os canais! Mantenha-se nas passarelas e perfure o escudo!',
      en: 'The Wetland Dredger holds the channels! Fight from dry boardwalks and pierce his guard!',
    },
    tier5Name: { pt: 'Terraço 5 • Baía dos Tuiuiús', en: 'Terrace 5 • Jabiru Bay' },
    tier5Beat: {
      pt: 'Relé Pantaneiro sob ataque! Resista à emboscada e saqueie o baú escondido antes do topo.',
      en: 'Wetland Relay under attack! Clear the ambush and loot the hidden vault before the summit.',
    },
    midBossName: { pt: 'Dragueiro do Baixo Rio', en: 'Wetland Dredger' },
    midBossSub: { pt: 'Subchefe do Pantanal • Terraço 3', en: 'Pantanal Mid-Boss • Terrace 3' },
    midBossTint: 0x2dd4bf,
    midDropId: 'mantle_vitoria_regia',
  },
  atlantica: {
    tier3Name: { pt: 'Terraço 3 • Viaduto da Catraca', en: 'Terrace 3 • Turnstile Viaduct' },
    tier3Beat: {
      pt: 'O Fiscal do Pedágio tranca o corredor do VLT! Atravesse os feixes e estilhace a blindagem!',
      en: 'The Toll Warden locks the VLT corridor! Dash through lasers and shatter his guard!',
    },
    tier5Name: { pt: 'Terraço 5 • Cais da Serra do Mar', en: 'Terrace 5 • Serra do Mar Quay' },
    tier5Beat: {
      pt: 'Relé Tarifa Zero à vista! Vença a tropa de choque e quebre as barricadas do porto!',
      en: 'Zero-Fare Relay ahead! Clear the shock squad and smash the harbor barricades!',
    },
    midBossName: { pt: 'Fiscal do Pedágio', en: 'Toll Warden' },
    midBossSub: { pt: 'Subchefe do Cais • Terraço 3', en: 'Harbor Mid-Boss • Terrace 3' },
    midBossTint: 0x34d399,
    midDropId: 'emblem_porto_limpo',
  },
  araucaria: {
    tier3Name: { pt: 'Terraço 3 • Usina do Apagão', en: 'Terrace 3 • Blackout Substation' },
    tier3Beat: {
      pt: 'O Engenheiro do Carvão guarda a subestação da serra! Derrube-o para reenergizar os arcos!',
      en: 'The Coal Engineer holds the highland substation! Bring him down to restore the arches!',
    },
    tier5Name: { pt: 'Terraço 5 • Passarela da Cúpula', en: 'Terrace 5 • Summit Causeway' },
    tier5Beat: {
      pt: 'Última linha antes da Cúpula 2030! Vença o Relé Continental e abra todos os cofres!',
      en: 'Final line before Summit 2030! Clear the Continental Relay and crack every vault!',
    },
    midBossName: { pt: 'Engenheiro do Carvão', en: 'Coal Engineer' },
    midBossSub: { pt: 'Subchefe da Serra Geral • Terraço 3', en: 'Highland Mid-Boss • Terrace 3' },
    midBossTint: 0x93c5fd,
    midDropId: 'mantle_poncho_serra',
  },
};

/** Exact 6-tier vertical bounds inside 2960×9200 (leaving y 40..390 for the unsealable North Exit Sanctuary). */
const SIX_TIER_BOUNDS: Record<ExpeditionTierIndex, { yMin: number; yMax: number }> = {
  1: { yMin: 7760, yMax: 9040 },
  2: { yMin: 6280, yMax: 7560 },
  3: { yMin: 4820, yMax: 6080 },
  4: { yMin: 3340, yMax: 4620 },
  5: { yMin: 1860, yMax: 3140 },
  6: { yMin: 420, yMax: 1660 },
};

/**
 * 6-Tier ARPG Campaign Expansion:
 * Transforms every chapter into an expansive 2960×9200 6-terrace expedition (~7–10 min):
 * - Tier 1 (Entry) → Tier 2 (Split Lanes + Relay Ambush + West Barricade Vault)
 * - Tier 3 (Mid-Chapter Stronghold + Named Biome Mid-Boss + Optional Shrine)
 * - Tier 4 (Tactical Crossing + East Barricade Vault + Optional Shrine + Dual Ladders)
 * - Tier 5 (Vanguard Gauntlet + Relay Ambush + Hidden Barricade Shortcut)
 * - Tier 6 (Summit Boss Arena + Sealed North Gate → Unseals into Northern Solar Exit Sanctuary!)
 * - Full encounter density parity across all 8 Brazilian biomes (fixing Maps 5–8 thin spawns).
 */
function expandAndEnrichExpedition(base: ExpeditionDef): ExpeditionDef {
  const sx = EXPEDITION_WORLD_W / BASE_EXP_W;
  const rx = (x: number) => Math.round(x * sx);
  const meta = BIOME_MID_BOSS_META[base.mapId];
  const hpBase = Number((1.08 + (base.chapterNum - 1) * 0.16).toFixed(2));
  const w = EXPEDITION_WORLD_W;

  const mapBaseTierToBounds = (
    src: ExpeditionTierDef,
    targetIndex: ExpeditionTierIndex,
    ladderId: string | null,
    nextBounds?: { yMin: number; yMax: number },
  ): ExpeditionTierDef => {
    const dst = SIX_TIER_BOUNDS[targetIndex];
    const srcSpan = Math.max(1, src.yMax - src.yMin);
    const dstSpan = dst.yMax - dst.yMin;
    const mapY = (y: number) => {
      const frac = Math.max(0.03, Math.min(0.97, (y - src.yMin) / srcSpan));
      return Math.round(dst.yMin + frac * dstSpan);
    };

    const hazards: BiomeHazardDef[] = src.hazards.map((h) => {
      if (h.kind === 'tidal_water') {
        return {
          ...h,
          x: rx(h.x),
          y: mapY(h.y),
          w: Math.round(h.w * sx),
          h: Math.round(h.h * 1.25),
          bridgeX: h.bridgeX !== undefined ? rx(h.bridgeX) : undefined,
          bridgeW: h.bridgeW !== undefined ? Math.round(h.bridgeW * 1.22) : undefined,
        };
      }
      if (h.kind === 'laser_pillar') {
        return { ...h, x: rx(h.x), y: mapY(h.y), length: Math.round(h.length * 1.32) };
      }
      return { ...h, x: rx(h.x), y: mapY(h.y), r: Math.round(h.r * 1.22) };
    });

    const nodes: ResourceNodeDef[] = src.nodes.map((n) => ({
      ...n,
      x: rx(n.x),
      y: mapY(n.y),
      xp: Math.round(n.xp * 1.35),
      shards: Math.round(n.shards * 1.2),
    }));

    const mobs: ExpeditionMobSpawn[] = src.mobs.map((m) => ({
      ...m,
      x: rx(m.x),
      y: mapY(m.y),
      hpMult: m.hpMult ? Number((m.hpMult * 1.22).toFixed(2)) : hpBase,
    }));

    // Bring Maps 5–8 up to full tactical density parity (old Maps 5–8 only had 4 mobs per tier!)
    const reqCount = mobs.filter((m) => !m.optional).length;
    const targetReq = targetIndex === 6 ? 5 : 9;
    const extraKinds: Exclude<EnemyKind, 'boss_baron' | 'camp'>[] =
      targetIndex <= 2
        ? ['lobbyist', 'disinfo_bot', 'mercenary', 'influencer']
        : ['enforcer', 'mercenary', 'influencer', 'disinfo_bot'];
    for (let k = reqCount; k < targetReq; k++) {
      const side = k % 2 === 0 ? 0.24 + (k % 3) * 0.08 : 0.76 - (k % 3) * 0.08;
      const yf = 0.22 + ((k * 0.17) % 0.56);
      mobs.push({
        kind: extraKinds[k % extraKinds.length],
        x: Math.round(w * side),
        y: Math.round(dst.yMin + dstSpan * yf),
        hpMult: hpBase,
      });
    }

    const ladderX = src.ladderUp ? rx(src.ladderUp.x) : Math.round(w * 0.5);
    const ladderUp: LadderDef | undefined =
      ladderId && nextBounds
        ? {
            id: ladderId,
            x: ladderX,
            bottomY: dst.yMin + 12,
            topY: nextBounds.yMax - 12,
          }
        : undefined;

    return {
      ...src,
      index: targetIndex,
      name: {
        pt: src.name.pt.replace(/Terraço \d+/, `Terraço ${targetIndex}`),
        en: src.name.en.replace(/Terrace \d+/, `Terrace ${targetIndex}`),
      },
      yMin: dst.yMin,
      yMax: dst.yMax,
      campPos: { x: rx(src.campPos.x), y: dst.yMax - 115 },
      ladderUp,
      landmarks: src.landmarks.map((l) => ({ ...l, x: rx(l.x), y: mapY(l.y) })),
      hazards,
      nodes,
      mobs,
      lieutenant: src.lieutenant
        ? {
            ...src.lieutenant,
            x: Math.round(w * 0.5),
            y: dst.yMin + 300,
            maxHp: Math.round(src.lieutenant.maxHp * 2.55),
            bossSignature: base.mapId,
          }
        : undefined,
    };
  };

  // Remap the 4 baseline tiers to Tiers 1, 2, 4, 6
  const t1 = mapBaseTierToBounds(base.tiers[0], 1, `${base.mapId}_lad_1`, SIX_TIER_BOUNDS[2]);
  const t2 = mapBaseTierToBounds(base.tiers[1], 2, `${base.mapId}_lad_2`, SIX_TIER_BOUNDS[3]);
  const t4 = mapBaseTierToBounds(base.tiers[2], 4, `${base.mapId}_lad_4`, SIX_TIER_BOUNDS[5]);
  const t6 = mapBaseTierToBounds(base.tiers[3], 6, null);

  // Enrich Tier 1 with destructible barricades guarding a hidden east treasure chest!
  const t1MidY = Math.round((t1.yMin + t1.yMax) * 0.5);
  t1.barricades = [
    { x: w - 470, y: t1MidY + 80, r: 28 },
    { x: w - 410, y: t1MidY + 135, r: 28 },
    { x: 520, y: t1MidY - 120, r: 28 },
  ];
  t1.nodes.push({
    id: `${base.mapId}_t1_vault`,
    name: { pt: 'Baú Atrás da Barricada', en: 'Barricade Vault Chest' },
    x: w - 250,
    y: t1MidY + 110,
    shards: 22 + base.chapterNum * 5,
    xp: 90 + base.chapterNum * 18,
    gratitude: 26 + base.chapterNum * 4,
    isChest: true,
  });

  // Enrich Tier 2 with a Solar Relay Ambush + West Barricade Vault + Secondary Branching Ladder!
  const t2MidY = Math.round((t2.yMin + t2.yMax) * 0.5);
  t2.barricades = [
    { x: 460, y: t2MidY - 50, r: 28 },
    { x: 460, y: t2MidY + 30, r: 28 },
    { x: w - 520, y: t2.yMin + 170, r: 28 },
  ];
  t2.extraLadders = [
    {
      id: `${base.mapId}_lad_2_alt`,
      x: w - 440,
      bottomY: t2.yMin + 12,
      topY: SIX_TIER_BOUNDS[3].yMax - 12,
    },
  ];
  t2.nodes.push({
    id: `${base.mapId}_t2_vault`,
    name: { pt: 'Cofre Solar Oeste', en: 'West Solar Vault' },
    x: 240,
    y: t2MidY - 10,
    shards: 28 + base.chapterNum * 6,
    xp: 110 + base.chapterNum * 20,
    gratitude: 30 + base.chapterNum * 5,
    isChest: true,
  });
  t2.mobs.push(
    {
      kind: 'enforcer',
      x: 340,
      y: t2MidY + 60,
      isElite: true,
      optional: true,
      hpMult: Number((hpBase * 1.3).toFixed(2)),
    },
    { kind: 'mercenary', x: w - 310, y: t2MidY - 50, optional: true, hpMult: hpBase },
  );
  t2.relay = {
    id: `${base.mapId}_relay_t2`,
    name: { pt: 'Relé Solar do Bairro', en: 'District Solar Relay' },
    x: Math.round(w * 0.5),
    y: t2MidY,
    shards: 26 + base.chapterNum * 5,
    xp: 165 + base.chapterNum * 24,
    waveMobs: [
      { kind: 'lobbyist', x: Math.round(w * 0.5) - 260, y: t2MidY - 120, hpMult: hpBase, optional: true },
      { kind: 'disinfo_bot', x: Math.round(w * 0.5) + 260, y: t2MidY - 120, hpMult: hpBase, optional: true },
      { kind: 'mercenary', x: Math.round(w * 0.5) - 240, y: t2MidY + 130, hpMult: hpBase, optional: true },
      { kind: 'influencer', x: Math.round(w * 0.5) + 240, y: t2MidY + 130, hpMult: hpBase, optional: true },
    ],
  };

  // Synthesize NEW Tier 3 — Mid-Chapter Stronghold with Named Biome Mid-Boss + Optional Risk/Reward Shrine!
  const b3 = SIX_TIER_BOUNDS[3];
  const t3MidY = Math.round((b3.yMin + b3.yMax) * 0.5);
  const summitLt = base.tiers[3].lieutenant;
  const t3: ExpeditionTierDef = {
    index: 3,
    name: meta.tier3Name,
    storyBeat: meta.tier3Beat,
    yMin: b3.yMin,
    yMax: b3.yMax,
    campPos: { x: Math.round(w * 0.5), y: b3.yMax - 115 },
    ladderUp: {
      id: `${base.mapId}_lad_3`,
      x: Math.round(w * 0.5),
      bottomY: b3.yMin + 12,
      topY: SIX_TIER_BOUNDS[4].yMax - 12,
    },
    landmarks: [
      { x: 640, y: t3MidY + 140, kind: 'treeA', colR: 44 },
      { x: w - 640, y: t3MidY + 140, kind: 'treeB', colR: 44 },
      { x: 780, y: t3MidY - 210, kind: 'treeB', colR: 44 },
      { x: w - 780, y: t3MidY - 210, kind: 'treeA', colR: 44 },
    ],
    barricades: [
      { x: 500, y: t3MidY - 40, r: 28 },
      { x: w - 500, y: t3MidY - 40, r: 28 },
    ],
    hazards: t2.hazards.slice(0, 2).map((h, i) => ({
      ...h,
      y: b3.yMin + 420 + i * 380,
    })),
    nodes: [
      {
        id: `${base.mapId}_t3_n1`,
        name: { pt: 'Cristal do Bastilha', en: 'Bastion Solar Node' },
        x: 310,
        y: b3.yMax - 240,
        shards: 16 + base.chapterNum * 4,
        xp: 95 + base.chapterNum * 16,
        gratitude: 22 + base.chapterNum * 4,
      },
      {
        id: `${base.mapId}_t3_n2`,
        name: { pt: 'Núcleo de Energia Limpa', en: 'Clean Grid Core' },
        x: w - 310,
        y: b3.yMin + 240,
        shards: 18 + base.chapterNum * 4,
        xp: 105 + base.chapterNum * 16,
        gratitude: 24 + base.chapterNum * 4,
      },
    ],
    shrine: {
      id: `${base.mapId}_shrine_t3`,
      name: { pt: 'Santuário Oeste (Desafio)', en: 'West Shrine (Challenge)' },
      x: 290,
      y: t3MidY - 40,
      guardian: {
        kind: 'enforcer',
        x: 370,
        y: t3MidY + 30,
        isElite: true,
        optional: true,
        hpMult: Number((hpBase * 1.45).toFixed(2)),
      },
      rewardChest: {
        id: `${base.mapId}_shrine_chest_t3`,
        name: { pt: 'Relicário do Santuário Oeste', en: 'West Shrine Reliquary' },
        x: 260,
        y: t3MidY - 120,
        shards: 34 + base.chapterNum * 7,
        xp: 145 + base.chapterNum * 22,
        gratitude: 38 + base.chapterNum * 6,
        isChest: true,
      },
    },
    mobs: [
      { kind: 'mercenary', x: Math.round(w * 0.36), y: b3.yMax - 270, hpMult: hpBase },
      { kind: 'enforcer', x: Math.round(w * 0.5), y: b3.yMax - 320, hpMult: hpBase },
      { kind: 'influencer', x: Math.round(w * 0.64), y: b3.yMax - 270, hpMult: hpBase },
      { kind: 'disinfo_bot', x: Math.round(w * 0.32), y: t3MidY + 40, hpMult: hpBase },
      { kind: 'mercenary', x: Math.round(w * 0.68), y: t3MidY + 40, hpMult: hpBase },
      { kind: 'enforcer', x: Math.round(w * 0.42), y: b3.yMin + 420, hpMult: hpBase },
      { kind: 'influencer', x: Math.round(w * 0.58), y: b3.yMin + 420, hpMult: hpBase },
      { kind: 'disinfo_bot', x: w - 310, y: t3MidY - 60, optional: true, hpMult: hpBase },
    ],
    lieutenant: {
      name: meta.midBossName,
      subtitle: meta.midBossSub,
      textureKey: summitLt?.textureKey ?? 'enemy_boss',
      tint: meta.midBossTint,
      x: Math.round(w * 0.5),
      y: b3.yMin + 260,
      maxHp: Math.round((summitLt?.maxHp ?? 1500) * 1.45),
      damage: Math.round((summitLt?.damage ?? 24) * 0.9),
      speed: Math.round((summitLt?.speed ?? 88) * 1.04),
      guaranteedDropId: meta.midDropId,
      isMidBoss: true,
      bossSignature: base.mapId,
    },
  };

  // Enrich Tier 4 with East Shrine Challenge, Barricades & Secondary Ladder
  const t4MidY = Math.round((t4.yMin + t4.yMax) * 0.5);
  t4.barricades = [
    { x: w - 490, y: t4MidY - 30, r: 28 },
    { x: w - 490, y: t4MidY + 50, r: 28 },
    { x: 480, y: t4.yMin + 185, r: 28 },
  ];
  t4.extraLadders = [
    {
      id: `${base.mapId}_lad_4_alt`,
      x: 440,
      bottomY: t4.yMin + 12,
      topY: SIX_TIER_BOUNDS[5].yMax - 12,
    },
  ];
  t4.shrine = {
    id: `${base.mapId}_shrine_t4`,
    name: { pt: 'Santuário Leste (Desafio)', en: 'East Shrine (Challenge)' },
    x: w - 290,
    y: t4MidY + 10,
    guardian: {
      kind: 'influencer',
      x: w - 370,
      y: t4MidY + 70,
      isElite: true,
      optional: true,
      hpMult: Number((hpBase * 1.55).toFixed(2)),
    },
    rewardChest: {
      id: `${base.mapId}_shrine_chest_t4`,
      name: { pt: 'Relicário do Santuário Leste', en: 'East Shrine Reliquary' },
      x: w - 250,
      y: t4MidY - 95,
      shards: 38 + base.chapterNum * 8,
      xp: 165 + base.chapterNum * 24,
      gratitude: 42 + base.chapterNum * 6,
      isChest: true,
    },
  };

  // Synthesize NEW Tier 5 — Vanguard Plaza with Solar Relay Ambush & Dual Barricade Vaults!
  const b5 = SIX_TIER_BOUNDS[5];
  const t5MidY = Math.round((b5.yMin + b5.yMax) * 0.5);
  const t5: ExpeditionTierDef = {
    index: 5,
    name: meta.tier5Name,
    storyBeat: meta.tier5Beat,
    yMin: b5.yMin,
    yMax: b5.yMax,
    campPos: { x: Math.round(w * 0.38), y: b5.yMax - 115 },
    ladderUp: {
      id: `${base.mapId}_lad_5`,
      x: Math.round(w * 0.5),
      bottomY: b5.yMin + 12,
      topY: SIX_TIER_BOUNDS[6].yMax - 12,
    },
    landmarks: [
      { x: 680, y: b5.yMax - 330, kind: 'treeA', colR: 46 },
      { x: w - 680, y: b5.yMax - 330, kind: 'treeB', colR: 46 },
      { x: 860, y: b5.yMin + 340, kind: 'treeB', colR: 46 },
      { x: w - 860, y: b5.yMin + 340, kind: 'treeA', colR: 46 },
    ],
    barricades: [
      { x: 460, y: t5MidY - 120, r: 28 },
      { x: 460, y: t5MidY - 40, r: 28 },
      { x: w - 460, y: t5MidY + 90, r: 28 },
    ],
    hazards: t4.hazards.map((h, i) => ({
      ...h,
      y: b5.yMin + 280 + ((i * 340) % 720),
    })),
    nodes: [
      {
        id: `${base.mapId}_t5_n1`,
        name: { pt: 'Coletor da Vanguarda', en: 'Vanguard Solar Array' },
        x: w - 260,
        y: t5MidY + 120,
        shards: 22 + base.chapterNum * 5,
        xp: 120 + base.chapterNum * 18,
        gratitude: 28 + base.chapterNum * 5,
      },
      {
        id: `${base.mapId}_t5_vault`,
        name: { pt: 'Cofre Secreto da Vanguarda', en: 'Vanguard Secret Vault' },
        x: 240,
        y: t5MidY - 80,
        shards: 40 + base.chapterNum * 8,
        xp: 170 + base.chapterNum * 26,
        gratitude: 46 + base.chapterNum * 7,
        isChest: true,
      },
    ],
    relay: {
      id: `${base.mapId}_relay_t5`,
      name: { pt: 'Relé Solar da Vanguarda', en: 'Vanguard Solar Relay' },
      x: Math.round(w * 0.5),
      y: t5MidY + 20,
      shards: 36 + base.chapterNum * 7,
      xp: 220 + base.chapterNum * 28,
      waveMobs: [
        { kind: 'enforcer', x: Math.round(w * 0.5) - 290, y: t5MidY - 130, hpMult: hpBase * 1.15, optional: true },
        { kind: 'mercenary', x: Math.round(w * 0.5) + 290, y: t5MidY - 130, hpMult: hpBase * 1.15, optional: true },
        { kind: 'influencer', x: Math.round(w * 0.5) - 260, y: t5MidY + 150, hpMult: hpBase * 1.15, optional: true },
        {
          kind: 'disinfo_bot',
          x: Math.round(w * 0.5) + 260,
          y: t5MidY + 150,
          hpMult: hpBase * 1.2,
          isElite: true,
          optional: true,
        },
      ],
    },
    mobs: [
      { kind: 'enforcer', x: Math.round(w * 0.34), y: b5.yMax - 290, hpMult: Number((hpBase * 1.12).toFixed(2)) },
      { kind: 'mercenary', x: Math.round(w * 0.66), y: b5.yMax - 290, hpMult: Number((hpBase * 1.12).toFixed(2)) },
      { kind: 'disinfo_bot', x: Math.round(w * 0.25), y: t5MidY + 120, hpMult: Number((hpBase * 1.12).toFixed(2)) },
      { kind: 'influencer', x: Math.round(w * 0.75), y: t5MidY - 80, hpMult: Number((hpBase * 1.12).toFixed(2)) },
      { kind: 'mercenary', x: Math.round(w * 0.42), y: b5.yMin + 330, hpMult: Number((hpBase * 1.15).toFixed(2)) },
      { kind: 'enforcer', x: Math.round(w * 0.58), y: b5.yMin + 330, hpMult: Number((hpBase * 1.15).toFixed(2)) },
      { kind: 'influencer', x: Math.round(w * 0.46), y: b5.yMin + 175, hpMult: Number((hpBase * 1.18).toFixed(2)) },
      {
        kind: 'enforcer',
        x: Math.round(w * 0.54),
        y: b5.yMin + 155,
        isElite: true,
        hpMult: Number((hpBase * 1.25).toFixed(2)),
      },
    ],
  };

  // Sealed Northern Solar Exit Sanctuary (unseals above Tier 6 when the Summit Boss falls!)
  const exitSanctuary: ExitSanctuaryDef = {
    gateX: Math.round(w * 0.5),
    gateY: SIX_TIER_BOUNDS[6].yMin,
    gateHalfW: 210,
    alcoveTopY: 60,
    portalX: Math.round(w * 0.5),
    portalY: 155,
    vaultChest: {
      id: `${base.mapId}_boss_vault_chest`,
      name: { pt: 'Cofre Real do Chefe', en: 'Boss Vault Chest' },
      x: Math.round(w * 0.5),
      y: 295,
      shards: 45 + base.chapterNum * 10,
      xp: 220 + base.chapterNum * 35,
      gratitude: 55 + base.chapterNum * 10,
      isChest: true,
    },
  };

  return {
    ...base,
    subtitle: {
      pt: base.subtitle.pt.replace(/4 Terraços/i, '6 Terraços'),
      en: base.subtitle.en.replace(/4 Terraces/i, '6 Terraces'),
    },
    worldWidth: EXPEDITION_WORLD_W,
    worldHeight: EXPEDITION_WORLD_H,
    tiers: [t1, t2, t3, t4, t5, t6],
    exitSanctuary,
  };
}

const EXPANDED_EXPEDITIONS_CACHE = new Map<MapId, ExpeditionDef>();

export function getExpedition(mapId: MapId): ExpeditionDef {
  const cached = EXPANDED_EXPEDITIONS_CACHE.get(mapId);
  if (cached) return cached;
  const raw = EXPEDITIONS[mapId] ?? EXPEDITIONS.goiania;
  const expanded = expandAndEnrichExpedition(raw);
  EXPANDED_EXPEDITIONS_CACHE.set(mapId, expanded);
  return expanded;
}
