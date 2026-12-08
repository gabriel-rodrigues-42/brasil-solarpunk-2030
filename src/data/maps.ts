import type { LocalizedText } from '../i18n/translations';
import type { DistrictId } from '../game/types';
import { DISTRICTS, type DistrictDef } from './districts';
import { CIVIC_PROBLEMS, RIVER_CIVIC_PROBLEMS, FIRE_CIVIC_PROBLEMS, CONGRESS_CIVIC_PROBLEMS, type CivicProblemDef } from './civicProblems';
import { BOSS_ROSTER, RIVER_BOSS_ROSTER, FIRE_BOSS_ROSTER, CONGRESS_BOSS_ROSTER, type BossStageDef } from './barks';
import { TEXTURE_KEYS } from '../game/assetManifest';
import type { MusicStyle } from '../services/audio';

/**
 * The mandate ladder. A MapDef is everything that makes a map different; the scene and its systems
 * read it instead of hard-coding Map 1. Adding a map = a MapDef (+ art files listed in `art`).
 */
export type MapId = 'goiania' | 'river' | 'fire' | 'congress';

export interface MapArtFile {
  /** Texture key the game uses for this map. */
  key: string;
  /** Path under /public. */
  path: string;
  /** Square frame size for 2-frame sheets; omitted for single images. */
  frame?: number;
}

export interface MapDef {
  id: MapId;
  /** 1-based position on the ladder. */
  order: number;
  mandate: LocalizedText;
  /** Default city name (Map 1 can be replaced by the "city of the day"). */
  cityName: string;
  /** What the main meter measures. */
  progressLabel: LocalizedText;
  districts: DistrictDef[];
  districtsById: Record<DistrictId, DistrictDef>;
  civicProblems: CivicProblemDef[];
  bosses: BossStageDef[];
  /** Difficulty: multiplies the threat clock's rate. */
  threatMult: number;
  /** Tint applied to Map 1 ground/buildings/enemies while this map's own art is missing. */
  fallbackTint: number | null;
  /** Map 1 texture key → this map's texture key. Used only when the map's texture is loaded. */
  skins: Partial<Record<string, string>>;
  /** Art files that exist for this map (filled in as art lands); loaded when the map starts. */
  art: MapArtFile[];
  hazard: 'flood' | 'fire' | 'vote' | null;
  /** Where the main meter starts (Map 3's forest starts half standing). */
  startPct: number;
  music: MusicStyle;
  /** Map-select card art (16:9). */
  card: string;
  victoryLine: LocalizedText;
  /** What clearing it unlocks for every map (shown on the victory card); null = nothing. */
  rewardLine: LocalizedText | null;
  nextMap: MapId | null;
  /** Map-specific enemy names (death causes); Map 1 uses the defaults in enemies.ts. */
  enemyNames?: Partial<Record<'lobbyist' | 'mercenary' | 'disinfo_bot' | 'influencer' | 'enforcer', LocalizedText>>;
}

const withDistrictNames = (names: Record<DistrictId, { name: LocalizedText; shortName: LocalizedText }>): DistrictDef[] =>
  DISTRICTS.map((d) => ({ ...d, ...names[d.id] }));

const byId = (ds: DistrictDef[]) => Object.fromEntries(ds.map((d) => [d.id, d])) as Record<DistrictId, DistrictDef>;

const RIVER_DISTRICTS = withDistrictNames({
  nw: { name: { pt: 'Feira do Porto', en: 'Port Market' }, shortName: { pt: 'Feira', en: 'Market' } },
  ne: { name: { pt: 'Ilha das Palafitas', en: 'Stilt Island' }, shortName: { pt: 'Palafitas', en: 'Stilts' } },
  sw: { name: { pt: 'Igarapé das Garças', en: 'Heron Creek' }, shortName: { pt: 'Igarapé', en: 'Creek' } },
  se: { name: { pt: 'Orla do Rio', en: 'Riverfront' }, shortName: { pt: 'Orla', en: 'Riverfront' } },
});

const FIRE_DISTRICTS = withDistrictNames({
  nw: { name: { pt: 'Rio Turvo', en: 'Muddy River' }, shortName: { pt: 'Rio', en: 'River' } },
  ne: { name: { pt: 'Pista Clandestina', en: 'Hidden Airstrip' }, shortName: { pt: 'Pista', en: 'Airstrip' } },
  sw: { name: { pt: 'Clareira do Garimpo', en: 'Mining Clearing' }, shortName: { pt: 'Clareira', en: 'Clearing' } },
  se: { name: { pt: 'Terra Indígena', en: 'Indigenous Land' }, shortName: { pt: 'T. Indígena', en: 'Indig. Land' } },
});

