/** Constants, entity types and helpers shared by ArenaScene and its systems. */
import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../assetManifest';
import type { DistrictId } from '../types';
import { type DistrictDef } from '../../data/districts';
import { type EnemyKind } from '../../data/enemies';
import { type WeaponId } from '../../data/weapons';
import { type AllyDef } from '../../data/allies';
import { type CivicProblemDef } from '../../data/civicProblems';
import { type BossStageDef } from '../../data/barks';
import type { Lang } from '../../i18n/translations';

export const WORLD_SIZE = 3600;
export const BLOCK_SIZE = 360;
export const HALF_WORLD = WORLD_SIZE / 2;
/** Northern Solar Exit Sanctuary opened after defeating the final boss in Campaign Arena. */
export const EXIT_GATE_X = HALF_WORLD;
export const EXIT_GATE_HALF_W = 190;
export const EXIT_SANCTUARY_TOP_Y = -300;
export const EXIT_PORTAL_Y = -210;
export const MAX_ALLIES = 6;
export const BASE_DASH_COOLDOWN_MS = 2600;
export const DASH_DURATION_MS = 240;
/** OLÉ! perfect dodge (v6.2): melee avoid window, cooldown refund, gratitude, fire-rate burst & slow-mo flash. */
export const OLE_MELEE_WINDOW_MS = 200;
export const OLE_DASH_REFUND = 0.4;
export const OLE_GRATITUDE = 2;
export const OLE_BURST_MS = 1500;
export const OLE_BURST_MULT = 1.3;
export const OLE_SLOWMO_MS = 120;
export const OLE_SLOWMO_SCALE = 0.4;
/** Civic & OLÉ! combo multiplier steps (capped at ×2.0); multiplies gratitude and score gains. */
export const COMBO_STEPS = [1, 1.25, 1.5, 1.75, 2] as const;
export const MUTIRAO_COST = 100;
export const MUTIRAO_COOLDOWN_MS = 35000;
/** Boss chest ("Baú do Mandato"): level-ups granted per chest. */
export const CHEST_LEVELS = 2;
export const CHEST_TEXTURE_KEY = TEXTURE_KEYS.chestMandato;
export const AIM_TELEGRAPH_MS = 400;
/** One-time contextual hints, remembered per device. */
export const HINTS_STORAGE_KEY = 'brasil_solarpunk_hints_v1';
export const HINT_MS = 6500;
export type HintId = 'hotspot' | 'chest' | 'law' | 'aim' | 'revive' | 'caucus';
export const HINTS: Record<HintId, { pt: string; en: string }> = {
  caucus: {
    pt: '💡 Fique 3 s num anel de bancada para conquistá-lo: bancadas suas somam votos. Lobistas de mala (roxo) tentam comprá-las de volta!',
    en: '💡 Stand in a caucus ring for 3 s to win it: your caucuses add votes. Briefcase lobbyists (purple) try to buy them back!',
  },
  hotspot: {
    pt: '💡 Fique dentro do círculo brilhante para consertar o problema. Boas ações valem mais que abates!',
    en: '💡 Stand inside the glowing circle to fix the problem. Good deeds score more than kills!',
  },
  chest: {
    pt: '💡 Baú do Mandato! Encoste nele para subir o nível das suas melhores armas.',
    en: '💡 Mandate Chest! Touch it to level up your best weapons.',
  },
  law: {
    pt: '💡 Você tem ✦ para aprovar uma LEI. Toque em "Lei" lá embaixo.',
    en: '💡 You have enough ✦ to pass a LAW. Tap "Lei" below.',
  },
  aim: {
    pt: '💡 Linha vermelha = tiro chegando. Use o DASH para atravessar a bala!',
    en: '💡 Red line = incoming shot. DASH through the bullet!',
  },
  revive: {
    pt: '💡 O povo está com você: se cair, você levanta uma vez com 75% de vida.',
    en: '💡 The people have your back: if you fall, you get back up once with 75% HP.',
  },
};
/** Prorrogação (post-victory overtime): fixed length, a growing bonus banked every step. */
export const OVERTIME_SEC = 180;
export const OVERTIME_STEP_SEC = 30;
export const OVERTIME_BANK_PER_STEP = 1000;
export const OVERTIME_THREAT_RATE = 1.6;
/** At most this many mercenaries (the nearest on-screen ones) may shoot; the rest just advance. */
export const MAX_ACTIVE_SHOOTERS = 6;
export const LUNGE_WINDUP_MS = 380;
/** Boss pacing: district triggers only fire after these run times (s), and bosses never chain. */
export const BOSS_MIN_AT_SEC = [60, 150, 270];
export const BOSS_MIN_GAP_SEC = 45;
/** Score rewards deeds over kills: the leaderboard should say "who changed the city", not "who farmed mobs". */
export const SCORE_KILL_MULT = 0.4;
export const SCORE_BOSS = 1500;
export const SCORE_FIX = 600;
export const SCORE_DISTRICT = 1500;
export const SCORE_LAW = 800;
/**
 * Difficulty runs on a "threat clock" instead of wall time, so slow-but-steady mandates aren't punished.
 * It ticks at THREAT_BASE_RATE + THREAT_RATE_PER_STEP per mandate step (district done or boss down),
 * capped at THREAT_MAX_RATE, and never sits below THREAT_FLOOR_PER_STEP_SEC × steps.
 */
