import type { LocalizedText } from '../i18n/translations';
import type { MapId } from './maps';
import type { EnemyKind } from './enemies';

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
  index: 1 | 2 | 3;
  name: LocalizedText;
  storyBeat: LocalizedText;
  /** Walkable Y bounds for this terrace [yMin, yMax]. */
  yMin: number;
  yMax: number;
  /** Checkpoint / campfire rest position on this terrace. */
  campPos: { x: number; y: number };
  /** Ladder climbing up to the next terrace (omitted on Tier 3 summit). */
  ladderUp?: LadderDef;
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
  tiers: [ExpeditionTierDef, ExpeditionTierDef, ExpeditionTierDef];
  clearReward: {
    metaGratitude: number;
    solarShards: number;
    guaranteedGearId: string;
  };
}

export const EXPEDITION_WORLD_W = 960;
export const EXPEDITION_WORLD_H = 2460;

// Shared 3-terrace vertical layout geometry:
// Tier 1 (bottom): y 1710 .. 2360  (cliff wall 1570 .. 1710)
// Tier 2 (middle): y  930 .. 1570  (cliff wall  790 ..  930)
// Tier 3 (summit): y  160 ..  790

export const EXPEDITIONS: Record<MapId, ExpeditionDef> = {
  goiania: {
    mapId: 'goiania',
    chapterNum: 1,
    title: { pt: 'Ato I: Trilha do Cerrado Solar', en: 'Act I: Solar Cerrado Trail' },
    subtitle: { pt: 'Reconhecimento em Goiânia • 3 Terraços', en: 'Goiânia Field Recon • 3 Terraces' },
    introBrief: {
      pt: 'Suba os 3 terraços até o Mirante da Prefeitura, conheça os agentes do cartel e libere o Mandato de Goiânia!',
      en: 'Ascend 3 terraces to City Hall Overlook, confront each cartel archetype up close, and unlock the Goiânia Mandate!',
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
          pt: 'Lobistas e Bots de Fake News bloqueiam os ipês. Desvie dos cones vermelhos e colete sementes solares!',
          en: 'Lobbyists and Disinfo Bots block the ipê trees. Dodge the red cones and gather solar seed pods!',
        },
        yMin: 1710,
        yMax: 2360,
        campPos: { x: 480, y: 2260 },
        ladderUp: { id: 'goi_lad_1', x: 520, bottomY: 1720, topY: 1555 },
        nodes: [
          { id: 'goi_n1', name: { pt: 'Semente de Ipê Solar', en: 'Solar Ipê Seed Pod' }, x: 255, y: 2055, shards: 7, xp: 35, gratitude: 12 },
          { id: 'goi_n2', name: { pt: 'Painel de Bairro', en: 'Neighborhood Solar Cell' }, x: 715, y: 1850, shards: 8, xp: 40, gratitude: 14 },
        ],
        mobs: [
          { kind: 'lobbyist', x: 380, y: 1990 },
          { kind: 'lobbyist', x: 575, y: 1965 },
          { kind: 'disinfo_bot', x: 480, y: 1840 },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Praça das Filas', en: 'Terrace 2 • Queue Square' },
        storyBeat: {
          pt: 'Influenciadores Pagos blindam Mercenários! Corte o escudo com a Lança de Transparência (Skill 2).',
          en: 'Paid Influencers shield Mercenaries! Pierce their guard with Transparency Lance (Skill 2).',
        },
        yMin: 930,
        yMax: 1570,
        campPos: { x: 520, y: 1495 },
        ladderUp: { id: 'goi_lad_2', x: 440, bottomY: 940, topY: 775 },
        nodes: [
          { id: 'goi_n3', name: { pt: 'Semente de Ipê Solar', en: 'Solar Ipê Seed Pod' }, x: 230, y: 1260, shards: 9, xp: 45, gratitude: 15 },
          { id: 'goi_n4', name: { pt: 'Terminal Cívico', en: 'Civic Data Node' }, x: 745, y: 1085, shards: 10, xp: 50, gratitude: 16 },
        ],
        mobs: [
          { kind: 'mercenary', x: 340, y: 1245 },
          { kind: 'influencer', x: 530, y: 1180 },
          { kind: 'mercenary', x: 650, y: 1230 },
          { kind: 'disinfo_bot', x: 455, y: 1055 },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Mirante da Prefeitura', en: 'Terrace 3 • City Hall Overlook' },
        storyBeat: {
          pt: 'A Tropa de Choque e o Fiscal do Cartório guardam o mirante! Use Impacto Cívico (Skill 3) para quebrar a guarda.',
          en: 'Riot Enforcers and the Red-Tape Inspector guard the overlook! Use Civic Slam (Skill 3) to break their guard.',
        },
        yMin: 160,
        yMax: 790,
        campPos: { x: 440, y: 720 },
        nodes: [
          { id: 'goi_n5', name: { pt: 'Flor de Ipê Radiante', en: 'Radiant Ipê Bloom' }, x: 740, y: 585, shards: 12, xp: 60, gratitude: 20 },
        ],
        mobs: [
          { kind: 'enforcer', x: 330, y: 525 },
          { kind: 'lobbyist', x: 635, y: 515 },
        ],
        lieutenant: {
          name: { pt: 'Fiscal do Cartório', en: 'Red-Tape Inspector' },
          subtitle: { pt: 'Tenente do Terraço • Chefe do Ato I', en: 'Terrace Lieutenant • Act I Boss' },
          textureKey: 'enemy_boss',
          tint: 0xffe4b5,
          x: 480,
          y: 330,
          maxHp: 560,
          damage: 20,
          speed: 78,
          guaranteedDropId: 'visor_cerrado_hud',
        },
      },
    ],
    clearReward: {
      metaGratitude: 45,
      solarShards: 28,
      guaranteedGearId: 'visor_cerrado_hud',
    },
  },

  river: {
    mapId: 'river',
    chapterNum: 2,
    title: { pt: 'Ato I: Palafitas da Maré Alta', en: 'Act I: High-Tide Stilts' },
    subtitle: { pt: 'Reconhecimento em Maré Alta • 3 Terraços', en: 'Maré Alta Field Recon • 3 Terraces' },
    introBrief: {
      pt: 'Atravesse os trapiches e diques de Maré Alta para expor os barões do aterro e abrir o Mandato do Estado!',
      en: 'Cross the stilt piers and dykes of Maré Alta to expose the landfill barons and open the State Mandate!',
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
          pt: 'Grileiros e Drones cercam o mercado flutuante. Recolha mudas de mangue no caminho!',
          en: 'Land Grabbers and Drones crowd the floating market. Gather mangrove saplings along the pier!',
        },
        yMin: 1710,
        yMax: 2360,
        campPos: { x: 480, y: 2260 },
        ladderUp: { id: 'riv_lad_1', x: 420, bottomY: 1720, topY: 1555 },
        nodes: [
          { id: 'riv_n1', name: { pt: 'Muda de Mangue', en: 'Mangrove Sapling' }, x: 705, y: 2050, shards: 10, xp: 45, gratitude: 14 },
          { id: 'riv_n2', name: { pt: 'Filtro de Igarapé', en: 'Creek Water Filter' }, x: 255, y: 1855, shards: 11, xp: 50, gratitude: 16 },
        ],
        mobs: [
          { kind: 'lobbyist', x: 350, y: 1980, hpMult: 1.2 },
          { kind: 'disinfo_bot', x: 580, y: 1940, hpMult: 1.2 },
          { kind: 'lobbyist', x: 470, y: 1835, hpMult: 1.2 },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Passarela das Palafitas', en: 'Terrace 2 • Stilt Walkway' },
        storyBeat: {
          pt: 'Jagunços atiram da ponte enquanto o Coach de Palco amplia a defesa deles. Desvie no timing para OLÉ!',
          en: 'Hired Guns fire across the pier while Stage Coaches buff them. Time your Dash for an OLÉ!',
        },
        yMin: 930,
        yMax: 1570,
        campPos: { x: 420, y: 1495 },
        ladderUp: { id: 'riv_lad_2', x: 540, bottomY: 940, topY: 775 },
        nodes: [
          { id: 'riv_n3', name: { pt: 'Muda de Mangue', en: 'Mangrove Sapling' }, x: 720, y: 1270, shards: 12, xp: 55, gratitude: 18 },
          { id: 'riv_n4', name: { pt: 'Caixa d’Água Solar', en: 'Solar Water Tank' }, x: 245, y: 1080, shards: 13, xp: 60, gratitude: 18 },
        ],
        mobs: [
          { kind: 'mercenary', x: 320, y: 1240, hpMult: 1.25 },
          { kind: 'influencer', x: 500, y: 1175, hpMult: 1.25 },
          { kind: 'mercenary', x: 660, y: 1210, hpMult: 1.25 },
          { kind: 'disinfo_bot', x: 480, y: 1045, hpMult: 1.25 },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Dique do Aterro', en: 'Terrace 3 • Landfill Dyke' },
        storyBeat: {
          pt: 'Barqueiros Armados e o Capataz do Aterro defendem a barragem ilegal. Derrube-os para libertar o rio!',
          en: 'Armed Boatmen and the Landfill Foreman hold the illegal dam. Bring them down to free the river!',
        },
        yMin: 160,
        yMax: 790,
        campPos: { x: 540, y: 720 },
        nodes: [
          { id: 'riv_n5', name: { pt: 'Açaí Solar Silvestre', en: 'Wild Solar Açaí' }, x: 240, y: 580, shards: 15, xp: 75, gratitude: 24 },
        ],
        mobs: [
          { kind: 'enforcer', x: 345, y: 515, hpMult: 1.3 },
          { kind: 'mercenary', x: 645, y: 510, hpMult: 1.25 },
        ],
        lieutenant: {
          name: { pt: 'Capataz do Aterro', en: 'Landfill Foreman' },
          subtitle: { pt: 'Tenente das Marés • Chefe do Ato I', en: 'Tidal Lieutenant • Act I Boss' },
          textureKey: 'river_boss_aterro',
          tint: 0xd6f3eb,
          x: 480,
          y: 330,
          maxHp: 740,
          damage: 24,
          speed: 82,
          guaranteedDropId: 'mantle_mares',
        },
      },
    ],
    clearReward: {
      metaGratitude: 60,
      solarShards: 38,
      guaranteedGearId: 'mantle_mares',
    },
  },

  fire: {
    mapId: 'fire',
    chapterNum: 3,
    title: { pt: 'Ato I: Escalada da Serra do Fogo', en: 'Act I: Fire Ridge Ascent' },
    subtitle: { pt: 'Reconhecimento na Serra do Fogo • 3 Terraços', en: 'Serra do Fogo Recon • 3 Terraces' },
    introBrief: {
      pt: 'Suba as encostas queimadas até a Torre da Serra, desmonte a vanguarda do garimpo e libere a Força-Tarefa Federal!',
      en: 'Climb the charred ridge to Summit Watchtower, dismantle the mining vanguard, and unlock the Federal Task Force!',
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
          pt: 'Escavadeiras e Drones de Vigilância patrulham a borda da mata. Colete kits de brigadista!',
          en: 'Excavators and Surveillance Drones patrol the forest edge. Collect ranger firebreak kits!',
        },
        yMin: 1710,
        yMax: 2360,
        campPos: { x: 480, y: 2260 },
        ladderUp: { id: 'fir_lad_1', x: 540, bottomY: 1720, topY: 1555 },
        nodes: [
          { id: 'fir_n1', name: { pt: 'Kit Brigadista', en: 'Firebreak Kit' }, x: 250, y: 2045, shards: 13, xp: 60, gratitude: 18 },
          { id: 'fir_n2', name: { pt: 'Sensor de Mata', en: 'Canopy Sensor' }, x: 720, y: 1860, shards: 14, xp: 65, gratitude: 20 },
        ],
        mobs: [
          { kind: 'lobbyist', x: 370, y: 1985, hpMult: 1.45 },
          { kind: 'disinfo_bot', x: 590, y: 1945, hpMult: 1.4 },
          { kind: 'lobbyist', x: 480, y: 1835, hpMult: 1.45 },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Acampamento de Borda', en: 'Terrace 2 • Ridge Camp' },
        storyBeat: {
          pt: 'Seguranças do Garimpo e Certificadores Falsos protegem o combustível. Quebre o elo de escudo primeiro!',
          en: 'Mine Guards and Fake Certifiers guard the fuel line. Break the shield-buffer first!',
        },
        yMin: 930,
        yMax: 1570,
        campPos: { x: 540, y: 1495 },
        ladderUp: { id: 'fir_lad_2', x: 420, bottomY: 940, topY: 775 },
        nodes: [
          { id: 'fir_n3', name: { pt: 'Kit Brigadista', en: 'Firebreak Kit' }, x: 240, y: 1255, shards: 15, xp: 70, gratitude: 22 },
          { id: 'fir_n4', name: { pt: 'Semente da Amazônia', en: 'Amazon Seed Capsule' }, x: 730, y: 1090, shards: 16, xp: 75, gratitude: 22 },
        ],
        mobs: [
          { kind: 'mercenary', x: 335, y: 1240, hpMult: 1.5 },
          { kind: 'influencer', x: 505, y: 1175, hpMult: 1.5 },
          { kind: 'mercenary', x: 660, y: 1215, hpMult: 1.5 },
          { kind: 'disinfo_bot', x: 470, y: 1045, hpMult: 1.45 },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Torre da Serra', en: 'Terrace 3 • Summit Watchtower' },
        storyBeat: {
          pt: 'Blindados do Garimpo e o Capataz da Draga seguram a torre! Cuidado com os anéis incendiários!',
          en: 'Armoured Miners and the Dredge Foreman hold the watchtower! Watch out for fiery ring slams!',
        },
        yMin: 160,
        yMax: 790,
        campPos: { x: 420, y: 720 },
        nodes: [
          { id: 'fir_n5', name: { pt: 'Cristal de Chuva Solar', en: 'Solar Rain Crystal' }, x: 735, y: 580, shards: 18, xp: 90, gratitude: 28 },
        ],
        mobs: [
          { kind: 'enforcer', x: 340, y: 515, hpMult: 1.55 },
          { kind: 'enforcer', x: 635, y: 515, hpMult: 1.55 },
        ],
        lieutenant: {
          name: { pt: 'Capataz da Draga', en: 'Dredge Foreman' },
          subtitle: { pt: 'Tenente da Serra • Chefe do Ato I', en: 'Ridge Lieutenant • Act I Boss' },
          textureKey: 'fire_boss_atravessador',
          tint: 0xfdba74,
          x: 480,
          y: 330,
          maxHp: 940,
          damage: 28,
          speed: 86,
          guaranteedDropId: 'tool_lanca_chuva',
        },
      },
    ],
    clearReward: {
      metaGratitude: 75,
      solarShards: 50,
      guaranteedGearId: 'tool_lanca_chuva',
    },
  },

  congress: {
    mapId: 'congress',
    chapterNum: 4,
    title: { pt: 'Ato I: Marcha na Esplanada', en: 'Act I: Esplanade March' },
    subtitle: { pt: 'Reconhecimento em Brasília • 3 Terraços', en: 'Brasília Field Recon • 3 Terraces' },
    introBrief: {
      pt: 'Avance pelos terraços de mármore da Esplanada até a Rampa do Plenário para abrir a votação final da Reforma 2030!',
      en: 'Advance up the marble terraces of the Esplanade to the Congress Ramp to open the final Reform 2030 vote!',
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
          pt: 'Assessores e Drones de Fake News bloqueiam a entrada dos dossiês abertos. Limpe a alameda!',
          en: 'Staffers and Fake-News Drones block the open-budget dossiers. Clear the promenade!',
        },
        yMin: 1710,
        yMax: 2360,
        campPos: { x: 480, y: 2260 },
        ladderUp: { id: 'con_lad_1', x: 480, bottomY: 1720, topY: 1555 },
        nodes: [
          { id: 'con_n1', name: { pt: 'Dossiê Aberto', en: 'Open-Budget Dossier' }, x: 245, y: 2045, shards: 16, xp: 75, gratitude: 22 },
          { id: 'con_n2', name: { pt: 'Petição Popular', en: "People's Petition" }, x: 720, y: 1855, shards: 18, xp: 80, gratitude: 24 },
        ],
        mobs: [
          { kind: 'lobbyist', x: 350, y: 1985, hpMult: 1.7 },
          { kind: 'disinfo_bot', x: 600, y: 1945, hpMult: 1.65 },
          { kind: 'lobbyist', x: 480, y: 1835, hpMult: 1.7 },
        ],
      },
      {
        index: 2,
        name: { pt: 'Terraço 2 • Espelho d’Água', en: 'Terrace 2 • Reflecting Pool Terrace' },
        storyBeat: {
          pt: 'Drones Atiradores e Influenciadores de Brasília dominam o espelho d’água. Desvie dos lasers vermelhos!',
          en: 'Shooter Drones and Capital Influencers dominate the reflecting pool. Dodge the red sightlines!',
        },
        yMin: 930,
        yMax: 1570,
        campPos: { x: 480, y: 1495 },
        ladderUp: { id: 'con_lad_2', x: 480, bottomY: 940, topY: 775 },
        nodes: [
          { id: 'con_n3', name: { pt: 'Dossiê Aberto', en: 'Open-Budget Dossier' }, x: 240, y: 1260, shards: 18, xp: 85, gratitude: 25 },
          { id: 'con_n4', name: { pt: 'Terminal Transparência', en: 'Transparency Terminal' }, x: 730, y: 1090, shards: 20, xp: 90, gratitude: 26 },
        ],
        mobs: [
          { kind: 'mercenary', x: 325, y: 1245, hpMult: 1.75 },
          { kind: 'influencer', x: 490, y: 1170, hpMult: 1.75 },
          { kind: 'mercenary', x: 660, y: 1215, hpMult: 1.75 },
          { kind: 'disinfo_bot', x: 480, y: 1045, hpMult: 1.7 },
        ],
      },
      {
        index: 3,
        name: { pt: 'Terraço 3 • Rampa do Plenário', en: 'Terrace 3 • Congress Ramp' },
        storyBeat: {
          pt: 'Seguranças de Gabinete e o Chefe de Gabinete Sombra tentam trancar a rampa. Vença para abrir o Plenário!',
          en: 'Office Guards and the Shadow Chief of Staff try to lock the ramp. Defeat them to open the Floor!',
        },
        yMin: 160,
        yMax: 790,
        campPos: { x: 480, y: 720 },
        nodes: [
          { id: 'con_n5', name: { pt: 'Constituição Solar', en: 'Solar Charter Node' }, x: 740, y: 580, shards: 24, xp: 110, gratitude: 34 },
        ],
        mobs: [
          { kind: 'enforcer', x: 335, y: 515, hpMult: 1.8 },
          { kind: 'influencer', x: 635, y: 510, hpMult: 1.75 },
        ],
        lieutenant: {
          name: { pt: 'Chefe de Gabinete Sombra', en: 'Shadow Chief of Staff' },
          subtitle: { pt: 'Guardião da Rampa • Chefe do Ato I', en: 'Ramp Guardian • Act I Boss' },
          textureKey: 'congress_boss_relator',
          tint: 0xe2e8f0,
          x: 480,
          y: 330,
          maxHp: 1180,
          damage: 32,
          speed: 90,
          guaranteedDropId: 'emblem_republica_solar',
        },
      },
    ],
    clearReward: {
      metaGratitude: 100,
      solarShards: 68,
      guaranteedGearId: 'emblem_republica_solar',
    },
  },
};

export function getExpedition(mapId: MapId): ExpeditionDef {
  return EXPEDITIONS[mapId] ?? EXPEDITIONS.goiania;
}
