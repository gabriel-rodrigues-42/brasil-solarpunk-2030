import type { LocalizedText } from '../i18n/translations';
import type { DistrictId } from '../game/types';
import { DISTRICTS, type DistrictDef } from './districts';
import { CIVIC_PROBLEMS, RIVER_CIVIC_PROBLEMS, type CivicProblemDef } from './civicProblems';
import { BOSS_ROSTER, RIVER_BOSS_ROSTER, type BossStageDef } from './barks';
import { TEXTURE_KEYS } from '../game/assetManifest';
import type { MusicStyle } from '../services/audio';

/**
 * The mandate ladder. A MapDef is everything that makes a map different; the scene and its systems
 * read it instead of hard-coding Map 1. Adding a map = a MapDef (+ art files listed in `art`).
 */
export type MapId = 'goiania' | 'river';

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
  hazard: 'flood' | null;
  music: MusicStyle;
  /** Map-select card art (16:9). */
  card: string;
  victoryLine: LocalizedText;
  nextMap: MapId | null;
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
    music: 'baiao',
    card: '/assets/og-card.jpg',
    victoryLine: {
      pt: 'Derrotamos o Cartel da Burocracia e iluminamos {city} inteira (+3.000 pts)!',
      en: 'We defeated the Bureaucracy Cartel and transformed all of {city} (+3,000 pts)!',
    },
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
      [TEXTURE_KEYS.propBarricade]: 'river_landfill',
      [TEXTURE_KEYS.enemyLobbyist]: 'river_enemy_grileiro',
      [TEXTURE_KEYS.enemyMercenary]: 'river_enemy_jaguncao',
      [TEXTURE_KEYS.enemyBot]: 'river_enemy_dronefake',
      [TEXTURE_KEYS.enemyInfluencer]: 'river_enemy_coach',
      [TEXTURE_KEYS.enemyEnforcer]: 'river_enemy_barqueiro',
    },
    art: RIVER_ART_ALL.filter((f) => RIVER_ART_READY.includes(f.path.slice(R.length))),
    hazard: 'flood',
    music: 'carimbo',
    card: '/assets/maps/river/map_card_river.jpg',
    victoryLine: {
      pt: 'Derrubamos o Governador-Sombra e a água voltou a ser do povo de {city} (+3.000 pts)!',
      en: "We toppled the Shadow Governor and {city}'s water belongs to the people again (+3,000 pts)!",
    },
    nextMap: null,
  },
};

export const MAP_LADDER: MapId[] = ['goiania', 'river'];

/** Ladder entries that aren't playable yet, shown on the map select. */
export const MAP_TEASERS: { order: number; mandate: LocalizedText; name: LocalizedText; style: 'silhouette' | 'locked'; card?: string }[] = [
  { order: 3, mandate: { pt: 'Força-Tarefa Federal', en: 'Federal Task Force' }, name: { pt: 'Amazônia em Chamas', en: 'Amazon on Fire' }, style: 'silhouette', card: '/assets/maps/river/map_card_locked.jpg' },
  { order: 4, mandate: { pt: 'Presidência', en: 'Presidency' }, name: { pt: 'Brasília', en: 'Brasília' }, style: 'locked' },
];

/** Map 1 is always open; every other map opens when the previous one on the ladder is cleared. */
export function isMapUnlocked(id: MapId, cleared: readonly string[]): boolean {
  const idx = MAP_LADDER.indexOf(id);
  return idx <= 0 || cleared.includes(MAP_LADDER[idx - 1]);
}

export const getMap = (id: string | null | undefined): MapDef => MAPS[(id as MapId) in MAPS ? (id as MapId) : 'goiania'];
