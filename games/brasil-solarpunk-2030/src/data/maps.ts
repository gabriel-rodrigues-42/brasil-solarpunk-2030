import type { LocalizedText } from '../i18n/translations';
import type { DistrictId } from '../game/types';
import { MAP_IDS, isValidMapId, type MapId } from './mapIds';
export { MAP_IDS, isValidMapId, type MapId };
import { DISTRICTS, type DistrictDef } from './districts';
import {
  CIVIC_PROBLEMS,
  RIVER_CIVIC_PROBLEMS,
  FIRE_CIVIC_PROBLEMS,
  CONGRESS_CIVIC_PROBLEMS,
  CAATINGA_CIVIC_PROBLEMS,
  PANTANAL_CIVIC_PROBLEMS,
  ATLANTICA_CIVIC_PROBLEMS,
  ARAUCARIA_CIVIC_PROBLEMS,
  type CivicProblemDef,
} from './civicProblems';
import {
  BOSS_ROSTER,
  RIVER_BOSS_ROSTER,
  FIRE_BOSS_ROSTER,
  CONGRESS_BOSS_ROSTER,
  CAATINGA_BOSS_ROSTER,
  PANTANAL_BOSS_ROSTER,
  ATLANTICA_BOSS_ROSTER,
  ARAUCARIA_BOSS_ROSTER,
  type BossStageDef,
} from './barks';
import { TEXTURE_KEYS } from '../game/assetManifest';
import { MAP1_ATLAS_DATA, MAP1_ATLAS_KEY, MAP1_ATLAS_PATH } from '../game/map1Atlas';
import type { MusicStyle } from '../services/audio';
import { assetUrl } from '../services/assetUrl';

/**
 * The mandate ladder. A MapDef is everything that makes a map different; the scene and its systems
 * read it instead of hard-coding Map 1. Adding a map = a MapDef (+ art files listed in `art`).
 */

export interface MapArtFile {
  /** Texture key the game uses for this map. */
  key: string;
  /** Path under /public (versioned via assetUrl). */
  path: string;
  /** Square frame size for 2-frame sheets; omitted for single images. */
  frame?: number;
  /** Inline JSON Hash atlas data when loading a packed sprite atlas. */
  atlas?: object;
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
  /** Art files needed on frame 1 of this map; loaded when the map starts. */
  art: MapArtFile[];
  /** Late-run art (bosses, phase 2/3 enemies) background-loaded right after frame 1 renders. */
  deferredArt?: MapArtFile[];
  hazard: 'flood' | 'fire' | 'vote' | null;
  /** Where the main meter starts (Map 3's forest starts half standing). */
  startPct: number;
  music: MusicStyle;
  /** Map-select card art (16:9). */
  card: string;
  /** Score bonus awarded on hitting 100% (used in MandateSystem + matches victoryLine). */
  victoryScoreBonus?: number;
  victoryLine: LocalizedText;
  /** What clearing it unlocks for every map (shown on the victory card); null = nothing. */
  rewardLine: LocalizedText | null;
  nextMap: MapId | null;
  /** Map-specific enemy names (death causes); Map 1 uses the defaults in enemies.ts. */
  enemyNames?: Partial<Record<'lobbyist' | 'mercenary' | 'disinfo_bot' | 'influencer' | 'enforcer', LocalizedText>>;
}

const withDistrictNames = (
  names: Record<DistrictId, { name: LocalizedText; shortName: LocalizedText }>,
): DistrictDef[] => DISTRICTS.map((d) => ({ ...d, ...names[d.id] }));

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

const S = '/assets/sprites/';
const T = '/assets/tiles/';

/** Map 1 frame-1 art: tiles, plaza, opening lobbyist (+4f walk), and the 9-in-1 static buildings/trees/barricade atlas. */
export const MAP1_CORE_ART: MapArtFile[] = [
  { key: TEXTURE_KEYS.enemyLobbyist, path: assetUrl(`${S}lobbyist_sheet.webp`), frame: 256 },
  { key: TEXTURE_KEYS.enemyLobbyistWalk, path: assetUrl(`${S}enemy_lobbyist_walk_4f.webp`), frame: 256 },
  { key: TEXTURE_KEYS.cityBlockDark, path: assetUrl(`${T}tile_city_grey.webp`) },
  { key: TEXTURE_KEYS.cityBlockSolar, path: assetUrl(`${T}tile_city_solar.webp`) },
  { key: TEXTURE_KEYS.plazaMedallion, path: assetUrl(`${T}plaza_solar_medallion.webp`) },
  { key: MAP1_ATLAS_KEY, path: assetUrl(MAP1_ATLAS_PATH), atlas: MAP1_ATLAS_DATA },
];