const F = '/assets/maps/fire/';
/** Map 3 art (all landed 2026-12-08, Gemini 4 Neon). */
const FIRE_ART: MapArtFile[] = [
  { key: 'fire_tile_burnt', path: `${F}tile_forest_burnt.jpg` },
  { key: 'fire_tile_alive', path: `${F}tile_forest_alive.jpg` },
  { key: 'fire_river_mercury', path: `${F}tile_river_mercury.jpg` },
  { key: 'fire_river_clean', path: `${F}tile_river_clean.jpg` },
  { key: 'fire_cell', path: `${F}fire_cell_sheet.png`, frame: 256 },
  { key: 'fire_ash', path: `${F}ash_patch.png` },
  { key: 'fire_tree_alive', path: `${F}tree_canopy_alive.png` },
  { key: 'fire_tree_burnt', path: `${F}tree_canopy_burnt.png` },
  { key: 'fire_camp', path: `${F}camp_garimpo.png` },
  { key: 'fire_camp_destroyed', path: `${F}camp_destroyed.png` },
  { key: 'fire_dredge_raft', path: `${F}dredge_raft.png` },
  { key: 'fire_worker_pen', path: `${F}worker_pen.png` },
  { key: 'fire_worker_freed', path: `${F}worker_freed.png` },
  { key: 'fire_plane', path: `${F}plane_smuggler.png` },
  { key: 'fire_enemy_escavadeira', path: `${F}enemy_escavadeira_sheet.png`, frame: 256 },
  { key: 'fire_enemy_seguranca', path: `${F}enemy_seguranca_sheet.png`, frame: 256 },
  { key: 'fire_enemy_drone', path: `${F}enemy_drone_sheet.png`, frame: 256 },
  { key: 'fire_enemy_certificador', path: `${F}enemy_certificador_sheet.png`, frame: 256 },
  { key: 'fire_enemy_blindado', path: `${F}enemy_blindado_sheet.png`, frame: 256 },
  { key: 'fire_boss_atravessador', path: `${F}boss_atravessador_sheet.png`, frame: 320 },
  { key: 'fire_boss_patrao', path: `${F}boss_patrao_fogo_sheet.png`, frame: 320 },
  { key: 'fire_boss_barao', path: `${F}boss_barao_mercurio_sheet.png`, frame: 320 },
  { key: 'fire_water_bolt', path: `${F}proj_water_bolt.png` },
  { key: 'fire_plaza', path: `${F}plaza_fire.png` },
  { key: 'fire_obstacle', path: `${F}prop_obstacle_fire.png` },
  { key: 'fire_water_splash', path: `${F}fx_water_splash.png` },
];

const CONGRESS_DISTRICTS = withDistrictNames({
  nw: { name: { pt: 'Esplanada dos Ministérios', en: 'Ministries Esplanade' }, shortName: { pt: 'Esplanada', en: 'Esplanade' } },
  ne: { name: { pt: 'Congresso (Plenário)', en: 'Congress (Floor)' }, shortName: { pt: 'Plenário', en: 'Floor' } },
  sw: { name: { pt: 'Rodoviária do Povo', en: "People's Bus Station" }, shortName: { pt: 'Rodoviária', en: 'Bus Station' } },
  se: { name: { pt: 'Praça dos Três Poderes', en: 'Three Powers Square' }, shortName: { pt: '3 Poderes', en: '3 Powers' } },
});