export const THREAT_BASE_RATE = 0.45;
export const THREAT_RATE_PER_STEP = 0.1;
export const THREAT_MAX_RATE = 1;
export const THREAT_FLOOR_PER_STEP_SEC = 20;
/** Stall pressure: no civic fix for this long adds THREAT_STALL_BONUS to the rate (lobbies grow when the mandate stalls). */
export const THREAT_STALL_AFTER_SEC = 30;
export const THREAT_STALL_BONUS = 0.5;
export const HORDE_INTERVAL_SEC = 55;
/** Civic pacing: at most 2 open hotspots while districts remain; refills wait 10 s + 4 s per completed district. */
export const MAX_OPEN_HOTSPOTS = 2;
export const HOTSPOT_GAP_BASE_SEC = 10;
export const HOTSPOT_GAP_PER_DISTRICT_SEC = 4;
/** When no hotspot is open, the next one arrives after this short beat (not instantly). */
export const HOTSPOT_EMPTY_GAP_SEC = 4;
/** Repairs are a held channel: base durations in civicProblems.ts are scaled by this. */
export const FIX_TIME_MULT = 1.8;
/** Late-game fixes stay doable: never longer than this (base × escalation was reaching ~9 s). */
export const FIX_MAX_SEC = 6;
export const HOTSPOT_HIT_PAUSE_MS = 400;
export const BOSS_TELEGRAPH_MS = 4000;
export const ARENA_LOCK_MS = 15000;
export const ARENA_LOCK_COOLDOWN_SEC = 45;
export const TARGET_WORLD_HEIGHT = 840;
export const MIN_WORLD_WIDTH = 480;

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  baseScale: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  radius: number;
  shootTimer: number;
  shootAnimTimerMs: number;
  flashTimer: number;
  vxKnock: number;
  vyKnock: number;
  wobbleSeed: number;
  isBoss: boolean;
  isElite: boolean;
  bossDef?: BossStageDef;
  bossPatternIdx: number;
  bossChargeTimer: number;
  bossChargeVx: number;
  bossChargeVy: number;
  exposedSec: number;
  /** Seed Bomb roots: >0 holds the enemy in place (bosses are only slowed). */
  rootedMs: number;
  /** Melee lunge (lobbyist) / burst (bot): telegraph wind-up, then a short charge. */
  windupMs: number;
  lungeCdMs: number;
  /** Influencer shield: >0 cuts incoming damage by 40%. */
  shieldedMs: number;
  /** Influencer pulse cadence. */
  pulseTimerMs: number;
  /** Placeholder tint when the kind's own sprite sheet isn't loaded. */
  baseTint: number | null;
  // Merged damage popup accumulator
  pendingDmg: number;
  dmgPopTimerMs: number;
  /** Map 4: a Lobista de mala walks to this caucus zone instead of chasing the player. */
  zoneTarget?: { x: number; y: number } | null;
  /** Onda de Fake News surge enemy: fast, weak, pink-tinted. */
  isFakeNews?: boolean;
}