/** Map 1 late-run art (mercenaries arrive >45s threat, bots >65s, bosses >=60s, phases 2/3 later, trees on bloom). */
export const MAP1_DEFERRED_ART: MapArtFile[] = [
  { key: TEXTURE_KEYS.treeIpeYellow, path: assetUrl(`${S}tree_ipe_yellow.webp`) },
  { key: TEXTURE_KEYS.treeIpePink, path: assetUrl(`${S}tree_ipe_pink.webp`) },
  { key: TEXTURE_KEYS.enemyMercenary, path: assetUrl(`${S}mercenary_sheet.webp`), frame: 256 },
  { key: TEXTURE_KEYS.enemyMercenaryWalk, path: assetUrl(`${S}enemy_mercenary_walk_4f.webp`), frame: 256 },
  { key: TEXTURE_KEYS.enemyBot, path: assetUrl(`${S}disinfo_bot_sheet.webp`), frame: 256 },
  { key: TEXTURE_KEYS.enemyInfluencer, path: assetUrl(`${S}influencer_sheet.webp`), frame: 256 },
  { key: TEXTURE_KEYS.enemyInfluencerWalk, path: assetUrl(`${S}enemy_influencer_walk_4f.webp`), frame: 256 },
  { key: TEXTURE_KEYS.enemyEnforcer, path: assetUrl(`${S}enforcer_sheet.webp`), frame: 256 },
  { key: TEXTURE_KEYS.enemyEnforcerWalk, path: assetUrl(`${S}enemy_enforcer_walk_4f.webp`), frame: 256 },
  { key: TEXTURE_KEYS.enemyBoss, path: assetUrl(`${S}boss_baron_sheet.webp`), frame: 320 },
];

/** Base 4 allies (player starts with 0 allies and needs 24 ✦ to hire; background-loaded right after frame 1). */
export const BASE_ALLY_ART: MapArtFile[] = [
  { key: TEXTURE_KEYS.allyBodyguard, path: assetUrl(`${S}ally_bodyguard_sheet.webp`), frame: 256 },
  { key: TEXTURE_KEYS.allyVolunteer, path: assetUrl(`${S}ally_volunteer_sheet.webp`), frame: 256 },
  { key: TEXTURE_KEYS.allyDrone, path: assetUrl(`${S}ally_drone_sheet.webp`), frame: 256 },
  { key: TEXTURE_KEYS.allyJournalist, path: assetUrl(`${S}ally_journalist_sheet.webp`), frame: 256 },
];

/** Mid-run pop-up event sprites (v6.5 Item 5; lazy-loaded right after frame 1). */
export const EVENT_ART: MapArtFile[] = [
  { key: 'event_vendor_stall', path: assetUrl(`${S}event_vendor_stall.webp`) },
  { key: 'event_supply_cart', path: assetUrl(`${S}event_supply_cart.webp`) },
];

