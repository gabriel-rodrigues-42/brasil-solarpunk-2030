import type { MusicMood } from '../audio';

export type SurfersMapId = 0 | 1 | 2;
export type Lane = -1 | 0 | 1;

export type ObstacleKind = 'train' | 'low' | 'overhead' | 'barricade';
export type ItemKind = 'yarn' | 'ammo' | 'magnet' | 'board' | 'spring';

export interface SurfersMapConfig {
  id: SurfersMapId;
  name: string;
  subtitle: string;
  tagline: string;
  goalDist: number;
  baseSpeed: number;
  maxSpeed: number;
  lightChapter: number;
  bossName: string;
  musicMood: MusicMood;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  trackTex: 'dirtConcrete' | 'wetCobble' | 'brasiliaTravertine';
  trackColor: string;
  railColor: string;
  hasRails: boolean;
  sidewalkColor: string;
  vehicleColor: string;
  vehicleTrim: string;
  vehicleWindow: string;
  barricadeName: string;
  barricadeColor: string;
  barricadeAccent: string;
  overheadColor: string;
  overheadAccent: string;
  buildingPalette: readonly string[];
  accentBadge: string;
  hasRain: boolean;
  hasPetals: boolean;
  throwableName: string;
}

export interface SurfersObstacle {
  id: number;
  kind: ObstacleKind;
  lane: Lane;
  z: number; // Center Z; moves from -120 toward +14 (Alex is at z=0)
  length: number;
  height: number; // Top Y (for train/low/barricade) or top of overhead beam
  bottomY: number; // Bottom clearance (0 for ground obstacles, >1.15 for overhead)
  hasRamp?: boolean; // Front boarding ramp on trains/buses
  rampLength?: number;
  movingSpeed?: number; // Extra oncoming speed (>0 for moving trains/buses!)
  smashed?: boolean;
  colorVariant?: number;
}

export interface SurfersItem {
  id: number;
  kind: ItemKind;
  lane: Lane;
  x: number;
  y: number;
  z: number;
  collected?: boolean;
  magnetized?: boolean;
}

export interface SurfersProjectile {
  id: number;
  lane: Lane;
  x: number;
  y: number;
  z: number;
  spin: number;
  life: number;
}

export interface SurfersParticle {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface SurfersCallout {
  id: number;
  text: string;
  color: string;
  ttl: number;
}

export interface SurfersSummary {
  mapId: SurfersMapId;
  score: number;
  distance: number;
  yarn: number;
  smashed: number;
  maxCombo: number;
  newRecord: boolean;
  goalReached: boolean;
}