const C = '/assets/maps/congress/';
/** Map 4 art (all landed 2026-12-08, Gemini 4 Neon). */
const CONGRESS_ART: MapArtFile[] = [
  { key: 'congress_tile_grey', path: `${C}tile_esplanada_grey.jpg` },
  { key: 'congress_tile_solar', path: `${C}tile_esplanada_solar.jpg` },
  { key: 'congress_zone_neutral', path: `${C}zone_bancada_neutral.png` },
  { key: 'congress_zone_ours', path: `${C}zone_bancada_ours.png` },
  { key: 'congress_zone_lobby', path: `${C}zone_bancada_lobby.png` },
  { key: 'congress_ministerio_grey', path: `${C}building_ministerio_grey.png` },
  { key: 'congress_ministerio_solar', path: `${C}building_ministerio_solar.png` },
  { key: 'congress_congresso_grey', path: `${C}building_congresso_grey.png` },
  { key: 'congress_congresso_solar', path: `${C}building_congresso_solar.png` },
  { key: 'congress_rodoviaria', path: `${C}building_rodoviaria.png` },
  { key: 'congress_jabuti', path: `${C}prop_jabuti.png` },
  { key: 'congress_jabuti_broken', path: `${C}prop_jabuti_broken.png` },
  { key: 'congress_terminal', path: `${C}prop_budget_terminal.png` },
  { key: 'congress_terminal_open', path: `${C}prop_budget_terminal_open.png` },
  { key: 'congress_bus', path: `${C}prop_caravan_bus.png` },
  { key: 'congress_pool', path: `${C}prop_reflecting_pool.png` },
  { key: 'congress_enemy_assessor', path: `${C}enemy_assessor_sheet.png`, frame: 256 },
  { key: 'congress_enemy_lobista', path: `${C}enemy_lobista_mala_sheet.png`, frame: 256 },
  { key: 'congress_enemy_seguranca', path: `${C}enemy_seguranca_gabinete_sheet.png`, frame: 256 },
  { key: 'congress_enemy_drone', path: `${C}enemy_drone_fakenews_sheet.png`, frame: 256 },
  { key: 'congress_enemy_influencer', path: `${C}enemy_influencer_brasilia_sheet.png`, frame: 256 },
  { key: 'congress_boss_relator', path: `${C}boss_relator_fantasma_sheet.png`, frame: 320 },
  { key: 'congress_boss_centrao', path: `${C}boss_rei_centrao_sheet.png`, frame: 320 },
  { key: 'congress_boss_lobby', path: `${C}boss_dono_lobby_sheet.png`, frame: 320 },
  { key: 'congress_plaza', path: `${C}plaza_congress.png` },
  { key: 'congress_obstacle', path: `${C}prop_obstacle_congress.png` },
  { key: 'congress_enemy_drone_shooter', path: `${C}enemy_drone_shooter_sheet.png`, frame: 256 },
];

/** Art any map may use once Map 4 is cleared (the Caneta da Reforma's stamp). */
export const CANETA_ART: MapArtFile[] = [{ key: 'congress_lei_stamp', path: `${C}proj_lei_stamp.png` }];

/** Map 4's ending comic (shown on the victory card). */
export const ENDING_PANELS = [1, 2, 3, 4].map((n) => `${C}ending_panel_${n}.jpg`);

/** Art any map may use once its reward is unlocked (the Avião-Tanque's water curtain). */
export const SHARED_REWARD_ART: MapArtFile[] = [
  { key: 'fire_water_curtain', path: `${F}proj_water_curtain.png` },
  { key: 'fire_water_bomber', path: `${F}weapon_aviao_tanque.png` },
];