const F = '/assets/maps/fire/';
/** Map 3 frame-1 art (all converted to WebP). */
const FIRE_ART: MapArtFile[] = [
  { key: 'fire_tile_burnt', path: assetUrl(`${F}tile_forest_burnt.webp`) },
  { key: 'fire_tile_alive', path: assetUrl(`${F}tile_forest_alive.webp`) },
  { key: 'fire_river_mercury', path: assetUrl(`${F}tile_river_mercury.webp`) },
  { key: 'fire_river_clean', path: assetUrl(`${F}tile_river_clean.webp`) },
  { key: 'fire_cell', path: assetUrl(`${F}fire_cell_sheet.webp`), frame: 256 },
  { key: 'fire_ash', path: assetUrl(`${F}ash_patch.webp`) },
  { key: 'fire_tree_alive', path: assetUrl(`${F}tree_canopy_alive.webp`) },
  { key: 'fire_tree_burnt', path: assetUrl(`${F}tree_canopy_burnt.webp`) },
  { key: 'fire_camp', path: assetUrl(`${F}camp_garimpo.webp`) },
  { key: 'fire_camp_destroyed', path: assetUrl(`${F}camp_destroyed.webp`) },
  { key: 'fire_dredge_raft', path: assetUrl(`${F}dredge_raft.webp`) },
  { key: 'fire_worker_pen', path: assetUrl(`${F}worker_pen.webp`) },
  { key: 'fire_worker_freed', path: assetUrl(`${F}worker_freed.webp`) },
  { key: 'fire_plane', path: assetUrl(`${F}plane_smuggler.webp`) },
  { key: 'fire_enemy_escavadeira', path: assetUrl(`${F}enemy_escavadeira_sheet.webp`), frame: 256 },
  { key: 'fire_enemy_seguranca', path: assetUrl(`${F}enemy_seguranca_sheet.webp`), frame: 256 },
  { key: 'fire_water_bolt', path: assetUrl(`${F}proj_water_bolt.webp`) },
  { key: 'fire_plaza', path: assetUrl(`${F}plaza_fire.webp`) },
  { key: 'fire_obstacle', path: assetUrl(`${F}prop_obstacle_fire.webp`) },
  { key: 'fire_water_splash', path: assetUrl(`${F}fx_water_splash.webp`) },
];
const FIRE_DEFERRED_ART: MapArtFile[] = [
  { key: 'fire_enemy_drone', path: assetUrl(`${F}enemy_drone_sheet.webp`), frame: 256 },
  { key: 'fire_enemy_certificador', path: assetUrl(`${F}enemy_certificador_sheet.webp`), frame: 256 },
  { key: 'fire_enemy_blindado', path: assetUrl(`${F}enemy_blindado_sheet.webp`), frame: 256 },
  { key: 'fire_boss_atravessador', path: assetUrl(`${F}boss_atravessador_sheet.webp`), frame: 320 },
  { key: 'fire_boss_patrao', path: assetUrl(`${F}boss_patrao_fogo_sheet.webp`), frame: 320 },
  { key: 'fire_boss_barao', path: assetUrl(`${F}boss_barao_mercurio_sheet.webp`), frame: 320 },
];

const CONGRESS_DISTRICTS = withDistrictNames({
  nw: {
    name: { pt: 'Esplanada dos Ministérios', en: 'Ministries Esplanade' },
    shortName: { pt: 'Esplanada', en: 'Esplanade' },
  },
  ne: { name: { pt: 'Congresso (Plenário)', en: 'Congress (Floor)' }, shortName: { pt: 'Plenário', en: 'Floor' } },
  sw: {
    name: { pt: 'Rodoviária do Povo', en: "People's Bus Station" },
    shortName: { pt: 'Rodoviária', en: 'Bus Station' },
  },
  se: {
    name: { pt: 'Praça dos Três Poderes', en: 'Three Powers Square' },
    shortName: { pt: '3 Poderes', en: '3 Powers' },
  },
});

const CAATINGA_DISTRICTS = withDistrictNames({
  nw: { name: { pt: 'Serra das Turbinas', en: 'Turbine Mesa' }, shortName: { pt: 'Turbinas', en: 'Mesa' } },
  ne: { name: { pt: 'Praça das Cisternas', en: 'Cistern Plaza' }, shortName: { pt: 'Cisternas', en: 'Cisterns' } },
  sw: { name: { pt: 'Vale Agrivoltaico', en: 'Agrivoltaic Valley' }, shortName: { pt: 'Vale', en: 'Valley' } },
  se: { name: { pt: 'Feira do Mandacaru', en: 'Mandacaru Market' }, shortName: { pt: 'Mandacaru', en: 'Market' } },
});

const PANTANAL_DISTRICTS = withDistrictNames({
  nw: { name: { pt: 'Baía das Vitórias-Régias', en: 'Lily-Pad Bay' }, shortName: { pt: 'Vitórias', en: 'Lily Bay' } },
  ne: { name: { pt: 'Porto dos Tuiuiús', en: 'Jabiru Harbor' }, shortName: { pt: 'Tuiuiús', en: 'Harbor' } },
  sw: {
    name: { pt: 'Corredor das Nascentes', en: 'Headwater Corridor' },
    shortName: { pt: 'Nascentes', en: 'Springs' },
  },
  se: { name: { pt: 'Jardins de Aguapé', en: 'Aguapé Gardens' }, shortName: { pt: 'Aguapé', en: 'Gardens' } },
});