export interface PendingBossSpawn {
  def: BossStageDef;
  x: number;
  y: number;
  timerMs: number;
  gfx: Phaser.GameObjects.Graphics;
}

export interface BossArenaLock {
  cx: number;
  cy: number;
  radius: number;
  timerMs: number;
  gfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

/** Damage attribution bucket: a weapon, the allies, or everything else (dash, Mutirão, revive...). */
export type DamageSource = WeaponId | 'ally' | 'other';

export interface ProjectileEntity {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  lifeMs: number;
  pierceLeft: number;
  explosiveRadius: number;
  fromEnemy: boolean;
  hitIds: Set<number>;
  trailTimer: number;
  chainLightning?: boolean;
  /** Map 3: the Solar Pulse shoots water — it puts out the fire it crosses. */
  water?: boolean;
  exposesEnemies?: boolean;
  /** Boomerang projectile (Turbina Sertaneja): decelerates and curves back to Gabriel mid-flight. */
  boomerang?: boolean;
  maxLifeMs?: number;
  boomerangReversed?: boolean;
  /** Who gets credit for this projectile's damage ("Seu arsenal" panel). */
  source: DamageSource;
}

export interface PickupEntity {
  sprite: Phaser.GameObjects.Image;
  kind: 'xp' | 'gratitude' | 'chest';
  value: number;
  lifeMs: number;
  bobPhase: number;
}

export interface HotspotEntity {
  id: number;
  districtId: DistrictId;
  def: CivicProblemDef;
  x: number;
  y: number;
  radius: number;
  progress: number;
  contestedSpawned: boolean;
  /** Hit while fixing: filling freezes (never rewinds) for this long. */
  stunMs: number;
  beacon: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  pulsePhase: number;
  /** Map art under the beacon (Map 2: a clogged drain), removed when fixed. */
  prop?: Phaser.GameObjects.Image;
}

export interface AllyEntity {
  def: AllyDef;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  baseScale: number;
  angle: number;
  fireTimer: number;
}

export interface CityBuilding {
  x: number;
  y: number;
  variant: 0 | 1 | 2;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  transformed: boolean;
  thresholdPct: number;
}

export interface DestructibleProp {
  id: number;
  x: number;
  y: number;
  hp: number;
  radius: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  flashTimer: number;
}

export interface DebrisChunk {
  obj: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Arc;
  isRect: boolean;
  vx: number;
  vy: number;
  vz: number;
  z: number;
  rotSpeed: number;
  lifeMs: number;
  maxLifeMs: number;
}

export interface AfterimageGhost {
  sprite: Phaser.GameObjects.Image;
  lifeMs: number;
  maxLifeMs: number;
}

export interface FloatingText {
  text: Phaser.GameObjects.Text;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
}

export interface ExpandingRing {
  x: number;
  y: number;
  maxRadius: number;
  color: number;
  lifeMs: number;
  maxLifeMs: number;
}

export interface LightningLine {
  x1: number;
  y1: number;
  midX: number;
  midY: number;
  x2: number;
  y2: number;
  color: number;
  lifeMs: number;
  maxLifeMs: number;
}

export interface AmbientPetal {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  swayPhase: number;
  rotSpeed: number;
}

export const GREY_BUILDING_KEYS = [
  TEXTURE_KEYS.buildingGreyA,
  TEXTURE_KEYS.buildingGreyB,
  TEXTURE_KEYS.buildingGreyC,
] as const;

export const SOLAR_BUILDING_KEYS = [
  TEXTURE_KEYS.buildingSolarA,
  TEXTURE_KEYS.buildingSolarB,
  TEXTURE_KEYS.buildingSolarC,
] as const;

/**
 * Held poses yield to the run cycle above these speeds, so Gabriel never glides
 * across the ground frozen in a fist-pump or cast frame. Dash always wins.
 */
export const POSE_RUN_OVERRIDE_SPEED = { victory: 24, majorCast: 60 } as const;
export type HeldPose = keyof typeof POSE_RUN_OVERRIDE_SPEED;

export function hotspotLabelText(district: DistrictDef, def: CivicProblemDef, lang: Lang): string {
  return `${district.shortName[lang]} • ${def.title[lang]}`;
}