const R = '/assets/maps/river/';
/** Every file the river art brief asks for, keyed for the game. Only those listed in RIVER_ART_READY load. */
const RIVER_ART_ALL: MapArtFile[] = [
  { key: 'river_tile_grey', path: `${R}tile_river_grey.jpg` },
  { key: 'river_tile_solar', path: `${R}tile_river_solar.jpg` },
  { key: 'river_flood_water', path: `${R}tile_flood_water.png` },
  { key: 'river_walkway', path: `${R}prop_stilt_walkway.png` },
  { key: 'river_palafita_grey', path: `${R}building_palafita_grey.png` },
  { key: 'river_palafita_solar', path: `${R}building_palafita_solar.png` },
  { key: 'river_market_grey', path: `${R}building_market_grey.png` },
  { key: 'river_market_solar', path: `${R}building_market_solar.png` },
  { key: 'river_waterworks_grey', path: `${R}building_waterworks_grey.png` },
  { key: 'river_waterworks_solar', path: `${R}building_waterworks_solar.png` },
  { key: 'river_drain_broken', path: `${R}prop_drain_garden_broken.png` },
  { key: 'river_drain_fixed', path: `${R}prop_drain_garden.png` },
  { key: 'river_acai_palm', path: `${R}prop_acai_palm.png` },
  { key: 'river_landfill', path: `${R}prop_landfill_pile.png` },
  { key: 'river_enemy_grileiro', path: `${R}enemy_grileiro_sheet.png`, frame: 256 },
  { key: 'river_enemy_jaguncao', path: `${R}enemy_jaguncao_sheet.png`, frame: 256 },
  { key: 'river_enemy_dronefake', path: `${R}enemy_dronefake_sheet.png`, frame: 256 },
  { key: 'river_enemy_coach', path: `${R}enemy_coach_sheet.png`, frame: 256 },
  { key: 'river_enemy_barqueiro', path: `${R}enemy_barqueiro_sheet.png`, frame: 256 },
  { key: 'river_boss_aterro', path: `${R}boss_rei_do_aterro_sheet.png`, frame: 320 },
  { key: 'river_boss_balsa', path: `${R}boss_coronel_da_balsa_sheet.png`, frame: 320 },
  { key: 'river_boss_sombra', path: `${R}boss_governador_sombra_sheet.png`, frame: 320 },
  { key: 'river_ally_boto', path: `${R}ally_boto_sheet.png`, frame: 256 },
  { key: 'river_ally_rede', path: `${R}ally_rede_sheet.png`, frame: 256 },
  { key: 'river_plaza', path: `${R}plaza_river.png` },
  { key: 'river_walkway_v', path: `${R}prop_stilt_walkway_v.png` },
  { key: 'river_obstacle', path: `${R}prop_obstacle_river.png` },
];
/** File names (from RIVER_ART_ALL) that have actually landed in public/assets/maps/river. */
const RIVER_ART_READY: string[] = RIVER_ART_ALL.map((f) => f.path.slice(R.length)); // all landed 2026-12-08 (Gemini 4 Neon)