const ATLANTICA_DISTRICTS = withDistrictNames({
  nw: { name: { pt: 'Viaduto VLT Solar', en: 'Solar VLT Viaduct' }, shortName: { pt: 'VLT', en: 'VLT' } },
  ne: { name: { pt: 'Cais Eletrificado', en: 'Electrified Docks' }, shortName: { pt: 'Cais', en: 'Docks' } },
  sw: { name: { pt: 'Encosta da Serra', en: 'Atlantic Hillside' }, shortName: { pt: 'Encosta', en: 'Hillside' } },
  se: { name: { pt: 'Orla Tarifa Zero', en: 'Zero-Fare Bayfront' }, shortName: { pt: 'Orla', en: 'Bayfront' } },
});

const ARAUCARIA_DISTRICTS = withDistrictNames({
  nw: { name: { pt: 'Cânion das Araucárias', en: 'Araucária Canyon' }, shortName: { pt: 'Cânion', en: 'Canyon' } },
  ne: { name: { pt: 'Arcos Hidrossolares', en: 'Hydro-Solar Arches' }, shortName: { pt: 'Arcos', en: 'Arches' } },
  sw: { name: { pt: 'Observatório Aberto', en: 'Open Observatory' }, shortName: { pt: 'Observat.', en: 'Observat.' } },
  se: { name: { pt: 'Pavilhão Cúpula 2030', en: 'Summit 2030 Dome' }, shortName: { pt: 'Cúpula', en: 'Summit' } },
});

const C = '/assets/maps/congress/';
/** Map 4 frame-1 art (all converted to WebP). */
const CONGRESS_ART: MapArtFile[] = [
  { key: 'congress_tile_grey', path: assetUrl(`${C}tile_esplanada_grey.webp`) },
  { key: 'congress_tile_solar', path: assetUrl(`${C}tile_esplanada_solar.webp`) },
  { key: 'congress_zone_neutral', path: assetUrl(`${C}zone_bancada_neutral.webp`) },
  { key: 'congress_zone_ours', path: assetUrl(`${C}zone_bancada_ours.webp`) },
  { key: 'congress_zone_lobby', path: assetUrl(`${C}zone_bancada_lobby.webp`) },
  { key: 'congress_ministerio_grey', path: assetUrl(`${C}building_ministerio_grey.webp`) },
  { key: 'congress_ministerio_solar', path: assetUrl(`${C}building_ministerio_solar.webp`) },
  { key: 'congress_congresso_grey', path: assetUrl(`${C}building_congresso_grey.webp`) },
  { key: 'congress_congresso_solar', path: assetUrl(`${C}building_congresso_solar.webp`) },
  { key: 'congress_rodoviaria', path: assetUrl(`${C}building_rodoviaria.webp`) },
  { key: 'congress_jabuti', path: assetUrl(`${C}prop_jabuti.webp`) },
  { key: 'congress_jabuti_broken', path: assetUrl(`${C}prop_jabuti_broken.webp`) },
  { key: 'congress_terminal', path: assetUrl(`${C}prop_budget_terminal.webp`) },
  { key: 'congress_terminal_open', path: assetUrl(`${C}prop_budget_terminal_open.webp`) },
  { key: 'congress_bus', path: assetUrl(`${C}prop_caravan_bus.webp`) },
  { key: 'congress_pool', path: assetUrl(`${C}prop_reflecting_pool.webp`) },
  { key: 'congress_enemy_assessor', path: assetUrl(`${C}enemy_assessor_sheet.webp`), frame: 256 },
  { key: 'congress_enemy_lobista', path: assetUrl(`${C}enemy_lobista_mala_sheet.webp`), frame: 256 },
  { key: 'congress_plaza', path: assetUrl(`${C}plaza_congress.webp`) },
  { key: 'congress_obstacle', path: assetUrl(`${C}prop_obstacle_congress.webp`) },
  // Brasília is also in the Cerrado: bloomed buildings sprout yellow & pink ipês.
  { key: TEXTURE_KEYS.treeIpeYellow, path: assetUrl(`${S}tree_ipe_yellow.webp`) },
  { key: TEXTURE_KEYS.treeIpePink, path: assetUrl(`${S}tree_ipe_pink.webp`) },
];
const CONGRESS_DEFERRED_ART: MapArtFile[] = [
  { key: 'congress_enemy_seguranca', path: assetUrl(`${C}enemy_seguranca_gabinete_sheet.webp`), frame: 256 },
  { key: 'congress_enemy_drone', path: assetUrl(`${C}enemy_drone_fakenews_sheet.webp`), frame: 256 },
  { key: 'congress_enemy_influencer', path: assetUrl(`${C}enemy_influencer_brasilia_sheet.webp`), frame: 256 },
  { key: 'congress_enemy_drone_shooter', path: assetUrl(`${C}enemy_drone_shooter_sheet.webp`), frame: 256 },
  { key: 'congress_boss_relator', path: assetUrl(`${C}boss_relator_fantasma_sheet.webp`), frame: 320 },
  { key: 'congress_boss_centrao', path: assetUrl(`${C}boss_rei_centrao_sheet.webp`), frame: 320 },
  { key: 'congress_boss_lobby', path: assetUrl(`${C}boss_dono_lobby_sheet.webp`), frame: 320 },
];

