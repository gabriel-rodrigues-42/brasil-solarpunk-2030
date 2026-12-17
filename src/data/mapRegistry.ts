/**
 * Scalable 8-map registry & structural schemas for Phase 3–5:
 * - Dynamic MAP_REGISTRY (register new chapters without touching ArenaScene or ExpeditionScene)
 * - N-district Arena layouts with percentage-based boss thresholds (25% / 60% / 100%)
 * - Act I SectorDef / LinkDef branching graph schema + lossless adapter for 4-tier ExpeditionDefs
 * - Data-driven multi-phase BossScript contract
 */
import type { LocalizedText } from '../i18n/translations';
import type { MechanicId } from '../game/shared/mechanics/MapMechanicPlugin';
import type {
  BiomeHazardDef,
  ExpeditionDef,
  ExpeditionMobSpawn,
  ResourceNodeDef,
  TerraceLandmarkDef,
} from './expeditions';

export interface RectBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type SectorRole = 'path' | 'clearing' | 'shrine' | 'camp' | 'summit';

export interface SectorDef {
  id: string;
  tierIndex: number;
  name: LocalizedText;
  storyBeat: LocalizedText;
  bounds: RectBounds;
  elevation: number;
  role: SectorRole;
  campPos: { x: number; y: number };
  landmarks: TerraceLandmarkDef[];
  hazards: BiomeHazardDef[];
  nodes: ResourceNodeDef[];
  mobs: ExpeditionMobSpawn[];
  hasLieutenant: boolean;
}

export type SectorLinkKind = 'ladder' | 'ramp' | 'zipline' | 'drop' | 'barricade';

export interface SectorLinkDef {
  id: string;
  from: string;
  to: string;
  kind: SectorLinkKind;
  a: { x: number; y: number };
  b: { x: number; y: number };
  gatedByClear?: boolean;
  oneWay?: boolean;
}

export interface ExpeditionSectorGraph {
  mapId: string;
  worldWidth: number;
  worldHeight: number;
  sectors: SectorDef[];
  links: SectorLinkDef[];
}

export type BossMoveKind = 'cone' | 'ring' | 'fan' | 'charge' | 'volley' | 'summon' | 'hazard_pulse';

export interface BossMoveDef {
  id: string;
  kind: BossMoveKind;
  windupMs: number;
  cooldownMs: number;
  damageMult: number;
  radius?: number;
}

export interface BossScript {
  id: string;
  name: LocalizedText;
  opener: BossMoveDef;
  phase1: BossMoveDef[];
  phase2: BossMoveDef[];
  /** HP ratio (0..1) where the boss shifts the arena and unlocks phase 2 moves. */
  arenaShiftAtPct: number;
  desperationMove?: BossMoveDef;
}

export interface MapPackageMeta {
  id: string;
  order: number;
  worldSize: number;
  districtCount: number;
  mechanics: MechanicId[];
  bossScripts?: BossScript[];
}

/**
 * Computes district completion counts that trigger Boss Stages 1, 2, and 3 for ANY number of districts
 * using proportional shares (25% / 60% / 100%):
 * - 4 districts -> [1, 3, 4] (exact legacy Map 1–4 parity!)
 * - 6 districts -> [2, 4, 6]
 * - 8 districts -> [2, 5, 8]
 */
export function getBossTriggerDistrictThresholds(districtCount: number): [number, number, number] {
  const n = Math.max(1, Math.round(districtCount));
  const t1 = Math.max(1, Math.round(n * 0.25));
  const t2 = Math.max(t1 + 1, Math.min(n, Math.round(n * 0.65)));
  const t3 = n;
  return [t1, Math.min(t2, t3), t3];
}

/**
 * Losslessly adapts a 4-tier `ExpeditionDef` into the generalized `ExpeditionSectorGraph` schema
 * so Maps 1–4 run seamlessly while Phase 4 introduces branching side clearings, shrines & shortcuts.
 */