export const MAPS: Record<MapId, MapDef> = {
  goiania: {
    id: 'goiania',
    order: 1,
    mandate: { pt: 'Prefeitura', en: 'City Hall' },
    cityName: 'Goiânia',
    progressLabel: { pt: 'Solarpunk', en: 'Solarpunk' },
    districts: DISTRICTS,
    districtsById: byId(DISTRICTS),
    civicProblems: CIVIC_PROBLEMS,
    bosses: BOSS_ROSTER,
    threatMult: 1,
    fallbackTint: null,
    skins: {},
    art: [],
    hazard: null,
    startPct: 0,
    music: 'baiao',
    card: '/assets/maps/goiania/map_card_goiania.jpg',
    victoryLine: {
      pt: 'Derrotamos o Cartel da Burocracia e iluminamos {city} inteira (+3.000 pts)!',
      en: 'We defeated the Bureaucracy Cartel and transformed all of {city} (+3,000 pts)!',
    },
    rewardLine: null,
    nextMap: 'river',
  },
  river: {
    id: 'river',
    order: 2,
    mandate: { pt: 'Governo do Estado', en: 'State Government' },
    cityName: 'Maré Alta',
    progressLabel: { pt: 'Solarpunk', en: 'Solarpunk' },
    districts: RIVER_DISTRICTS,
    districtsById: byId(RIVER_DISTRICTS),
    civicProblems: RIVER_CIVIC_PROBLEMS,
    bosses: RIVER_BOSS_ROSTER,
    threatMult: 1.15,
    fallbackTint: 0x9fd8c8,
    skins: {
      [TEXTURE_KEYS.cityBlockDark]: 'river_tile_grey',
      [TEXTURE_KEYS.cityBlockSolar]: 'river_tile_solar',
      [TEXTURE_KEYS.buildingGreyA]: 'river_palafita_grey',
      [TEXTURE_KEYS.buildingSolarA]: 'river_palafita_solar',
      [TEXTURE_KEYS.buildingGreyB]: 'river_market_grey',
      [TEXTURE_KEYS.buildingSolarB]: 'river_market_solar',
      [TEXTURE_KEYS.buildingGreyC]: 'river_waterworks_grey',
      [TEXTURE_KEYS.buildingSolarC]: 'river_waterworks_solar',
      [TEXTURE_KEYS.treeIpeYellow]: 'river_acai_palm',
      [TEXTURE_KEYS.treeIpePink]: 'river_acai_palm',
      [TEXTURE_KEYS.propBarricade]: 'river_obstacle',
      [TEXTURE_KEYS.plazaMedallion]: 'river_plaza',
      [TEXTURE_KEYS.enemyLobbyist]: 'river_enemy_grileiro',
      [TEXTURE_KEYS.enemyMercenary]: 'river_enemy_jaguncao',
      [TEXTURE_KEYS.enemyBot]: 'river_enemy_dronefake',
      [TEXTURE_KEYS.enemyInfluencer]: 'river_enemy_coach',
      [TEXTURE_KEYS.enemyEnforcer]: 'river_enemy_barqueiro',
    },
    art: RIVER_ART_ALL.filter((f) => RIVER_ART_READY.includes(f.path.slice(R.length))),
    hazard: 'flood',
    startPct: 0,
    music: 'carimbo',
    card: '/assets/maps/river/map_card_river.jpg',
    victoryLine: {
      pt: 'Derrubamos o Governador-Sombra e a água voltou a ser do povo de {city} (+3.000 pts)!',
      en: "We toppled the Shadow Governor and {city}'s water belongs to the people again (+3,000 pts)!",
    },
    rewardLine: { pt: 'Novos aliados em todos os mapas: Boto Guardião e Rede Comunitária!', en: 'New allies on every map: Guardian River Dolphin and Community Net!' },
    nextMap: 'fire',
    enemyNames: {
      lobbyist: { pt: 'Grileiro', en: 'Land Grabber' },
      mercenary: { pt: 'Jagunço', en: 'Hired Gun' },
      disinfo_bot: { pt: 'Drone de fake news', en: 'Fake-News Drone' },
      influencer: { pt: 'Coach de palco', en: 'Stage Coach' },
      enforcer: { pt: 'Barqueiro armado', en: 'Armed Boatman' },
    },
  },
  fire: {
    id: 'fire',
    order: 3,
    mandate: { pt: 'Força-Tarefa Federal', en: 'Federal Task Force' },
    cityName: 'Serra do Fogo',
    progressLabel: { pt: 'Floresta em pé', en: 'Forest standing' },
    districts: FIRE_DISTRICTS,
    districtsById: byId(FIRE_DISTRICTS),
    civicProblems: FIRE_CIVIC_PROBLEMS,
    bosses: FIRE_BOSS_ROSTER,
    threatMult: 1.22,
    fallbackTint: 0xffc49a,
    skins: {
      [TEXTURE_KEYS.cityBlockDark]: 'fire_tile_burnt',
      [TEXTURE_KEYS.cityBlockSolar]: 'fire_tile_alive',
      [TEXTURE_KEYS.buildingGreyA]: 'fire_tree_burnt',
      [TEXTURE_KEYS.buildingSolarA]: 'fire_tree_alive',
      [TEXTURE_KEYS.buildingGreyB]: 'fire_tree_burnt',
      [TEXTURE_KEYS.buildingSolarB]: 'fire_tree_alive',
      [TEXTURE_KEYS.buildingGreyC]: 'fire_tree_burnt',
      [TEXTURE_KEYS.buildingSolarC]: 'fire_tree_alive',
      [TEXTURE_KEYS.treeIpeYellow]: 'fire_tree_alive',
      [TEXTURE_KEYS.treeIpePink]: 'fire_tree_alive',
      [TEXTURE_KEYS.propBarricade]: 'fire_obstacle',
      [TEXTURE_KEYS.plazaMedallion]: 'fire_plaza',
      [TEXTURE_KEYS.enemyLobbyist]: 'fire_enemy_escavadeira',
      [TEXTURE_KEYS.enemyMercenary]: 'fire_enemy_seguranca',
      [TEXTURE_KEYS.enemyBot]: 'fire_enemy_drone',
      [TEXTURE_KEYS.enemyInfluencer]: 'fire_enemy_certificador',
      [TEXTURE_KEYS.enemyEnforcer]: 'fire_enemy_blindado',
    },
    art: FIRE_ART,
    hazard: 'fire',
    startPct: 45,
    music: 'boi',
    card: '/assets/maps/fire/map_card_fire.jpg',
    victoryLine: {
      pt: 'Derrubamos o Barão do Mercúrio: a floresta de {city} está de pé e o rio corre limpo (+3.000 pts)!',
      en: "We brought down the Mercury Baron: {city}'s forest is standing and the river runs clean (+3,000 pts)!",
    },
    rewardLine: {
      pt: 'Recompensa em todos os mapas: a arma Avião-Tanque e o aliado Brigadista!',
      en: 'Reward on every map: the Water Bomber weapon and the Brigadista ally!',
    },
    nextMap: 'congress',
    enemyNames: {
      lobbyist: { pt: 'Escavadeira', en: 'Excavator' },
      mercenary: { pt: 'Segurança do garimpo', en: 'Mine Guard' },
      disinfo_bot: { pt: 'Drone de vigilância', en: 'Surveillance Drone' },
      influencer: { pt: 'Certificador falso', en: 'Fake Certifier' },
      enforcer: { pt: 'Blindado do garimpo', en: 'Armoured Miner' },
    },
  },
  congress: {
    id: 'congress',
    order: 4,
    mandate: { pt: 'Presidência', en: 'Presidency' },
    cityName: 'Brasília',
    progressLabel: { pt: 'Votos no plenário', en: 'Floor votes' },
    districts: CONGRESS_DISTRICTS,
    districtsById: byId(CONGRESS_DISTRICTS),
    civicProblems: CONGRESS_CIVIC_PROBLEMS,
    bosses: CONGRESS_BOSS_ROSTER,
    threatMult: 1.28,
    fallbackTint: 0xe2e8f0,
    skins: {
      [TEXTURE_KEYS.cityBlockDark]: 'congress_tile_grey',
      [TEXTURE_KEYS.cityBlockSolar]: 'congress_tile_solar',
      [TEXTURE_KEYS.buildingGreyA]: 'congress_ministerio_grey',
      [TEXTURE_KEYS.buildingSolarA]: 'congress_ministerio_solar',
      [TEXTURE_KEYS.buildingGreyB]: 'congress_congresso_grey',
      [TEXTURE_KEYS.buildingSolarB]: 'congress_congresso_solar',
      [TEXTURE_KEYS.buildingGreyC]: 'congress_ministerio_grey',
      [TEXTURE_KEYS.buildingSolarC]: 'congress_ministerio_solar',
      [TEXTURE_KEYS.propBarricade]: 'congress_obstacle',
      [TEXTURE_KEYS.plazaMedallion]: 'congress_plaza',
      [TEXTURE_KEYS.enemyLobbyist]: 'congress_enemy_assessor',
      [TEXTURE_KEYS.enemyMercenary]: 'congress_enemy_drone_shooter',
      [TEXTURE_KEYS.enemyBot]: 'congress_enemy_drone',
      [TEXTURE_KEYS.enemyInfluencer]: 'congress_enemy_influencer',
      [TEXTURE_KEYS.enemyEnforcer]: 'congress_enemy_seguranca',
    },
    art: CONGRESS_ART,
    hazard: 'vote',
    startPct: 30,
    music: 'marcha',
    card: '/assets/maps/congress/map_card_congress.jpg',
    victoryLine: {
      pt: 'A reforma passou! Derrubamos o Dono do Lobby e o plenário votou com o povo (+3.000 pts)!',
      en: 'The reform passed! We took down the Lobby Boss and the floor voted with the people (+3,000 pts)!',
    },
    rewardLine: {
      pt: 'Recompensa em todos os mapas: a arma Caneta da Reforma! E agora: Mandato Livre (modo sem fim) na tela inicial.',
      en: 'Reward on every map: the Reform Pen weapon! And now: Free Mandate (endless mode) on the title screen.',
    },
    nextMap: null,
    enemyNames: {
      lobbyist: { pt: 'Assessor', en: 'Staffer' },
      mercenary: { pt: 'Drone atirador', en: 'Shooter Drone' },
      disinfo_bot: { pt: 'Drone de fake news', en: 'Fake-News Drone' },
      influencer: { pt: 'Influenciador de Brasília', en: 'Capital Influencer' },
      enforcer: { pt: 'Segurança de gabinete', en: 'Office Guard' },
    },
  },
};

export const MAP_LADDER: MapId[] = ['goiania', 'river', 'fire', 'congress'];

/** Ladder entries that aren't playable yet, shown on the map select. */
export const MAP_TEASERS: { order: number; mandate: LocalizedText; name: LocalizedText; style: 'silhouette' | 'locked'; card?: string }[] = [
];

/** Map 1 is always open; every other map opens when the previous one on the ladder is cleared. */
export function isMapUnlocked(id: MapId, cleared: readonly string[]): boolean {
  const idx = MAP_LADDER.indexOf(id);
  return idx <= 0 || cleared.includes(MAP_LADDER[idx - 1]);
}

export const getMap = (id: string | null | undefined): MapDef => MAPS[(id as MapId) in MAPS ? (id as MapId) : 'goiania'];