/** Art any map may use once Map 4 is cleared (the Caneta da Reforma's stamp). */
export const CANETA_ART: MapArtFile[] = [{ key: 'congress_lei_stamp', path: assetUrl(`${C}proj_lei_stamp.webp`) }];

/** Map 4's ending comic (shown on the victory card). */
export const ENDING_PANELS = [1, 2, 3, 4].map((n) => assetUrl(`${C}ending_panel_${n}.webp`));

/** Art any map may use once its reward is unlocked (the Avião-Tanque's water curtain). */
export const SHARED_REWARD_ART: MapArtFile[] = [
  { key: 'fire_water_curtain', path: assetUrl(`${F}proj_water_curtain.webp`) },
  { key: 'fire_water_bomber', path: assetUrl(`${F}weapon_aviao_tanque.webp`) },
  { key: 'fire_water_splash', path: assetUrl(`${F}fx_water_splash.webp`) },
];

const R = '/assets/maps/river/';
/** Map 2 frame-1 art (all converted to WebP). */
const RIVER_ART: MapArtFile[] = [
  { key: 'river_tile_grey', path: assetUrl(`${R}tile_river_grey.webp`) },
  { key: 'river_tile_solar', path: assetUrl(`${R}tile_river_solar.webp`) },
  { key: 'river_flood_water', path: assetUrl(`${R}tile_flood_water.webp`) },
  { key: 'river_walkway', path: assetUrl(`${R}prop_stilt_walkway.webp`) },
  { key: 'river_walkway_v', path: assetUrl(`${R}prop_stilt_walkway_v.webp`) },
  { key: 'river_palafita_grey', path: assetUrl(`${R}building_palafita_grey.webp`) },
  { key: 'river_palafita_solar', path: assetUrl(`${R}building_palafita_solar.webp`) },
  { key: 'river_market_grey', path: assetUrl(`${R}building_market_grey.webp`) },
  { key: 'river_market_solar', path: assetUrl(`${R}building_market_solar.webp`) },
  { key: 'river_waterworks_grey', path: assetUrl(`${R}building_waterworks_grey.webp`) },
  { key: 'river_waterworks_solar', path: assetUrl(`${R}building_waterworks_solar.webp`) },
  { key: 'river_drain_broken', path: assetUrl(`${R}prop_drain_garden_broken.webp`) },
  { key: 'river_drain_fixed', path: assetUrl(`${R}prop_drain_garden.webp`) },
  { key: 'river_acai_palm', path: assetUrl(`${R}prop_acai_palm.webp`) },
  { key: 'river_landfill', path: assetUrl(`${R}prop_landfill_pile.webp`) },
  { key: 'river_enemy_grileiro', path: assetUrl(`${R}enemy_grileiro_sheet.webp`), frame: 256 },
  { key: 'river_plaza', path: assetUrl(`${R}plaza_river.webp`) },
  { key: 'river_obstacle', path: assetUrl(`${R}prop_obstacle_river.webp`) },
];
const RIVER_DEFERRED_ART: MapArtFile[] = [
  { key: 'river_enemy_jaguncao', path: assetUrl(`${R}enemy_jaguncao_sheet.webp`), frame: 256 },
  { key: 'river_enemy_dronefake', path: assetUrl(`${R}enemy_dronefake_sheet.webp`), frame: 256 },
  { key: 'river_enemy_coach', path: assetUrl(`${R}enemy_coach_sheet.webp`), frame: 256 },
  { key: 'river_enemy_barqueiro', path: assetUrl(`${R}enemy_barqueiro_sheet.webp`), frame: 256 },
  { key: 'river_boss_aterro', path: assetUrl(`${R}boss_rei_do_aterro_sheet.webp`), frame: 320 },
  { key: 'river_boss_balsa', path: assetUrl(`${R}boss_coronel_da_balsa_sheet.webp`), frame: 320 },
  { key: 'river_boss_sombra', path: assetUrl(`${R}boss_governador_sombra_sheet.webp`), frame: 320 },
];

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
    art: MAP1_CORE_ART,
    deferredArt: MAP1_DEFERRED_ART,
    hazard: null,
    startPct: 0,
    music: 'baiao',
    card: assetUrl('/assets/maps/goiania/map_card_goiania.webp'),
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
    art: RIVER_ART,
    deferredArt: RIVER_DEFERRED_ART,
    hazard: 'flood',
    startPct: 0,
    music: 'carimbo',
    card: assetUrl('/assets/maps/river/map_card_river.webp'),
    victoryLine: {
      pt: 'Derrubamos o Governador-Sombra e a água voltou a ser do povo de {city} (+3.000 pts)!',
      en: "We toppled the Shadow Governor and {city}'s water belongs to the people again (+3,000 pts)!",
    },
    rewardLine: {
      pt: 'Novos aliados em todos os mapas: Boto Guardião e Rede Comunitária!',
      en: 'New allies on every map: Guardian River Dolphin and Community Net!',
    },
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
    deferredArt: FIRE_DEFERRED_ART,
    hazard: 'fire',
    startPct: 45,
    music: 'boi',
    card: assetUrl('/assets/maps/fire/map_card_fire.webp'),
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
    deferredArt: CONGRESS_DEFERRED_ART,
    hazard: 'vote',
    startPct: 30,
    music: 'marcha',
    card: assetUrl('/assets/maps/congress/map_card_congress.webp'),
    victoryLine: {
      pt: 'A reforma passou! Derrubamos o Dono do Lobby e o plenário votou com o povo (+3.000 pts)!',
      en: 'The reform passed! We took down the Lobby Boss and the floor voted with the people (+3,000 pts)!',
    },
    rewardLine: {
      pt: 'Recompensa em todos os mapas: a arma Caneta da Reforma! E agora: Parte II (Mapas 5–8) + Mandato Livre!',
      en: 'Reward on every map: the Reform Pen weapon! Plus Part II (Maps 5–8) & Free Mandate!',
    },
    nextMap: 'caatinga',
    enemyNames: {
      lobbyist: { pt: 'Assessor', en: 'Staffer' },
      mercenary: { pt: 'Drone atirador', en: 'Shooter Drone' },
      disinfo_bot: { pt: 'Drone de fake news', en: 'Fake-News Drone' },
      influencer: { pt: 'Influenciador de Brasília', en: 'Capital Influencer' },
      enforcer: { pt: 'Segurança de gabinete', en: 'Office Guard' },
    },
  },
  // ── Campaign Part II: "Construindo o Brasil 2030 no Território" (Maps 5–8) ──
  caatinga: {
    id: 'caatinga',
    order: 5,
    mandate: { pt: 'Consórcio do Semiárido', en: 'Semi-Arid Consortium' },
    cityName: 'Chapada do Sol',
    progressLabel: { pt: 'Energia & Água', en: 'Solar & Water' },
    districts: CAATINGA_DISTRICTS,
    districtsById: byId(CAATINGA_DISTRICTS),
    civicProblems: CAATINGA_CIVIC_PROBLEMS,
    bosses: CAATINGA_BOSS_ROSTER,
    threatMult: 1.34,
    fallbackTint: 0xfde68a,
    skins: {},
    art: MAP1_CORE_ART,
    deferredArt: MAP1_DEFERRED_ART,
    hazard: null,
    startPct: 0,
    music: 'xote',
    card: assetUrl('/assets/maps/caatinga/map_card_caatinga.webp'),
    victoryScoreBonus: 3500,
    victoryLine: {
      pt: 'Fim da indústria da seca! Cisternas cheias e turbinas comunitárias iluminam {city} (+3.500 pts)!',
      en: 'Drought racket ended! Full cisterns and community wind turbines illuminate {city} (+3,500 pts)!',
    },
    rewardLine: {
      pt: 'Recompensa: arma Turbina Sertaneja, aliada Eng. de Cisternas e +2 vagas de aliados (até 10)!',
      en: 'Reward: Sertão Wind Turbine weapon, Cistern Engineer ally & +2 ally slots (up to 10)!',
    },
    nextMap: 'pantanal',
    enemyNames: {
      lobbyist: { pt: 'Atravessador de Pipa', en: 'Water Speculator' },
      mercenary: { pt: 'Jagunço da Cerca', en: 'Fence Enforcer' },
      disinfo_bot: { pt: 'Drone da Seca', en: 'Drought-Spin Drone' },
      influencer: { pt: 'Coronel de Microfone', en: 'Spin Broadcaster' },
      enforcer: { pt: 'Blindado do Pipa', en: 'Tanker Bruiser' },
    },
  },
  pantanal: {
    id: 'pantanal',
    order: 6,
    mandate: { pt: 'Pacto das Águas', en: 'Waters Pact' },
    cityName: 'Corumbá das Águas',
    progressLabel: { pt: 'Águas Limpas', en: 'Clean Waters' },
    districts: PANTANAL_DISTRICTS,
    districtsById: byId(PANTANAL_DISTRICTS),
    civicProblems: PANTANAL_CIVIC_PROBLEMS,
    bosses: PANTANAL_BOSS_ROSTER,
    threatMult: 1.4,
    fallbackTint: 0x99f6e4,
    skins: {},
    art: [
      ...MAP1_CORE_ART,
      { key: 'river_flood_water', path: assetUrl(`${R}tile_flood_water.webp`) },
      { key: 'river_walkway', path: assetUrl(`${R}prop_stilt_walkway.webp`) },
      { key: 'river_walkway_v', path: assetUrl(`${R}prop_stilt_walkway_v.webp`) },
    ],
    deferredArt: MAP1_DEFERRED_ART,
    hazard: 'flood',
    startPct: 0,
    music: 'guarania',
    card: assetUrl('/assets/maps/pantanal/map_card_pantanal.webp'),
    victoryScoreBonus: 4000,
    victoryLine: {
      pt: 'Pacto das Águas selado! Os tuiuiús sobrevoam {city} com rios cristalinos (+4.000 pts)!',
      en: "Waters Pact sealed! Jabiru storks soar above {city}'s crystal rivers (+4,000 pts)!",
    },
    rewardLine: {
      pt: 'Recompensa: arma Esquadrão Tuiuiú, aliada Bióloga do Pantanal e 6º espaço de item!',
      en: 'Reward: Tuiuiú Wing Swarm weapon, Pantanal Biologist ally & 6th item slot!',
    },
    nextMap: 'atlantica',
    enemyNames: {
      lobbyist: { pt: 'Operador de Veneno', en: 'Toxin Handler' },
      mercenary: { pt: 'Pulverizador Ilegal', en: 'Illegal Sprayer' },
      disinfo_bot: { pt: 'Drone de Represa', en: 'Dam-Lock Drone' },
      influencer: { pt: 'Lobista da Bacia', en: 'Basin Lobbyist' },
      enforcer: { pt: 'Guarda da Comporta', en: 'Sluice Enforcer' },
    },
  },
  atlantica: {
    id: 'atlantica',
    order: 7,
    mandate: { pt: 'Porto Verde', en: 'Green Harbor' },
    cityName: 'Porto Verde',
    progressLabel: { pt: 'Mobilidade Limpa', en: 'Clean Transit' },
    districts: ATLANTICA_DISTRICTS,
    districtsById: byId(ATLANTICA_DISTRICTS),
    civicProblems: ATLANTICA_CIVIC_PROBLEMS,
    bosses: ATLANTICA_BOSS_ROSTER,
    threatMult: 1.46,
    fallbackTint: 0xa7f3d0,
    skins: {},
    art: MAP1_CORE_ART,
    deferredArt: MAP1_DEFERRED_ART,
    hazard: null,
    startPct: 0,
    music: 'samba_funk',
    card: assetUrl('/assets/maps/atlantica/map_card_atlantica.webp'),
    victoryScoreBonus: 4500,
    victoryLine: {
      pt: 'Porto Verde eletrificado! Bondes VLT Tarifa Zero cruzam a baía sob a Mata Atlântica (+4.500 pts)!',
      en: 'Green Harbor electrified! Zero-Fare solar trams glide across the bay beneath Atlantic rainforest (+4,500 pts)!',
    },
    rewardLine: {
      pt: 'Recompensa: arma Bonde VLT Solar, aliado Operador Cooperado e +10% de dano global!',
      en: 'Reward: Solar VLT Tram weapon, Co-op VLT Engineer ally & +10% global damage!',
    },
    nextMap: 'araucaria',
    enemyNames: {
      lobbyist: { pt: 'Cobrador de Pedágio', en: 'Toll Collector' },
      mercenary: { pt: 'Capanga do Cais', en: 'Dock Bruiser' },
      disinfo_bot: { pt: 'Drone de Fumaça', en: 'Smog Drone' },
      influencer: { pt: 'Corretor de Concreto', en: 'Sprawl Broker' },
      enforcer: { pt: 'Blindado do Diesel', en: 'Diesel Tank' },
    },
  },
  araucaria: {
    id: 'araucaria',
    order: 8,
    mandate: { pt: 'Cúpula 2030', en: 'Summit 2030' },
    cityName: 'Serra Geral',
    progressLabel: { pt: 'Rede 2030', en: '2030 Grid' },
    districts: ARAUCARIA_DISTRICTS,
    districtsById: byId(ARAUCARIA_DISTRICTS),
    civicProblems: ARAUCARIA_CIVIC_PROBLEMS,
    bosses: ARAUCARIA_BOSS_ROSTER,
    threatMult: 1.54,
    fallbackTint: 0xbae6fd,
    skins: {},
    art: [
      ...MAP1_CORE_ART,
      { key: 'congress_zone_neutral', path: assetUrl(`${C}zone_bancada_neutral.webp`) },
      { key: 'congress_zone_ours', path: assetUrl(`${C}zone_bancada_ours.webp`) },
      { key: 'congress_zone_lobby', path: assetUrl(`${C}zone_bancada_lobby.webp`) },
    ],
    deferredArt: MAP1_DEFERRED_ART,
    hazard: 'vote',
    startPct: 25,
    music: 'milonga_epica',
    card: assetUrl('/assets/maps/araucaria/map_card_araucaria.webp'),
    victoryScoreBonus: 6000,
    victoryLine: {
      pt: 'BRASIL SOLARPUNK 2030 CONQUISTADO! Os 8 biomas brilham integrados na Rede Limpa Continental (+6.000 pts)!',
      en: 'BRASIL SOLARPUNK 2030 ACHIEVED! All 8 biomes shine united on the Continental Clean Grid (+6,000 pts)!',
    },
    rewardLine: {
      pt: 'Recompensa Final: arma Arco Hidrossolar, aliada Cientista 2030 e +10% de dano supremo!',
      en: 'Final Reward: Hydro-Solar Arc weapon, Summit 2030 Scientist ally & +10% supreme damage!',
    },
    nextMap: null,
    enemyNames: {
      lobbyist: { pt: 'Lobista Fóssil', en: 'Fossil Lobbyist' },
      mercenary: { pt: 'Mercenário do Carvão', en: 'Coal Mercenary' },
      disinfo_bot: { pt: 'Drone de Apagão', en: 'Blackout Drone' },
      influencer: { pt: 'Negacionista Pago', en: 'Paid Denier' },
      enforcer: { pt: 'Executor do Cartel', en: 'Cartel Enforcer' },
    },
  },
};

export const MAP_LADDER: MapId[] = [
  'goiania',
  'river',
  'fire',
  'congress',
  'caatinga',
  'pantanal',
  'atlantica',
  'araucaria',
];

/** Ladder entries that aren't playable yet, shown on the map select. */
export const MAP_TEASERS: {
  order: number;
  mandate: LocalizedText;
  name: LocalizedText;
  style: 'silhouette' | 'locked';
  card?: string;
}[] = [];

/** Map 1 is always open; every other map opens when the previous map's Act I (ARPG) OR Act II (Mandate) is cleared. */
export function isMapUnlocked(
  id: MapId,
  cleared: readonly string[],
  clearedExpeditions: readonly string[] = [],
): boolean {
  const idx = MAP_LADDER.indexOf(id);
  if (idx <= 0) return true;
  const prev = MAP_LADDER[idx - 1];
  return cleared.includes(prev) || clearedExpeditions.includes(prev);
}

export const getMap = (id: string | null | undefined): MapDef => MAPS[isValidMapId(id) ? id : 'goiania'];