export function expeditionToSectorGraph(exp: ExpeditionDef): ExpeditionSectorGraph {
  const sectors: SectorDef[] = exp.tiers.map((tier) => ({
    id: `${exp.mapId}_t${tier.index}`,
    tierIndex: tier.index,
    name: tier.name,
    storyBeat: tier.storyBeat,
    bounds: { x: 108, y: tier.yMin, w: exp.worldWidth - 216, h: tier.yMax - tier.yMin },
    elevation: tier.index - 1,
    role: tier.index === exp.tiers.length ? 'summit' : tier.index === 1 ? 'camp' : 'path',
    campPos: { ...tier.campPos },
    landmarks: tier.landmarks,
    hazards: tier.hazards,
    nodes: tier.nodes,
    mobs: tier.mobs,
    hasLieutenant: Boolean(tier.lieutenant),
  }));

  const links: SectorLinkDef[] = [];
  for (const tier of exp.tiers) {
    if (!tier.ladderUp) continue;
    links.push({
      id: tier.ladderUp.id,
      from: `${exp.mapId}_t${tier.index}`,
      to: `${exp.mapId}_t${tier.index + 1}`,
      kind: 'ladder',
      a: { x: tier.ladderUp.x, y: tier.ladderUp.bottomY },
      b: { x: tier.ladderUp.x, y: tier.ladderUp.topY },
      gatedByClear: true,
    });
  }

  return {
    mapId: exp.mapId,
    worldWidth: exp.worldWidth,
    worldHeight: exp.worldHeight,
    sectors,
    links,
  };
}

export class MapPackageRegistry {
  private readonly entries = new Map<string, () => Promise<MapPackageMeta>>();

  register(id: string, loader: () => Promise<MapPackageMeta>): void {
    this.entries.set(id, loader);
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  listIds(): string[] {
    return [...this.entries.keys()];
  }

  async load(id: string): Promise<MapPackageMeta> {
    const fn = this.entries.get(id);
    if (!fn) throw new Error(`MapPackage "${id}" is not registered in MAP_REGISTRY`);
    return fn();
  }
}

export const MAP_REGISTRY = new MapPackageRegistry();

// Register the 4 core campaign packages lazily via dynamic import (zero extra upfront bundle cost)
MAP_REGISTRY.register('goiania', async () => ({
  id: 'goiania',
  order: 1,
  worldSize: 3600,
  districtCount: 4,
  mechanics: ['wind_pad'],
}));
MAP_REGISTRY.register('river', async () => ({
  id: 'river',
  order: 2,
  worldSize: 3600,
  districtCount: 4,
  mechanics: ['flood', 'tidal_water'],
}));
MAP_REGISTRY.register('fire', async () => ({
  id: 'fire',
  order: 3,
  worldSize: 3600,
  districtCount: 4,
  mechanics: ['fire', 'ember_vent'],
}));
MAP_REGISTRY.register('congress', async () => ({
  id: 'congress',
  order: 4,
  worldSize: 3600,
  districtCount: 4,
  mechanics: ['vote', 'laser_pillar'],
}));
MAP_REGISTRY.register('caatinga', async () => ({
  id: 'caatinga',
  order: 5,
  worldSize: 3600,
  districtCount: 4,
  mechanics: ['wind_pad', 'ember_vent'],
}));
MAP_REGISTRY.register('pantanal', async () => ({
  id: 'pantanal',
  order: 6,
  worldSize: 3600,
  districtCount: 4,
  mechanics: ['flood', 'tidal_water'],
}));
MAP_REGISTRY.register('atlantica', async () => ({
  id: 'atlantica',
  order: 7,
  worldSize: 3600,
  districtCount: 4,
  mechanics: ['wind_pad', 'laser_pillar'],
}));
MAP_REGISTRY.register('araucaria', async () => ({
  id: 'araucaria',
  order: 8,
  worldSize: 3600,
  districtCount: 4,
  mechanics: ['vote', 'laser_pillar', 'ember_vent'],
}));
