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
  /** Ladder climbing up to the next terrace (omitted on Tier 4 summit). */
  ladderUp?: LadderDef;
  /** Interior cover islands forming left/center/right tactical lanes. */
  landmarks: TerraceLandmarkDef[];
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
  tiers: [ExpeditionTierDef, ExpeditionTierDef, ExpeditionTierDef, ExpeditionTierDef];
  clearReward: {
    metaGratitude: number;
    solarShards: number;
    guaranteedGearId: string;
  };
}

export const EXPEDITION_WORLD_W = 1480;
export const EXPEDITION_WORLD_H = 4400;

// Shared 4-terrace vertical layout geometry (~4–5 min tactical ARPG adventure):
// Tier 1 (bottom):    y 3340 .. 4300  (cliff wall 3190 .. 3340)
// Tier 2 (lower-mid): y 2230 .. 3190  (cliff wall 2080 .. 2230)
// Tier 3 (upper-mid): y 1120 .. 2080  (cliff wall  970 .. 1120)
// Tier 4 (summit):    y  150 ..  970

function makeCourtyardLandmarks(yMin: number, yMax: number, flip = false): TerraceLandmarkDef[] {
  const midY = Math.round((yMin + yMax) / 2);
  const lowY = Math.round(yMax - (yMax - yMin) * 0.30);
  const highY = Math.round(yMin + (yMax - yMin) * 0.28);
  return [
    { x: flip ? 450 : 410, y: lowY, kind: flip ? 'treeA' : 'bldgA', colR: flip ? 42 : 52 },
    { x: flip ? 1050 : 1070, y: lowY - 20, kind: flip ? 'bldgB' : 'treeB', colR: flip ? 52 : 42 },
    { x: flip ? 415 : 455, y: highY, kind: flip ? 'bldgA' : 'treeA', colR: flip ? 52 : 42 },
    { x: flip ? 1065 : 1025, y: midY - 40, kind: flip ? 'treeB' : 'bldgB', colR: flip ? 42 : 52 },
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
        landmarks: makeCourtyardLandmarks(3340, 4300, false),
        nodes: [
          { id: 'goi_n1', name: { pt: 'Semente de Ipê Solar', en: 'Solar Ipê Seed Pod' }, x: 235, y: 3965, shards: 7, xp: 35, gratitude: 12 },
          { id: 'goi_n2', name: { pt: 'Painel de Bairro', en: 'Neighborhood Solar Cell' }, x: 1245, y: 3760, shards: 8, xp: 40, gratitude: 14 },
          { id: 'goi_c1', name: { pt: 'Baú Solar do Calçadão', en: 'Promenade Solar Chest' }, x: 215, y: 3485, shards: 18, xp: 65, gratitude: 22, isChest: true },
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
        campPos: { x: 860, y: 3095 },
        ladderUp: { id: 'goi_lad_2', x: 600, bottomY: 2240, topY: 2065 },
        landmarks: makeCourtyardLandmarks(2230, 3190, true),
        nodes: [
          { id: 'goi_n3', name: { pt: 'Semente de Ipê Solar', en: 'Solar Ipê Seed Pod' }, x: 230, y: 2880, shards: 9, xp: 45, gratitude: 15 },
          { id: 'goi_n4', name: { pt: 'Terminal Cívico', en: 'Civic Data Node' }, x: 1250, y: 2610, shards: 10, xp: 50, gratitude: 16 },
          { id: 'goi_c2', name: { pt: 'Baú Solar da Praça', en: 'Square Solar Chest' }, x: 1255, y: 2360, shards: 20, xp: 75, gratitude: 24, isChest: true },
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
        campPos: { x: 600, y: 1985 },
        ladderUp: { id: 'goi_lad_3', x: 740, bottomY: 1130, topY: 955 },
        landmarks: makeCourtyardLandmarks(1120, 2080, false),
        nodes: [
          { id: 'goi_n5', name: { pt: 'Painel Comunitário', en: 'Community Solar Panel' }, x: 1240, y: 1795, shards: 11, xp: 55, gratitude: 18 },
          { id: 'goi_n6', name: { pt: 'Terminal Cívico', en: 'Civic Data Node' }, x: 240, y: 1510, shards: 12, xp: 60, gratitude: 18 },
          { id: 'goi_c3', name: { pt: 'Baú Solar dos Jardins', en: 'Gardens Solar Chest' }, x: 225, y: 1245, shards: 24, xp: 90, gratitude: 28, isChest: true },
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
        campPos: { x: 740, y: 880 },
        landmarks: [
          { x: 350, y: 615, kind: 'treeA', colR: 42 },
          { x: 1130, y: 615, kind: 'treeB', colR: 42 },
        ],
        nodes: [
          { id: 'goi_n7', name: { pt: 'Flor de Ipê Radiante', en: 'Radiant Ipê Bloom' }, x: 1245, y: 740, shards: 14, xp: 75, gratitude: 24 },
          { id: 'goi_c4', name: { pt: 'Baú do Mirante', en: 'Overlook Solar Chest' }, x: 235, y: 740, shards: 26, xp: 95, gratitude: 30, isChest: true },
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
        landmarks: makeCourtyardLandmarks(3340, 4300, true),
        nodes: [
          { id: 'riv_n1', name: { pt: 'Muda de Mangue', en: 'Mangrove Sapling' }, x: 1245, y: 3960, shards: 10, xp: 45, gratitude: 14 },
          { id: 'riv_n2', name: { pt: 'Filtro de Igarapé', en: 'Creek Water Filter' }, x: 235, y: 3755, shards: 11, xp: 50, gratitude: 16 },
          { id: 'riv_c1', name: { pt: 'Baú Solar do Trapiche', en: 'Pier Solar Chest' }, x: 1255, y: 3495, shards: 22, xp: 75, gratitude: 24, isChest: true },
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
        campPos: { x: 610, y: 3095 },
        ladderUp: { id: 'riv_lad_2', x: 880, bottomY: 2240, topY: 2065 },
        landmarks: makeCourtyardLandmarks(2230, 3190, false),
        nodes: [
          { id: 'riv_n3', name: { pt: 'Muda de Mangue', en: 'Mangrove Sapling' }, x: 1245, y: 2875, shards: 12, xp: 55, gratitude: 18 },
          { id: 'riv_n4', name: { pt: 'Caixa d’Água Solar', en: 'Solar Water Tank' }, x: 235, y: 2605, shards: 13, xp: 60, gratitude: 18 },
          { id: 'riv_c2', name: { pt: 'Baú das Palafitas', en: 'Stilts Solar Chest' }, x: 225, y: 2355, shards: 25, xp: 85, gratitude: 28, isChest: true },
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
        campPos: { x: 880, y: 1985 },
        ladderUp: { id: 'riv_lad_3', x: 740, bottomY: 1130, topY: 955 },
        landmarks: makeCourtyardLandmarks(1120, 2080, true),
        nodes: [
          { id: 'riv_n5', name: { pt: 'Filtro de Igarapé', en: 'Creek Water Filter' }, x: 240, y: 1790, shards: 14, xp: 65, gratitude: 20 },
          { id: 'riv_n6', name: { pt: 'Turbina de Maré', en: 'Tidal Micro-Turbine' }, x: 1245, y: 1515, shards: 15, xp: 70, gratitude: 22 },
          { id: 'riv_c3', name: { pt: 'Baú da Comporta', en: 'Sluice Solar Chest' }, x: 1255, y: 1250, shards: 28, xp: 100, gratitude: 32, isChest: true },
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
        campPos: { x: 740, y: 880 },
        landmarks: [
          { x: 350, y: 615, kind: 'treeB', colR: 42 },
          { x: 1130, y: 615, kind: 'treeA', colR: 42 },
        ],
        nodes: [
          { id: 'riv_n7', name: { pt: 'Açaí Solar Silvestre', en: 'Wild Solar Açaí' }, x: 235, y: 740, shards: 17, xp: 85, gratitude: 26 },
          { id: 'riv_c4', name: { pt: 'Baú do Dique', en: 'Dyke Solar Chest' }, x: 1245, y: 740, shards: 32, xp: 110, gratitude: 34, isChest: true },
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
        landmarks: makeCourtyardLandmarks(3340, 4300, false),
        nodes: [
          { id: 'fir_n1', name: { pt: 'Kit Brigadista', en: 'Firebreak Kit' }, x: 235, y: 3960, shards: 13, xp: 60, gratitude: 18 },
          { id: 'fir_n2', name: { pt: 'Sensor de Mata', en: 'Canopy Sensor' }, x: 1245, y: 3750, shards: 14, xp: 65, gratitude: 20 },
          { id: 'fir_c1', name: { pt: 'Baú da Brigada', en: 'Ranger Solar Chest' }, x: 225, y: 3490, shards: 26, xp: 90, gratitude: 28, isChest: true },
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
        campPos: { x: 870, y: 3095 },
        ladderUp: { id: 'fir_lad_2', x: 600, bottomY: 2240, topY: 2065 },
        landmarks: makeCourtyardLandmarks(2230, 3190, true),
        nodes: [
          { id: 'fir_n3', name: { pt: 'Kit Brigadista', en: 'Firebreak Kit' }, x: 235, y: 2875, shards: 15, xp: 70, gratitude: 22 },
          { id: 'fir_n4', name: { pt: 'Semente da Amazônia', en: 'Amazon Seed Capsule' }, x: 1245, y: 2610, shards: 16, xp: 75, gratitude: 22 },
          { id: 'fir_c2', name: { pt: 'Baú do Garimpo', en: 'Ridge Solar Chest' }, x: 1255, y: 2355, shards: 30, xp: 105, gratitude: 32, isChest: true },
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
        campPos: { x: 600, y: 1985 },
        ladderUp: { id: 'fir_lad_3', x: 740, bottomY: 1130, topY: 955 },
        landmarks: makeCourtyardLandmarks(1120, 2080, false),
        nodes: [
          { id: 'fir_n5', name: { pt: 'Sensor de Mata', en: 'Canopy Sensor' }, x: 1245, y: 1795, shards: 17, xp: 80, gratitude: 24 },
          { id: 'fir_n6', name: { pt: 'Semente da Amazônia', en: 'Amazon Seed Capsule' }, x: 240, y: 1510, shards: 18, xp: 85, gratitude: 26 },
          { id: 'fir_c3', name: { pt: 'Baú da Encosta', en: 'Slope Solar Chest' }, x: 225, y: 1245, shards: 34, xp: 120, gratitude: 36, isChest: true },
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
        campPos: { x: 740, y: 880 },
        landmarks: [
          { x: 350, y: 615, kind: 'treeA', colR: 42 },
          { x: 1130, y: 615, kind: 'treeB', colR: 42 },
        ],
        nodes: [
          { id: 'fir_n7', name: { pt: 'Cristal de Chuva Solar', en: 'Solar Rain Crystal' }, x: 1245, y: 740, shards: 20, xp: 100, gratitude: 30 },
          { id: 'fir_c4', name: { pt: 'Baú da Torre', en: 'Watchtower Solar Chest' }, x: 235, y: 740, shards: 36, xp: 130, gratitude: 40, isChest: true },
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
        landmarks: makeCourtyardLandmarks(3340, 4300, false),
        nodes: [
          { id: 'con_n1', name: { pt: 'Dossiê Aberto', en: 'Open-Budget Dossier' }, x: 235, y: 3960, shards: 16, xp: 75, gratitude: 22 },
          { id: 'con_n2', name: { pt: 'Petição Popular', en: "People's Petition" }, x: 1245, y: 3755, shards: 18, xp: 80, gratitude: 24 },
          { id: 'con_c1', name: { pt: 'Baú dos Ministérios', en: 'Ministries Solar Chest' }, x: 225, y: 3490, shards: 32, xp: 110, gratitude: 34, isChest: true },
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
        campPos: { x: 740, y: 3095 },
        ladderUp: { id: 'con_lad_2', x: 860, bottomY: 2240, topY: 2065 },
        landmarks: makeCourtyardLandmarks(2230, 3190, true),
        nodes: [
          { id: 'con_n3', name: { pt: 'Dossiê Aberto', en: 'Open-Budget Dossier' }, x: 235, y: 2875, shards: 18, xp: 85, gratitude: 25 },
          { id: 'con_n4', name: { pt: 'Terminal Transparência', en: 'Transparency Terminal' }, x: 1245, y: 2610, shards: 20, xp: 90, gratitude: 26 },
          { id: 'con_c2', name: { pt: 'Baú do Espelho d’Água', en: 'Reflecting Pool Chest' }, x: 1255, y: 2355, shards: 36, xp: 125, gratitude: 38, isChest: true },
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
        campPos: { x: 860, y: 1985 },
        ladderUp: { id: 'con_lad_3', x: 740, bottomY: 1130, topY: 955 },
        landmarks: makeCourtyardLandmarks(1120, 2080, false),
        nodes: [
          { id: 'con_n5', name: { pt: 'Terminal Transparência', en: 'Transparency Terminal' }, x: 1245, y: 1795, shards: 22, xp: 95, gratitude: 28 },
          { id: 'con_n6', name: { pt: 'Petição Popular', en: "People's Petition" }, x: 240, y: 1510, shards: 22, xp: 100, gratitude: 30 },
          { id: 'con_c3', name: { pt: 'Baú do Salão', en: 'Concourse Solar Chest' }, x: 225, y: 1245, shards: 40, xp: 140, gratitude: 42, isChest: true },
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
        campPos: { x: 740, y: 880 },
        landmarks: [
          { x: 350, y: 615, kind: 'bldgA', colR: 50 },
          { x: 1130, y: 615, kind: 'bldgB', colR: 50 },
        ],
        nodes: [
          { id: 'con_n7', name: { pt: 'Constituição Solar', en: 'Solar Charter Node' }, x: 1245, y: 740, shards: 26, xp: 120, gratitude: 36 },
          { id: 'con_c4', name: { pt: 'Baú da República Solar', en: 'Solar Republic Chest' }, x: 235, y: 740, shards: 44, xp: 150, gratitude: 48, isChest: true },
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
};

export function getExpedition(mapId: MapId): ExpeditionDef {
  return EXPEDITIONS[mapId] ?? EXPEDITIONS.goiania;
}
