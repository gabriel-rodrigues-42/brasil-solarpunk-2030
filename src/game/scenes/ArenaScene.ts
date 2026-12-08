import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../assetManifest';
import { gameBus } from '../eventBus';
import type {
  ArsenalEntry,
  AutoUpgradeToast,
  ChoiceModalPayload,
  DistrictId,
  HudSnapshot,
  RadarPoint,
  RunSummary,
  StartRunConfig,
  WeaponChoiceOption,
  PassiveChoiceOption,
} from '../types';
import { DISTRICTS, DISTRICTS_BY_ID, getDistrictIdForPos, type DistrictDef } from '../../data/districts';
import { ENEMIES, type EnemyKind } from '../../data/enemies';
import { WEAPONS, WEAPONS_BY_ID, type WeaponId } from '../../data/weapons';
import { MAX_PASSIVE_SLOTS, MAX_WEAPON_SLOTS, PASSIVES, PASSIVES_BY_ID, PASSIVE_PER_LEVEL, type PassiveId } from '../../data/passives';
import { LAWS, LAWS_BY_ID, type LawId } from '../../data/laws';
import { ALLIES, type AllyDef } from '../../data/allies';
import { CIVIC_PROBLEMS, type CivicProblemDef } from '../../data/civicProblems';
import { COSMETICS, COSMETICS_BY_ID, type CosmeticId } from '../../data/cosmetics';
import { createSeededRng } from '../../data/dailyCities';
import { reseedRandom } from '../../services/seed';
import {
  BOSS_ROSTER,
  GABRIEL_BARKS_BOSS,
  GABRIEL_BARKS_LAW,
  GABRIEL_BARKS_MUTIRAO,
  type BossStageDef,
} from '../../data/barks';
import { soundEngine } from '../../services/audio';
import { haptics } from '../../services/haptics';
import { track } from '../../services/analytics';
import type { Lang } from '../../i18n/translations';

const WORLD_SIZE = 2520;
const BLOCK_SIZE = 360;
const HALF_WORLD = WORLD_SIZE / 2;
const MAX_ALLIES = 6;
const BASE_DASH_COOLDOWN_MS = 2600;
const DASH_DURATION_MS = 240;
const MUTIRAO_COST = 100;
const MUTIRAO_COOLDOWN_MS = 35000;
/** Boss chest ("Baú do Mandato"): level-ups granted per chest. */
const CHEST_LEVELS = 2;
const CHEST_TEXTURE_KEY = TEXTURE_KEYS.chestMandato;
const AIM_TELEGRAPH_MS = 400;
/** One-time contextual hints, remembered per device. */
const HINTS_STORAGE_KEY = 'brasil_solarpunk_hints_v1';
const HINT_MS = 6500;
type HintId = 'hotspot' | 'chest' | 'law' | 'aim' | 'revive';
const HINTS: Record<HintId, { pt: string; en: string }> = {
  hotspot: {
    pt: '💡 Fique dentro do círculo dourado para consertar o problema. Boas ações valem mais que abates!',
    en: '💡 Stand inside the golden circle to fix the problem. Good deeds score more than kills!',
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
const OVERTIME_SEC = 180;
const OVERTIME_STEP_SEC = 30;
const OVERTIME_BANK_PER_STEP = 1000;
const OVERTIME_THREAT_RATE = 1.6;
/** At most this many mercenaries (the nearest on-screen ones) may shoot; the rest just advance. */
const MAX_ACTIVE_SHOOTERS = 6;
const LUNGE_WINDUP_MS = 380;
/** Boss pacing: district triggers only fire after these run times (s), and bosses never chain. */
const BOSS_MIN_AT_SEC = [60, 150, 270];
const BOSS_MIN_GAP_SEC = 45;
/** Score rewards deeds over kills: the leaderboard should say "who changed the city", not "who farmed mobs". */
const SCORE_KILL_MULT = 0.4;
const SCORE_BOSS = 1500;
const SCORE_FIX = 600;
const SCORE_DISTRICT = 1500;
const SCORE_LAW = 800;
/**
 * Difficulty runs on a "threat clock" instead of wall time, so slow-but-steady mandates aren't punished.
 * It ticks at THREAT_BASE_RATE + THREAT_RATE_PER_STEP per mandate step (district done or boss down),
 * capped at THREAT_MAX_RATE, and never sits below THREAT_FLOOR_PER_STEP_SEC × steps.
 */
const THREAT_BASE_RATE = 0.45;
const THREAT_RATE_PER_STEP = 0.1;
const THREAT_MAX_RATE = 1;
const THREAT_FLOOR_PER_STEP_SEC = 20;
/** Stall pressure: no civic fix for this long adds THREAT_STALL_BONUS to the rate (lobbies grow when the mandate stalls). */
const THREAT_STALL_AFTER_SEC = 30;
const THREAT_STALL_BONUS = 0.5;
const HORDE_INTERVAL_SEC = 55;
/** Civic pacing: at most 2 open hotspots while districts remain; refills wait 10 s + 4 s per completed district. */
const MAX_OPEN_HOTSPOTS = 2;
const HOTSPOT_GAP_BASE_SEC = 10;
const HOTSPOT_GAP_PER_DISTRICT_SEC = 4;
/** When no hotspot is open, the next one arrives after this short beat (not instantly). */
const HOTSPOT_EMPTY_GAP_SEC = 4;
/** Repairs are a held channel: base durations in civicProblems.ts are scaled by this. */
const FIX_TIME_MULT = 1.8;
/** Late-game fixes stay doable: never longer than this (base × escalation was reaching ~9 s). */
const FIX_MAX_SEC = 6;
const HOTSPOT_HIT_PAUSE_MS = 400;
const BOSS_TELEGRAPH_MS = 4000;
const ARENA_LOCK_MS = 15000;
const ARENA_LOCK_COOLDOWN_SEC = 45;
const TARGET_WORLD_HEIGHT = 840;
const MIN_WORLD_WIDTH = 480;

interface EnemyEntity {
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
}

interface PendingBossSpawn {
  def: BossStageDef;
  x: number;
  y: number;
  timerMs: number;
  gfx: Phaser.GameObjects.Graphics;
}

interface BossArenaLock {
  cx: number;
  cy: number;
  radius: number;
  timerMs: number;
  gfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

/** Damage attribution bucket: a weapon, the allies, or everything else (dash, Mutirão, revive...). */
type DamageSource = WeaponId | 'ally' | 'other';

interface ProjectileEntity {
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
  exposesEnemies?: boolean;
  /** Who gets credit for this projectile's damage ("Seu arsenal" panel). */
  source: DamageSource;
}

interface PickupEntity {
  sprite: Phaser.GameObjects.Image;
  kind: 'xp' | 'gratitude' | 'chest';
  value: number;
  lifeMs: number;
  bobPhase: number;
}

interface HotspotEntity {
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
}

interface AllyEntity {
  def: AllyDef;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  baseScale: number;
  angle: number;
  fireTimer: number;
}

interface CityBuilding {
  x: number;
  y: number;
  variant: 0 | 1 | 2;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  transformed: boolean;
  thresholdPct: number;
}

interface DestructibleProp {
  id: number;
  x: number;
  y: number;
  hp: number;
  radius: number;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  flashTimer: number;
}

interface DebrisChunk {
  obj: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Arc;
  vx: number;
  vy: number;
  vz: number;
  z: number;
  rotSpeed: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface AfterimageGhost {
  sprite: Phaser.GameObjects.Image;
  lifeMs: number;
  maxLifeMs: number;
}

interface FloatingText {
  text: Phaser.GameObjects.Text;
  vy: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface ExpandingRing {
  gfx: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  maxRadius: number;
  color: number;
  lifeMs: number;
  maxLifeMs: number;
}

interface LightningLine {
  gfx: Phaser.GameObjects.Graphics;
  lifeMs: number;
  maxLifeMs: number;
}

interface AmbientPetal {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  swayPhase: number;
  rotSpeed: number;
}

const GREY_BUILDING_KEYS = [
  TEXTURE_KEYS.buildingGreyA,
  TEXTURE_KEYS.buildingGreyB,
  TEXTURE_KEYS.buildingGreyC,
] as const;

const SOLAR_BUILDING_KEYS = [
  TEXTURE_KEYS.buildingSolarA,
  TEXTURE_KEYS.buildingSolarB,
  TEXTURE_KEYS.buildingSolarC,
] as const;

/**
 * Held poses yield to the run cycle above these speeds, so Gabriel never glides
 * across the ground frozen in a fist-pump or cast frame. Dash always wins.
 */
const POSE_RUN_OVERRIDE_SPEED = { victory: 24, majorCast: 60 } as const;
type HeldPose = keyof typeof POSE_RUN_OVERRIDE_SPEED;

function hotspotLabelText(district: DistrictDef, def: CivicProblemDef, lang: Lang): string {
  return `${district.shortName[lang]} • ${def.title[lang]}`;
}

export class ArenaScene extends Phaser.Scene {
  private running = false;
  private paused = false;
  private lang: Lang = 'pt';
  private cosmetic: CosmeticId = 'default';
  private auraDrawnKey = '';
  private reduceShake = false;
  private citySlug = 'goiania';
  private cityName = 'Goiânia';
  private citySeed = 20261207;

  // World visuals
  private groundSolar!: Phaser.GameObjects.TileSprite;
  private plazaGfx!: Phaser.GameObjects.Graphics;
  private plazaMedallion!: Phaser.GameObjects.Image;
  private lightOverlay!: Phaser.GameObjects.Rectangle;
  private buildings: CityBuilding[] = [];
  private trees: { sprite: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image }[] = [];
  private props: DestructibleProp[] = [];
  private petals: AmbientPetal[] = [];
  private decals: { obj: Phaser.GameObjects.Arc; lifeMs: number; maxLifeMs: number }[] = [];

  // Player & momentum
  private player!: Phaser.GameObjects.Sprite;
  private playerSilhouette!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Image;
  private playerAura!: Phaser.GameObjects.Graphics;
  private pointerArrow!: Phaser.GameObjects.Graphics;
  private playerBaseScale = 0.41;
  private playerCastPoseMs = 0;
  private playerMajorCastMs = 0;
  private playerVictoryPoseMs = 0;
  private playerVx = 0;
  private playerVy = 0;
  private hp = 100;
  private maxHp = 100;
  private shieldSec = 0;
  private invulnMs = 0;
  private xp = 0;
  private xpToNext = 55;
  private level = 1;
  private gratitude = 0;
  private gratitudeEarned = 0;
  private solarpunkPct = 0;
  private reachedSolarpunk100 = false;
  private victoryOffered = false;
  /** True while the victory modal is open: nothing may unpause the world until the player picks. */
  private victoryHold = false;
  private endlessMode = false;
  /** Revive token earned by deeds (2nd district liberated). */
  private reviveToken: 'locked' | 'ready' | 'used' = 'locked';
  private lastDamageSourcePt = 'Lobistas & Mercenários';
  private lastDamageSourceEn = 'Lobbyists & Mercenaries';
  private score = 0;
  private timeSurvivedSec = 0;
  /** Difficulty clock (see THREAT_* constants); all enemy scaling reads this, not timeSurvivedSec. */
  private threatSec = 0;
  private bossesDefeated = 0;
  private chestsOpened = 0;
  /** Current damage attribution; set before each weapon/ally/projectile deals damage. */
  private dmgSource: DamageSource = 'other';
  private damageBySource: Partial<Record<DamageSource, number>> = {};
  private lastFixAtSec = 0;
  private enemiesDefeated = 0;
  private problemsFixed = 0;

  // Dash, hit-stop & footsteps
  private hitStopMs = 0;
  private dashTimerMs = 0;
  private dashCooldownLeftMs = 0;
  private dashCooldownMaxMs = BASE_DASH_COOLDOWN_MS;
  private dashGhostTimerMs = 0;
  private footstepDustTimerMs = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private lastMoveX = 1;
  private lastMoveY = 0;
  private stridePhase = 0;

  // Mutirão Ultimate
  private mutiraoCooldownLeftMs = 0;

  // Modifiers (Laws + Projetos de Bairro meta perks)
  private fixSpeedMult = 1;
  private magnetMult = 1;
  private enemySlowPct = 0;
  private fireRateMult = 1;
  private moveSpeedMult = 1;
  private dashShockwave = false;
  private damageMult = 1;
  private xpMult = 1;
  private hpRegenPerSec = 0;
  private extraProjectiles = 0;
  private gratitudeMult = 1;
  private allyDamageMult = 1;

  // Shop scaling & choice rerolls
  private healPurchases = 0;
  private passedLaws: LawId[] = [];
  private activeChoiceKind: 'weapon' | 'law' | null = null;
  private rerollCount = 0;

  // Weapons & evolutions
  private weaponLevels: Partial<Record<WeaponId, number>> = {};
  private passiveLevels: Partial<Record<PassiveId, number>> = {};
  /** Passive-driven multipliers (Bandeira, Colete). */
  private areaMult = 1;
  private armor = 0;
  private evolvedWeapons = new Set<WeaponId>();
  private weaponCooldowns: Record<WeaponId, number> = {
    solar_pulse: 0,
    transparency_beam: 0,
    dumont_blades: 0,
    civic_nova: 0,
    photovoltaic_cannon: 0,
    ciclovia_solar: 0,
    seed_bomb: 0,
  };
  private orbitBladeSprites: Phaser.GameObjects.Image[] = [];
  /** Ciclovia Solar trail segments, drawn into one ground-level Graphics. */
  private trailSegs: { x: number; y: number; lifeMs: number }[] = [];
  private trailGfx!: Phaser.GameObjects.Graphics;
  /** Mercenary aim telegraph lines, redrawn each frame. */
  private aimGfx!: Phaser.GameObjects.Graphics;
  private dashDodgeShown = false;
  private trailTickMs = 0;
  private orbitBladeAngle = 0;
  private orbitBladeHitCooldowns = new Map<number, number>();

  // Entities
  private nextId = 1;
  private enemies: EnemyEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private pickups: PickupEntity[] = [];
  private hotspots: HotspotEntity[] = [];
  private allies: AllyEntity[] = [];
  private debris: DebrisChunk[] = [];
  private ghosts: AfterimageGhost[] = [];
  private floatingTexts: FloatingText[] = [];
  private rings: ExpandingRing[] = [];
  /** Hidden, reusable effect objects: avoids a new canvas/texture (Text) or command buffer (Graphics) per hit. */
  private floatingTextPool: Phaser.GameObjects.Text[] = [];
  private ringGfxPool: Phaser.GameObjects.Graphics[] = [];
  private lightningLines: LightningLine[] = [];
  private pendingBoss: PendingBossSpawn | null = null;
  private bossArenaLock: BossArenaLock | null = null;

  // Spawners & narrative toasts
  private enemySpawnTimerMs = 0;
  private nextHordeAtSec = HORDE_INTERVAL_SEC;
  private nextEliteAtSec = 60;
  private nextBossStageIdx = 0;
  private nextHotspotAtSec = 0;
  /** Districts whose hotspot was just fixed: refills go back there so a district can be finished in one visit. */
  private hotspotRefillQueue: DistrictId[] = [];
  /** Run time (s) when the last boss died; -Infinity before the first. */
  private lastBossDefeatedAtSec = Number.NEGATIVE_INFINITY;
  /** Run time (s) when the last arena lock ended; a new lock can't start within ARENA_LOCK_COOLDOWN_SEC. */
  private lastArenaLockEndedAtSec = Number.NEGATIVE_INFINITY;
  private endlessBossTimerSec = 105;
  private overtimeStartSec = 0;
  private overtimeSteps = 0;
  private overtimeBank = 0;
  private hintsSeen = new Set<HintId>();
  private hintText: string | null = null;
  private hintTimerMs = 0;
  private hudEmitTimerMs = 0;
  private bannerText: string | null = null;
  private bannerTimerMs = 0;
  private vignetteText: string | null = null;
  private vignetteTimerMs = 0;
  private autoUpgrade = true;
  private autoUpgradeToast: AutoUpgradeToast | null = null;
  private autoUpgradeToastMs = 0;
  private districtProgress: Record<DistrictId, { fixed: number; completed: boolean }> = {
    nw: { fixed: 0, completed: false },
    ne: { fixed: 0, completed: false },
    sw: { fixed: 0, completed: false },
    se: { fixed: 0, completed: false },
  };
  private activeFix: HudSnapshot['activeFix'] = null;

  // Input
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    ONE: Phaser.Input.Keyboard.Key;
    TWO: Phaser.Input.Keyboard.Key;
    THREE: Phaser.Input.Keyboard.Key;
    FOUR: Phaser.Input.Keyboard.Key;
  };
  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyVecX = 0;
  private joyVecY = 0;
  private joyGfx!: Phaser.GameObjects.Graphics;

  private unsubs: (() => void)[] = [];

  constructor() {
    super({ key: 'ArenaScene' });
  }

  create() {
    this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.updateCameraZoom();
    this.scale.on('resize', () => this.updateCameraZoom());

    this.add
      .tileSprite(HALF_WORLD, HALF_WORLD, WORLD_SIZE, WORLD_SIZE, TEXTURE_KEYS.cityBlockDark)
      .setDepth(0);
    this.groundSolar = this.add
      .tileSprite(HALF_WORLD, HALF_WORLD, WORLD_SIZE, WORLD_SIZE, TEXTURE_KEYS.cityBlockSolar)
      .setDepth(1)
      .setAlpha(0);

    this.plazaGfx = this.add.graphics().setDepth(2);
    this.plazaMedallion = this.add
      .image(HALF_WORLD, HALF_WORLD, TEXTURE_KEYS.plazaMedallion)
      .setDepth(2.5)
      .setScale(0.72);
    this.drawCentralPlaza(0);

    for (let x = BLOCK_SIZE; x < WORLD_SIZE; x += BLOCK_SIZE * 2) {
      for (let y = BLOCK_SIZE; y < WORLD_SIZE; y += BLOCK_SIZE * 2) {
        this.add
          .image(x + 68, y + 68, TEXTURE_KEYS.lampGlow)
          .setDepth(3)
          .setScale(1.65)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.5);
      }
    }

    this.buildCityLayout(this.citySeed);

    this.playerShadow = this.add.image(HALF_WORLD, HALF_WORLD + 20, TEXTURE_KEYS.shadowOval).setDepth(5).setScale(0.82);
    this.playerAura = this.add.graphics().setDepth(6);
    this.auraDrawnKey = '';
    this.player = this.add
      .sprite(HALF_WORLD, HALF_WORLD, TEXTURE_KEYS.player, 0)
      .setScale(this.playerBaseScale)
      .setOrigin(0.5, 0.78)
      .setDepth(15);
    this.player.play('gabriel_idle');

    // X-ray silhouette drawn cleanly when Gabriel walks behind a tall building
    this.playerSilhouette = this.add
      .image(HALF_WORLD, HALF_WORLD, TEXTURE_KEYS.player, 0)
      .setScale(this.playerBaseScale)
      .setOrigin(0.5, 0.78)
      .setTintFill(0x34d399)
      .setAlpha(0)
      .setDepth(82);

    this.pointerArrow = this.add.graphics().setDepth(84);
    this.trailGfx = this.add.graphics().setDepth(4);
    this.aimGfx = this.add.graphics().setDepth(8);
    this.cameras.main.startFollow(this.player, true, 0.11, 0.11);

    // World-space lighting tint (immune to camera zoom distortion!)
    this.lightOverlay = this.add
      .rectangle(HALF_WORLD, HALF_WORLD, WORLD_SIZE + 400, WORLD_SIZE + 400, 0x0b1622, 0.2)
      .setDepth(86);

    // World-space joystick drawn via getWorldPoint so it stays crisp at any DPR/zoom
    this.joyGfx = this.add.graphics().setDepth(95);

    for (let i = 0; i < 28; i++) {
      const key = i % 3 === 0 ? TEXTURE_KEYS.petalPink : TEXTURE_KEYS.petalYellow;
      const sp = this.add
        .image(
          Phaser.Math.Between(80, WORLD_SIZE - 80),
          Phaser.Math.Between(80, WORLD_SIZE - 80),
          key,
        )
        .setDepth(85)
        .setAlpha(0.06)
        .setScale(Phaser.Math.FloatBetween(0.75, 1.3));
      this.petals.push({
        sprite: sp,
        vx: Phaser.Math.FloatBetween(14, 34),
        vy: Phaser.Math.FloatBetween(10, 24),
        swayPhase: Phaser.Math.FloatBetween(0, Math.PI * 2),
        rotSpeed: Phaser.Math.FloatBetween(-2.2, 2.2),
      });
    }

    this.setupInputs();
    this.bindBusEvents();
    gameBus.emit('scene:ready');
  }

  private updateCameraZoom() {
    if (!this.cameras?.main) return;
    // Keeps mobile zoomed-in AND guarantees >=480 world px width on portrait phones so FOV is fair!
    const byHeight = this.scale.height / TARGET_WORLD_HEIGHT;
    const byWidth = this.scale.width / MIN_WORLD_WIDTH;
    const zoom = Phaser.Math.Clamp(Math.min(byHeight, byWidth), 0.65, 2.2);
    this.cameras.main.setZoom(zoom);
  }

  shutdown() {
    soundEngine.stopMusic();
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
  }

  private drawCentralPlaza(solarRatio: number) {
    this.plazaGfx.clear();
    if (solarRatio < 0.25) {
      this.plazaMedallion.setTint(0x94a3b8).setAlpha(0.78);
    } else if (solarRatio < 0.6) {
      this.plazaMedallion.setTint(0xd1fae5).setAlpha(0.92);
    } else {
      this.plazaMedallion.clearTint().setAlpha(1);
    }
    this.plazaGfx.lineStyle(5, solarRatio > 0.2 ? 0xfacc15 : 0x64748b, 0.72);
    this.plazaGfx.strokeCircle(HALF_WORLD, HALF_WORLD, 138);

    this.plazaGfx.lineStyle(8, solarRatio > 0.4 ? 0x34d399 : 0xef4444, 0.72);
    this.plazaGfx.strokeRect(20, 20, WORLD_SIZE - 40, WORLD_SIZE - 40);
  }

  private setupInputs() {
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
        ONE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
        TWO: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
        THREE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
        FOUR: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR),
      };
      // Desktop-friendly aliases (listed in the Controles tab, src/data/controls.ts).
      const kb = this.input.keyboard;
      kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT).on('down', () => this.tryDash());
      kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q).on('down', () => this.tryTriggerMutirao());
      kb.addKey(Phaser.Input.Keyboard.KeyCodes.L).on('down', () => this.tryOpenLawShop());

      this.wasd.SPACE.on('down', () => this.tryDash());
      this.wasd.ONE.on('down', () => this.tryBuyHeal());
      this.wasd.TWO.on('down', () => this.tryBuyAlly());
      this.wasd.THREE.on('down', () => this.tryOpenLawShop());
      this.wasd.FOUR.on('down', () => this.tryTriggerMutirao());
    }

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      soundEngine.unlock();
      if (!this.running || this.paused) return;
      if (this.joyPointerId !== null) return;
      this.joyPointerId = pointer.id;
      this.joyOriginX = pointer.x;
      this.joyOriginY = pointer.y;
      this.joyVecX = 0;
      this.joyVecY = 0;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joyPointerId) return;
      const dx = pointer.x - this.joyOriginX;
      const dy = pointer.y - this.joyOriginY;
      const dist = Math.hypot(dx, dy);
      const maxR = 54 * (this.scale.height / TARGET_WORLD_HEIGHT);
      if (dist > 5) {
        const clamped = Math.min(dist, maxR) / maxR;
        this.joyVecX = (dx / dist) * clamped;
        this.joyVecY = (dy / dist) * clamped;
      } else {
        this.joyVecX = 0;
        this.joyVecY = 0;
      }
      this.drawJoystick(pointer.x, pointer.y);
    });

    const releaseJoy = (pointer: Phaser.Input.Pointer) => {
      if (pointer.id !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.joyVecX = 0;
      this.joyVecY = 0;
      this.joyGfx.clear();
    };
    this.input.on('pointerup', releaseJoy);
    this.input.on('pointerupoutside', releaseJoy);
  }

  private drawJoystick(curX: number, curY: number) {
    this.joyGfx.clear();
    if (this.joyPointerId === null || !this.running || this.paused) return;
    const cam = this.cameras.main;
    const orig = cam.getWorldPoint(this.joyOriginX, this.joyOriginY);
    const cur = cam.getWorldPoint(curX, curY);
    const maxR = 52;
    const dx = cur.x - orig.x;
    const dy = cur.y - orig.y;
    const dist = Math.hypot(dx, dy);
    const knobX = dist > maxR ? orig.x + (dx / dist) * maxR : cur.x;
    const knobY = dist > maxR ? orig.y + (dy / dist) * maxR : cur.y;

    this.joyGfx.lineStyle(3, 0x34d399, 0.7);
    this.joyGfx.fillStyle(0x052e16, 0.28);
    this.joyGfx.fillCircle(orig.x, orig.y, maxR);
    this.joyGfx.strokeCircle(orig.x, orig.y, maxR);

    this.joyGfx.lineStyle(2.5, 0x422006, 0.85);
    this.joyGfx.fillStyle(0xfacc15, 0.9);
    this.joyGfx.fillCircle(knobX, knobY, 19);
    this.joyGfx.strokeCircle(knobX, knobY, 19);
  }

  private bindBusEvents() {
    this.unsubs.push(
      gameBus.on('cmd:start', (cfg: StartRunConfig) => this.startNewRun(cfg)),
      gameBus.on('cmd:pause', (p: boolean) => {
        this.paused = p || this.victoryHold;
        if (p) {
          this.joyPointerId = null;
          this.joyVecX = 0;
          this.joyVecY = 0;
          this.joyGfx.clear();
          soundEngine.stopMusic();
        } else if (this.running) {
          soundEngine.startMusic();
        }
      }),
      gameBus.on('cmd:dash', () => this.tryDash()),
      gameBus.on('cmd:buy_heal', () => this.tryBuyHeal()),
      gameBus.on('cmd:buy_ally', () => this.tryBuyAlly()),
      gameBus.on('cmd:open_law_shop', () => this.tryOpenLawShop()),
      gameBus.on('cmd:trigger_mutirao', () => this.tryTriggerMutirao()),
      gameBus.on('cmd:reroll_choice', () => this.tryRerollChoice()),
      gameBus.on('cmd:pick_weapon', (wId) => this.applyWeaponChoice(wId)),
      gameBus.on('cmd:pick_passive', (pId) => this.applyPassiveChoice(pId)),
      gameBus.on('cmd:pick_law', (lId) => this.applyLawChoice(lId)),
      gameBus.on('cmd:continue_endless', () => {
        this.endlessMode = true;
        this.overtimeStartSec = this.timeSurvivedSec;
        this.overtimeSteps = 0;
        this.overtimeBank = 0;
        this.endlessBossTimerSec = 40;
        this.victoryHold = false;
        this.paused = false;
        soundEngine.startMusic();
        track('overtime_start', { t: Math.round(this.timeSurvivedSec) });
        this.showBanner(
          this.lang === 'pt'
            ? 'PRORROGAÇÃO! 3 min — o bônus cresce a cada 30 s!'
            : 'OVERTIME! 3 min — the bonus grows every 30 s!',
        );
        this.emitHud();
      }),
      gameBus.on('cmd:finish_victory', () => this.finalizeRun(true)),
      gameBus.on('cmd:set_cosmetic', (c) => {
        this.cosmetic = c;
      }),
      gameBus.on('cmd:set_lang', (l) => {
        this.lang = l;
        this.hotspots.forEach((h) => {
          h.label.setText(hotspotLabelText(DISTRICTS_BY_ID[h.districtId], h.def, l));
        });
      }),
      gameBus.on('cmd:set_reduce_shake', (r) => {
        this.reduceShake = r;
      }),
      gameBus.on('cmd:set_auto_upgrade', (enabled) => {
        this.autoUpgrade = enabled;
        this.emitHud();
      }),
    );
  }

  private buildCityLayout(seed: number) {
    this.buildings.forEach((b) => {
      b.sprite.destroy();
      b.shadow.destroy();
    });
    this.buildings = [];
    this.trees.forEach((t) => {
      t.sprite.destroy();
      t.shadow.destroy();
    });
    this.trees = [];
    this.props.forEach((p) => {
      p.sprite.destroy();
      p.shadow.destroy();
    });
    this.props = [];

    const rng = createSeededRng(seed);
    let idx = 0;
    for (let bx = 180; bx < WORLD_SIZE - 140; bx += BLOCK_SIZE) {
      for (let by = 180; by < WORLD_SIZE - 140; by += BLOCK_SIZE) {
        if (Math.hypot(bx - HALF_WORLD, by - HALF_WORLD) < 280) continue;

        const variant = (Math.floor(rng() * 3) as 0 | 1 | 2);
        const x = bx + (rng() - 0.5) * 18;
        const y = by + (rng() - 0.5) * 18;
        const scale = variant === 2 ? 0.64 : 0.68;

        const shadow = this.add.image(x + 6, y + 34, TEXTURE_KEYS.shadowOval).setScale(2.3, 1.8).setDepth(4);
        const sprite = this.add
          .image(x, y, GREY_BUILDING_KEYS[variant])
          .setScale(scale)
          .setOrigin(0.5, 0.72)
          .setDepth(10 + y / 400);

        this.buildings.push({
          x,
          y,
          variant,
          sprite,
          shadow,
          transformed: false,
          thresholdPct: Math.min(94, 5 + Math.floor(rng() * 88)),
        });

        if (idx % 2 === 0 && this.props.length < 24) {
          const px = x - 118;
          const py = y + 34;
          if (Math.hypot(px - HALF_WORLD, py - HALF_WORLD) > 220) {
            const pShadow = this.add.image(px, py + 18, TEXTURE_KEYS.shadowOval).setScale(1.05, 0.85).setDepth(4);
            const pSprite = this.add
              .image(px, py, TEXTURE_KEYS.propBarricade)
              .setScale(0.54)
              .setOrigin(0.5, 0.72)
              .setDepth(10 + py / 400);
            this.props.push({
              id: this.nextId++,
              x: px,
              y: py,
              hp: 42,
              radius: 26,
              sprite: pSprite,
              shadow: pShadow,
              flashTimer: 0,
            });
          }
        }
        idx++;
      }
    }
  }

  /**
   * Light = time of day by phase (dawn → noon → golden hour), deepened by the city's darkness
   * early and warmed by Solarpunk progress late.
   */
  private applyLightOverlay(ratio: number) {
    const PHASE_LIGHT: Record<number, { color: number; alpha: number }> = {
      1: { color: 0x1e3a5f, alpha: 0.2 }, // cool blue dawn
      2: { color: 0xfffbeb, alpha: 0.05 }, // bright, flat noon
      3: { color: 0xf59e0b, alpha: 0.13 }, // amber golden hour
    };
    const phase = Math.min(3, this.bossesDefeated + 1);
    const base = PHASE_LIGHT[phase];
    const dark = ratio < 0.45 ? 0.12 * (1 - ratio / 0.45) : 0;
    const alpha = base.alpha + dark + (ratio >= 0.45 ? 0.04 * ((ratio - 0.45) / 0.55) : 0);
    this.lightOverlay.setFillStyle(base.color, Math.min(0.32, alpha));
  }

  /** Boss down → next phase: new enemy type, a new music layer and the light moves on. */
  private advancePhase() {
    const phase = Math.min(3, this.bossesDefeated + 1);
    soundEngine.setMusicPhase(phase);
    this.applyLightOverlay(Math.min(1, Math.max(0, this.solarpunkPct / 100)));
    this.cameras.main.flash(500, 255, 236, 179, false);
    const intro: Record<number, { pt: string; en: string } | undefined> = {
      2: { pt: 'MEIO-DIA: chegam os INFLUENCERS PAGOS (blindam a multidão — derrube-os primeiro!)', en: 'NOON: PAID INFLUENCERS arrive (they shield the crowd — take them out first!)' },
      3: { pt: 'ENTARDECER: TROPA DE CHOQUE (escudo frontal — use área, trilha e bombas!)', en: 'GOLDEN HOUR: RIOT ENFORCERS (frontal shield — use area, trails and bombs!)' },
    };
    const msg = intro[phase];
    if (msg) {
      this.time.delayedCall(3200, () => {
        if (this.running) this.showVignette(msg[this.lang]);
      });
    }
    track('phase', { phase, t: Math.round(this.timeSurvivedSec) });
  }

  private updateAtmosphere(pct: number) {
    const ratio = Math.min(1, Math.max(0, pct / 100));
    this.groundSolar.setAlpha(ratio);
    this.drawCentralPlaza(ratio);
    soundEngine.setSolarpunkPct(pct);

    this.applyLightOverlay(ratio);

    const petalAlpha = 0.06 + ratio * 0.78;
    for (const p of this.petals) {
      p.sprite.setAlpha(petalAlpha);
    }
  }

  private transformBuildingsNear(cx: number, cy: number, radius: number) {
    for (const b of this.buildings) {
      if (b.transformed) continue;
      if (Math.hypot(b.x - cx, b.y - cy) <= radius || this.solarpunkPct >= b.thresholdPct) {
        this.transformBuilding(b);
      }
    }
  }

  private transformBuilding(b: CityBuilding) {
    if (b.transformed) return;
    b.transformed = true;
    const baseScale = b.variant === 2 ? 0.64 : 0.68;
    b.sprite.setTexture(SOLAR_BUILDING_KEYS[b.variant]);

    this.tweens.add({
      targets: b.sprite,
      scaleX: { from: baseScale * 0.72, to: baseScale },
      scaleY: { from: baseScale * 1.25, to: baseScale },
      duration: 400,
      ease: 'Back.easeOut',
    });
    this.spawnDebrisBurst(b.x, b.y - 20, 0xfacc15, 6, 130);

    const key = this.trees.length % 2 === 0 ? TEXTURE_KEYS.treeIpeYellow : TEXTURE_KEYS.treeIpePink;
    const angle = Phaser.Math.FloatBetween(0.4, 2.7);
    const tx = Phaser.Math.Clamp(b.x + Math.cos(angle) * 92, 80, WORLD_SIZE - 80);
    const ty = Phaser.Math.Clamp(b.y + Math.sin(angle) * 74, 80, WORLD_SIZE - 80);
    const shadow = this.add.image(tx, ty + 20, TEXTURE_KEYS.shadowOval).setScale(1.2, 0.9).setDepth(4);
    const sprite = this.add
      .image(tx, ty, key)
      .setOrigin(0.5, 0.78)
      .setScale(0.05)
      .setDepth(10 + ty / 400);
    this.trees.push({ sprite, shadow });

    this.tweens.add({
      targets: sprite,
      scale: 0.56,
      duration: 480,
      ease: 'Back.easeOut',
    });
  }

  private clearRunEntities() {
    this.enemies.forEach((e) => {
      e.sprite.destroy();
      e.shadow.destroy();
    });
    this.enemies = [];
    this.projectiles.forEach((p) => p.sprite.destroy());
    this.projectiles = [];
    this.pickups.forEach((p) => p.sprite.destroy());
    this.pickups = [];
    this.hotspots.forEach((h) => {
      h.beacon.destroy();
      h.ring.destroy();
      h.label.destroy();
    });
    this.hotspots = [];
    this.allies.forEach((a) => {
      a.sprite.destroy();
      a.shadow.destroy();
    });
    this.allies = [];
    this.orbitBladeSprites.forEach((s) => s.destroy());
    this.orbitBladeSprites = [];
    this.debris.forEach((d) => d.obj.destroy());
    this.debris = [];
    this.ghosts.forEach((g) => g.sprite.destroy());
    this.ghosts = [];
    this.decals.forEach((d) => d.obj.destroy());
    this.decals = [];
    this.floatingTexts.forEach((f) => f.text.destroy());
    this.floatingTexts = [];
    this.floatingTextPool.forEach((t) => t.destroy());
    this.floatingTextPool = [];
    this.rings.forEach((r) => r.gfx.destroy());
    this.rings = [];
    this.ringGfxPool.forEach((g) => g.destroy());
    this.ringGfxPool = [];
    this.lightningLines.forEach((l) => l.gfx.destroy());
    this.lightningLines = [];
    this.pendingBoss?.gfx.destroy();
    this.pendingBoss = null;
    this.endArenaLock(false);
    this.orbitBladeHitCooldowns.clear();
  }

  private startNewRun(cfg: StartRunConfig) {
    reseedRandom();
    soundEngine.unlock();
    this.lang = cfg.lang;
    this.cosmetic = cfg.cosmetic;
    this.citySlug = cfg.citySlug;
    this.cityName = cfg.cityName;
    this.citySeed = cfg.citySeed;
    this.reduceShake = cfg.reduceShake;
    this.autoUpgrade = cfg.autoUpgrade;
    this.autoUpgradeToast = null;
    this.autoUpgradeToastMs = 0;
    this.districtProgress = {
      nw: { fixed: 0, completed: false },
      ne: { fixed: 0, completed: false },
      sw: { fixed: 0, completed: false },
      se: { fixed: 0, completed: false },
    };

    this.clearRunEntities();
    this.buildCityLayout(this.citySeed);
    this.updateAtmosphere(0);

    // Apply permanent Projetos de Bairro meta perks
    const clinicLv = cfg.metaLevels.solar_clinic ?? 0;
    const magnetLv = cfg.metaLevels.community_magnet ?? 0;
    const seedLv = cfg.metaLevels.civic_seed ?? 0;
    const bikeLv = cfg.metaLevels.express_bike ?? 0;

    this.player.setPosition(HALF_WORLD, HALF_WORLD);
    this.player.setAlpha(1).setScale(this.playerBaseScale).setFlipX(false);
    this.player.play('gabriel_idle', true);
    this.playerSilhouette.setAlpha(0);
    this.playerCastPoseMs = 0;
    this.playerMajorCastMs = 0;
    this.playerVictoryPoseMs = 0;
    this.playerVx = 0;
    this.playerVy = 0;

    this.maxHp = 130 + clinicLv * 15;
    this.hp = this.maxHp;
    this.shieldSec = 2.6;
    this.invulnMs = 0;
    this.hitStopMs = 0;
    this.xp = 0;
    this.xpToNext = 55;
    this.level = 1;
    this.gratitude = seedLv * 10;
    this.gratitudeEarned = seedLv * 10;
    this.solarpunkPct = 0;
    this.reachedSolarpunk100 = false;
    this.victoryOffered = false;
    this.victoryHold = false;
    this.endlessMode = false;
    this.overtimeSteps = 0;
    this.overtimeBank = 0;
    this.hintText = null;
    this.hintTimerMs = 0;
    this.loadHintsSeen();
    this.reviveToken = 'locked';
    this.lastDamageSourcePt = 'Lobistas & Mercenários';
    this.lastDamageSourceEn = 'Lobbyists & Mercenaries';
    this.score = 0;
    this.timeSurvivedSec = 0;
    this.threatSec = 0;
    this.bossesDefeated = 0;
    this.chestsOpened = 0;
    this.damageBySource = {};
    this.dmgSource = 'other';
    this.lastFixAtSec = 0;
    this.enemiesDefeated = 0;
    this.problemsFixed = 0;
    this.healPurchases = 0;
    this.passedLaws = [];
    this.activeChoiceKind = null;
    this.rerollCount = 0;

    this.fixSpeedMult = 1 + magnetLv * 0.08;
    this.magnetMult = 1 + magnetLv * 0.18;
    this.enemySlowPct = 0;
    this.fireRateMult = 1;
    this.moveSpeedMult = 1 + bikeLv * 0.05;
    this.dashCooldownMaxMs = Math.round(BASE_DASH_COOLDOWN_MS * Math.pow(0.9, bikeLv));
    this.dashShockwave = false;
    this.damageMult = 1;
    this.xpMult = 1;
    this.hpRegenPerSec = 0;
    this.extraProjectiles = 0;
    this.gratitudeMult = 1;
    this.allyDamageMult = 1;

    this.weaponLevels = { solar_pulse: 1 };
    this.trailSegs = [];
    this.trailTickMs = 0;
    this.trailGfx?.clear();
    this.passiveLevels = {};
    this.areaMult = 1;
    this.armor = 0;
    this.evolvedWeapons.clear();
    this.weaponCooldowns = {
      solar_pulse: 220,
      transparency_beam: 600,
      dumont_blades: 0,
      civic_nova: 1200,
      photovoltaic_cannon: 900,
      ciclovia_solar: 0,
      seed_bomb: 800,
    };

    this.dashTimerMs = 0;
    this.dashCooldownLeftMs = 0;
    this.mutiraoCooldownLeftMs = 0;
    this.enemySpawnTimerMs = 450;
    this.nextHordeAtSec = HORDE_INTERVAL_SEC;
    this.nextEliteAtSec = 60;
    this.nextBossStageIdx = 0;
    this.nextHotspotAtSec = HOTSPOT_GAP_BASE_SEC;
    this.hotspotRefillQueue = [];
    this.lastBossDefeatedAtSec = Number.NEGATIVE_INFINITY;
    this.lastArenaLockEndedAtSec = Number.NEGATIVE_INFINITY;
    this.endlessBossTimerSec = 105;
    this.bannerText = null;
    this.bannerTimerMs = 0;
    this.vignetteText = null;
    this.vignetteTimerMs = 0;
    this.activeFix = null;

    // Open with 2 civic objectives (NW close to spawn for instant action); the rest refill on the pacing gap.
    this.spawnCivicHotspot(true, 'nw');
    this.spawnCivicHotspot(false, 'se');

    // Immediate opening energy: 7 melee lobbyists at safe distance (fun ramp, no 0:29 ambush!)
    for (let i = 0; i < 7; i++) {
      this.spawnEnemy('lobbyist', false);
    }

    this.running = true;
    this.paused = false;
    soundEngine.setMusicPhase(1);
    soundEngine.startMusic();
    haptics.trigger('tap');
    this.emitHud();
  }

  private getHealCost(): number {
    // Uncapped escalating heal cost so late game stays thrilling
    return 15 + this.healPurchases * 8;
  }

  private getAllyCost(): number {
    return Math.round(24 * Math.pow(1.45, this.allies.length));
  }

  private getLawCost(): number {
    return Math.round(30 * Math.pow(1.38, this.passedLaws.length));
  }

  private getRerollCost(): number {
    return 20 + this.rerollCount * 10;
  }

  private isHealUseful(): boolean {
    return this.hp < this.maxHp * 0.95;
  }

  private safeShake(duration: number, intensity: number) {
    if (this.reduceShake) return;
    this.cameras.main.shake(duration, intensity);
  }

  private triggerHitStop(ms: number) {
    if (this.reduceShake) return;
    this.hitStopMs = Math.max(this.hitStopMs, ms);
  }

  private canEvolve(evo: { requiredLaw: LawId; pairedPassive: PassiveId }) {
    return this.passedLaws.includes(evo.requiredLaw) || (this.passiveLevels[evo.pairedPassive] ?? 0) > 0;
  }

  /**
   * Baú do Mandato: the boss payoff. Spends `CHEST_LEVELS` level-ups on the highest-level
   * owned weapons (so builds focus instead of spreading), and if a weapon is maxed but missing
   * its paired item, hands over that item so it evolves on the spot.
   */
  private openMandateChest(x: number, y: number) {
    this.chestsOpened++;
    const gained: string[] = [];
    // The first chest is a taste (+1); later chests pay out in full, so evolution #1 lands ~2:30–3:00.
    const levels = this.chestsOpened === 1 ? 1 : CHEST_LEVELS;
    for (let n = 0; n < levels; n++) {
      const upgradable = WEAPONS.filter((w) => {
        const lv = this.weaponLevels[w.id] ?? 0;
        return lv > 0 && lv < w.maxLevel;
      }).sort((a, b) => (this.weaponLevels[b.id] ?? 0) - (this.weaponLevels[a.id] ?? 0));
      // The n-th level goes to the n-th best weapon, so the top 2 grow together.
      const pick = upgradable[Math.min(n, upgradable.length - 1)];
      if (!pick) break;
      this.weaponLevels[pick.id] = (this.weaponLevels[pick.id] ?? 0) + 1;
      if (pick.id === 'dumont_blades') this.syncOrbitBlades();
      gained.push(pick.name[this.lang]);
    }

    // Evolution catalyst: a maxed weapon whose pairing is still missing gets its paired item.
    // From the 2nd chest on: the first one stays a taste, so evolution #1 is earned by play (~2:30).
    const passiveSlotsFree = this.chestsOpened >= 2 && this.ownedCount(this.passiveLevels) < MAX_PASSIVE_SLOTS;
    let catalyst: string | null = null;
    for (const w of WEAPONS) {
      if (!w.evolution || this.evolvedWeapons.has(w.id)) continue;
      if ((this.weaponLevels[w.id] ?? 0) < w.maxLevel || this.canEvolve(w.evolution)) continue;
      if (!passiveSlotsFree) break;
      const pdef = PASSIVES_BY_ID[w.evolution.pairedPassive];
      this.applyPassiveChoice(pdef.id);
      catalyst = `${pdef.icon} ${pdef.name[this.lang]}`;
      break;
    }
    const evolvedBefore = this.evolvedWeapons.size;
    this.checkWeaponEvolutions();
    const evolvedNow = this.evolvedWeapons.size > evolvedBefore;

    track('chest_opened', { n: this.chestsOpened, levels: gained.length, evolved: evolvedNow });
    this.triggerHitStop(60);
    this.safeShake(220, 0.008);
    haptics.trigger('law');
    soundEngine.playLawPassed();
    this.spawnRing(x, y, 240, 0xfacc15, 650);
    this.spawnRing(x, y, 150, 0xfde047, 420);
    this.spawnDebrisBurst(x, y, 0xfacc15, 14, 260);
    this.triggerPose('victory', 900);
    if (!evolvedNow) {
      this.showBanner(this.lang === 'pt' ? `BAÚ DO MANDATO! +${gained.length} níveis` : `MANDATE CHEST! +${gained.length} levels`);
    }
    gained.forEach((name, k) => {
      this.time.delayedCall(k * 260, () => {
        this.spawnFloatingText(this.player.x, this.player.y - 46 - k * 4, `⬆ ${name}`, '#fde047', 16);
      });
    });
    if (catalyst) {
      this.time.delayedCall(gained.length * 260, () => {
        this.spawnFloatingText(this.player.x, this.player.y - 70, catalyst!, '#86efac', 16);
      });
    }
    this.resumeUnlessHeld();
    this.emitHud();
  }

  private checkWeaponEvolutions() {
    for (const w of WEAPONS) {
      if (!w.evolution) continue;
      if (this.evolvedWeapons.has(w.id)) continue;
      const lv = this.weaponLevels[w.id] ?? 0;
      if (lv >= w.maxLevel && this.canEvolve(w.evolution)) {
        this.evolvedWeapons.add(w.id);
        if (w.id === 'dumont_blades') {
          this.syncOrbitBlades();
        }
        this.showBanner(`★ ${w.evolution.name[this.lang]}!`);
        soundEngine.playLawPassed();
        haptics.trigger('law');
        this.spawnRing(this.player.x, this.player.y, 200, 0xfacc15, 480);
      }
    }
  }

  private tryDash() {
    if (!this.running || this.paused) return;
    if (this.dashCooldownLeftMs > 0 || this.dashTimerMs > 0) return;

    this.dashTimerMs = DASH_DURATION_MS;
    this.dashDodgeShown = false;
    this.dashCooldownLeftMs = this.dashCooldownMaxMs;
    this.dashGhostTimerMs = 0;
    this.invulnMs = Math.max(this.invulnMs, DASH_DURATION_MS + 150);
    this.dashDirX = this.lastMoveX;
    this.dashDirY = this.lastMoveY;
    this.playerVx = this.dashDirX * 620 * this.moveSpeedMult;
    this.playerVy = this.dashDirY * 620 * this.moveSpeedMult;

    soundEngine.playDash();
    haptics.trigger('dash');

    this.player.setScale(this.playerBaseScale * 1.24, this.playerBaseScale * 0.78);
    const cos = this.cosmeticDef;
    this.spawnRing(this.player.x, this.player.y, 56, cos.trailColor, 260);
    this.spawnDebrisBurst(this.player.x, this.player.y + 12, cos.trailColor, 5, 110);

    if (this.dashShockwave) {
      this.triggerShockwave(this.player.x, this.player.y, 145, 48 * this.damageMult, 280, 0xfacc15, false);
    }
  }

  private tryBuyHeal() {
    if (!this.running || this.paused) return;
    if (!this.isHealUseful()) return;
    const cost = this.getHealCost();
    if (this.gratitude < cost) return;

    this.gratitude -= cost;
    this.healPurchases++;
    const healAmt = Math.round(this.maxHp * 0.45);
    this.hp = Math.min(this.maxHp, this.hp + healAmt);
    this.shieldSec = Math.max(this.shieldSec, 2.5);
    soundEngine.playBuyHeal();
    haptics.trigger('gratitude');

    this.spawnRing(this.player.x, this.player.y, 105, 0x34d399, 360);
    this.spawnFloatingText(this.player.x, this.player.y - 34, `+${healAmt} HP`, '#4ade80', 18);
    this.emitHud();
  }

  private tryBuyAlly() {
    if (!this.running || this.paused) return;
    if (this.allies.length >= MAX_ALLIES) return;
    const cost = this.getAllyCost();
    if (this.gratitude < cost) return;

    this.gratitude -= cost;
    const def = ALLIES[this.allies.length % ALLIES.length];
    const texMap: Record<AllyDef['id'], string> = {
      bodyguard: TEXTURE_KEYS.allyBodyguard,
      solar_volunteer: TEXTURE_KEYS.allyVolunteer,
      audit_drone: TEXTURE_KEYS.allyDrone,
      journalist: TEXTURE_KEYS.allyJournalist,
    };
    const animMap: Record<AllyDef['id'], string> = {
      bodyguard: 'ally_bodyguard_act',
      solar_volunteer: 'ally_volunteer_act',
      audit_drone: 'ally_drone_act',
      journalist: 'ally_journalist_act',
    };
    const baseScale = 0.25;
    const shadow = this.add.image(this.player.x, this.player.y + 16, TEXTURE_KEYS.shadowOval).setScale(0.64).setDepth(5);
    const sprite = this.add
      .sprite(this.player.x, this.player.y, texMap[def.id], 0)
      .setScale(baseScale)
      .setOrigin(0.5, 0.78)
      .setDepth(22);
    sprite.play(animMap[def.id]);
    const angle = (this.allies.length / Math.max(1, this.allies.length + 1)) * Math.PI * 2;
    this.allies.push({ def, sprite, shadow, baseScale, angle, fireTimer: 260 });

    soundEngine.playHireAlly();
    haptics.trigger('gratitude');
    this.spawnRing(this.player.x, this.player.y, 92, def.color, 360);
    this.spawnFloatingText(this.player.x, this.player.y - 36, `+ ${def.name[this.lang]}!`, '#fef08a', 16);
    this.emitHud();
  }

  private tryTriggerMutirao() {
    if (!this.running || this.paused) return;
    if (this.mutiraoCooldownLeftMs > 0 || this.gratitude < MUTIRAO_COST) return;

    this.gratitude -= MUTIRAO_COST;
    this.mutiraoCooldownLeftMs = MUTIRAO_COOLDOWN_MS;
    this.shieldSec = Math.max(this.shieldSec, 2.5);
    this.triggerPose('majorCast', 420);
    soundEngine.playMutirao();
    haptics.trigger('law');
    this.triggerHitStop(34);
    this.safeShake(240, 0.009);

    // Clear ALL enemy bullets on screen!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (this.projectiles[i].fromEnemy) {
        this.projectiles[i].sprite.destroy();
        this.projectiles.splice(i, 1);
      }
    }

    // Massive screen-clearing civic solar wave
    const blastDamage = (130 + this.level * 14) * this.damageMult;
    this.triggerShockwave(this.player.x, this.player.y, 460, blastDamage, 380, 0xfacc15, false);
    this.spawnRing(this.player.x, this.player.y, 480, 0x34d399, 540);
    this.spawnDebrisBurst(this.player.x, this.player.y, 0xfde047, 16, 260);
    this.transformBuildingsNear(this.player.x, this.player.y, 520);

    const bark = Phaser.Utils.Array.GetRandom(GABRIEL_BARKS_MUTIRAO);
    this.showVignette(bark[this.lang]);
    this.emitHud();
  }

  private tryOpenLawShop() {
    if (!this.running || this.paused) return;
    const remaining = LAWS.filter((l) => !this.passedLaws.includes(l.id));
    if (remaining.length === 0) return;
    const cost = this.getLawCost();
    if (this.gratitude < cost) return;

    this.activeChoiceKind = 'law';
    this.paused = true;
    haptics.trigger('tap');
    this.emitChoiceModal('law');
  }

  private emitChoiceModal(kind: 'weapon' | 'law') {
    const rerollCost = this.getRerollCost();
    if (kind === 'law') {
      const remaining = LAWS.filter((l) => !this.passedLaws.includes(l.id));
      const options = Phaser.Utils.Array.Shuffle([...remaining])
        .slice(0, 3)
        .map((l) => l.id);
      const payload: ChoiceModalPayload = {
        kind: 'law',
        lawOptions: options,
        rerollCost,
        canReroll: remaining.length > 3 && this.gratitude >= this.getLawCost() + rerollCost,
        gratitude: this.gratitude,
      };
      gameBus.emit('modal:choice', payload);
      return;
    }

    const candidates = this.getWeaponCandidates();
    const passiveCandidates = this.getPassiveCandidates();

    if (candidates.length + passiveCandidates.length === 0) {
      this.hp = Math.min(this.maxHp, this.hp + 25);
      this.gratitude += 12;
      this.gratitudeEarned += 12;
      this.resumeUnlessHeld();
      this.activeChoiceKind = null;
      this.spawnFloatingText(this.player.x, this.player.y - 32, '+25 HP  +12 ✦', '#fde047', 16);
      return;
    }

    const picked = Phaser.Utils.Array.Shuffle([
      ...candidates.map((c) => ({ weapon: c })),
      ...passiveCandidates.map((c) => ({ passive: c })),
    ]).slice(0, 3);
    gameBus.emit('modal:choice', {
      kind: 'weapon',
      weaponOptions: picked.flatMap((p) => ('weapon' in p ? [p.weapon] : [])),
      passiveOptions: picked.flatMap((p) => ('passive' in p ? [p.passive] : [])),
      rerollCost,
      canReroll: candidates.length + passiveCandidates.length > 3 && this.gratitude >= rerollCost,
      gratitude: this.gratitude,
    });
  }

  private tryRerollChoice() {
    if (!this.activeChoiceKind) return;
    const cost = this.getRerollCost();
    const minRequired = this.activeChoiceKind === 'law' ? this.getLawCost() + cost : cost;
    if (this.gratitude < minRequired) return;

    this.gratitude -= cost;
    this.rerollCount++;
    soundEngine.playUiClick();
    haptics.trigger('tap');
    this.emitChoiceModal(this.activeChoiceKind);
    this.emitHud();
  }

  private applyLawChoice(lawId: LawId) {
    this.activeChoiceKind = null;
    if (this.passedLaws.includes(lawId)) {
      this.resumeUnlessHeld();
      return;
    }
    const cost = this.getLawCost();
    if (this.gratitude >= cost) this.gratitude -= cost;

    const law = LAWS_BY_ID[lawId];
    this.passedLaws.push(lawId);
    const eff = law.effects;

    if (eff.fixSpeedMult) this.fixSpeedMult *= eff.fixSpeedMult;
    if (eff.enemySlowPct) this.enemySlowPct = Math.min(0.45, this.enemySlowPct + eff.enemySlowPct);
    if (eff.fireRateMult) this.fireRateMult *= eff.fireRateMult;
    if (eff.moveSpeedMult) this.moveSpeedMult *= eff.moveSpeedMult;
    if (eff.dashShockwave) this.dashShockwave = true;
    if (eff.damageMult) this.damageMult *= eff.damageMult;
    if (eff.xpMult) this.xpMult *= eff.xpMult;
    if (eff.hpRegenPerSec) this.hpRegenPerSec += eff.hpRegenPerSec;
    if (eff.maxHpBonus) {
      this.maxHp += eff.maxHpBonus;
      this.hp = Math.min(this.maxHp, this.hp + eff.maxHpBonus);
    }
    if (eff.extraProjectiles) this.extraProjectiles += eff.extraProjectiles;
    if (eff.gratitudeMult) this.gratitudeMult *= eff.gratitudeMult;
    if (eff.allyDamageMult) this.allyDamageMult *= eff.allyDamageMult;

    this.addSolarpunkProgress(eff.solarpunkInstant, this.player.x, this.player.y, 650, false);
    this.score += SCORE_LAW;
    this.shieldSec = Math.max(this.shieldSec, 2.2);
    this.triggerPose('majorCast', 450);
    soundEngine.playLawPassed();
    haptics.trigger('law');

    this.safeShake(180, 0.006);
    this.showBanner(`${law.title[this.lang]}!`);
    const bark = GABRIEL_BARKS_LAW[this.passedLaws.length % GABRIEL_BARKS_LAW.length];
    this.showVignette(bark[this.lang]);
    this.spawnRing(this.player.x, this.player.y, 260, 0xfacc15, 540);
    this.spawnDebrisBurst(this.player.x, this.player.y, 0xfde047, 12, 200);
    this.checkWeaponEvolutions();
    this.resumeUnlessHeld();
    this.emitHud();
  }

  private openWeaponLevelUpModal() {
    soundEngine.playLevelUp();
    haptics.trigger('gratitude');

    if (this.autoUpgrade) {
      const candidates = this.getWeaponCandidates();
      const passiveCandidates = this.getPassiveCandidates();
      if (candidates.length + passiveCandidates.length === 0) {
        this.hp = Math.min(this.maxHp, this.hp + 25);
        this.gratitude += 12;
        this.gratitudeEarned += 12;
        this.spawnFloatingText(this.player.x, this.player.y - 32, '+25 HP  +12 ✦', '#fde047', 16);
        this.emitHud();
        return;
      }

      const ownedCount = this.ownedCount(this.weaponLevels);
      // Focus: the two highest-level weapons get priority so evolutions actually happen.
      const focus = new Set(
        (Object.entries(this.weaponLevels) as [WeaponId, number][])
          .filter(([, lv]) => lv > 0)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 2)
          .map(([id]) => id),
      );
      // Items that complete a focused weapon's evolution pairing are worth grabbing early.
      const wantedPassives = new Set(
        WEAPONS.filter((w) => focus.has(w.id) && w.evolution && !this.canEvolve(w.evolution)).map(
          (w) => w.evolution!.pairedPassive,
        ),
      );
      // Passives: worth a little less than levelling a weapon, so early damage isn't diluted.
      const bestPassive = passiveCandidates
        .map((c) => ({
          opt: c,
          score:
            (c.isNew ? 46 : 30) - c.nextLevel * 4 + (wantedPassives.has(c.passiveId) ? 70 : 0) + Math.random() * 18,
        }))
        .sort((a, b) => b.score - a.score)[0];
      const scored = candidates
        .map((c) => {
          let score = 0;
          if (c.willEvolve) score += 1000;
          // Fill to 3 weapons fast; the 4th slot is a late luxury, not a dilution.
          if (c.isNew && ownedCount < 3) score += 320;
          else if (c.isNew) score += 40;
          if (focus.has(c.weaponId)) score += 45;
          score += 60 - c.nextLevel * 8;
          return { opt: c, score: score + Math.random() * 12 };
        })
        .sort((a, b) => b.score - a.score);

      if (bestPassive && (!scored.length || bestPassive.score > scored[0].score)) {
        const pdef = PASSIVES_BY_ID[bestPassive.opt.passiveId];
        const lv = bestPassive.opt.nextLevel;
        const label = {
          pt: bestPassive.opt.isNew ? `NOVO ITEM: ${pdef.name.pt}!` : `${pdef.name.pt} → Nv. ${lv}`,
          en: bestPassive.opt.isNew ? `NEW ITEM: ${pdef.name.en}!` : `${pdef.name.en} → Lv. ${lv}`,
        };
        this.autoUpgradeToast = { weaponId: null, icon: pdef.icon, label };
        this.autoUpgradeToastMs = 2800;
        this.applyPassiveChoice(pdef.id);
        this.spawnFloatingText(this.player.x, this.player.y - 42, `${pdef.icon} ${label[this.lang]}`, '#fde047', 15);
        return;
      }

      const best = scored[0].opt;
      const def = WEAPONS_BY_ID[best.weaponId];
      const name = best.willEvolve && def.evolution ? def.evolution.name : def.name;
      const namePt = name.pt;
      const nameEn = name.en;
      const labelPt = best.willEvolve
        ? `★ ${namePt} (EVOLUÍDA!)`
        : best.isNew
          ? `NOVA ARMA: ${namePt}!`
          : `${namePt} → Nv. ${best.nextLevel}`;
      const labelEn = best.willEvolve
        ? `★ ${nameEn} (EVOLVED!)`
        : best.isNew
          ? `NEW WEAPON: ${nameEn}!`
          : `${nameEn} → Lv. ${best.nextLevel}`;

      this.autoUpgradeToast = {
        weaponId: best.weaponId,
        label: { pt: labelPt, en: labelEn },
      };
      this.autoUpgradeToastMs = 2800;
      this.applyWeaponChoice(best.weaponId);
      this.spawnFloatingText(
        this.player.x,
        this.player.y - 42,
        this.lang === 'pt' ? `⚡ ${labelPt}` : `⚡ ${labelEn}`,
        best.willEvolve ? '#fde047' : '#7dd3fc',
        15,
      );
      return;
    }

    this.activeChoiceKind = 'weapon';
    this.paused = true;
    this.emitChoiceModal('weapon');
  }

  private getWeaponCandidates(): WeaponChoiceOption[] {
    const candidates: WeaponChoiceOption[] = [];
    const slotsFull = this.ownedCount(this.weaponLevels) >= MAX_WEAPON_SLOTS;
    for (const w of WEAPONS) {
      const cur = this.weaponLevels[w.id] ?? 0;
      if (cur === 0 && slotsFull) continue;
      if (cur < w.maxLevel) {
        const nextLevel = cur + 1;
        const willEvolve = Boolean(
          w.evolution && nextLevel === w.maxLevel && this.canEvolve(w.evolution),
        );
        candidates.push({
          weaponId: w.id,
          nextLevel,
          isNew: cur === 0,
          willEvolve,
        });
      }
    }
    return candidates;
  }

  private ownedCount(levels: Partial<Record<string, number>>) {
    return Object.values(levels).filter((lv) => (lv ?? 0) > 0).length;
  }

  private getPassiveCandidates(): PassiveChoiceOption[] {
    const slotsFull = this.ownedCount(this.passiveLevels) >= MAX_PASSIVE_SLOTS;
    return PASSIVES.flatMap((p) => {
      const cur = this.passiveLevels[p.id] ?? 0;
      if ((cur === 0 && slotsFull) || cur >= p.maxLevel) return [];
      return [{ passiveId: p.id, nextLevel: cur + 1, isNew: cur === 0 }];
    });
  }

  private applyPassiveChoice(passiveId: PassiveId) {
    this.activeChoiceKind = null;
    const def = PASSIVES_BY_ID[passiveId];
    const cur = this.passiveLevels[passiveId] ?? 0;
    if (cur >= def.maxLevel) return;
    this.passiveLevels[passiveId] = cur + 1;
    this.checkWeaponEvolutions(); // a new passive can complete a Lv 5 weapon's pairing
    const step = PASSIVE_PER_LEVEL[passiveId];
    switch (passiveId) {
      case 'cafezinho':
        this.fireRateMult /= 1 - step;
        break;
      case 'bandeira':
        this.areaMult += step;
        break;
      case 'ima_feira':
        this.magnetMult += step;
        break;
      case 'espirito_mutirao':
        this.gratitudeMult += step;
        break;
      case 'havaianas':
        this.moveSpeedMult += step;
        break;
      case 'colete':
        this.armor += step;
        break;
    }
    this.spawnRing(this.player.x, this.player.y, 120, 0xfacc15, 360);
    haptics.trigger('tap');
    this.resumeUnlessHeld();
    this.emitHud();
  }

  private applyWeaponChoice(weaponId: WeaponId) {
    this.activeChoiceKind = null;
    const cur = this.weaponLevels[weaponId] ?? 0;
    const def = WEAPONS_BY_ID[weaponId];
    this.weaponLevels[weaponId] = Math.min(def.maxLevel, cur + 1);
    if (weaponId === 'dumont_blades') this.syncOrbitBlades();
    this.checkWeaponEvolutions();
    this.spawnRing(this.player.x, this.player.y, 120, 0x38bdf8, 360);
    haptics.trigger('tap');
    this.resumeUnlessHeld();
    this.emitHud();
  }

  /** Closing a pick/chest resumes play, except while the victory modal holds the world frozen. */
  private resumeUnlessHeld() {
    this.paused = this.victoryHold;
  }

  private syncOrbitBlades() {
    const lv = this.weaponLevels.dumont_blades ?? 0;
    const evolved = this.evolvedWeapons.has('dumont_blades');
    const desired = lv > 0 ? lv + 1 + this.extraProjectiles + (evolved ? 2 : 0) : 0;
    const key = evolved ? TEXTURE_KEYS.droneBladeGold : TEXTURE_KEYS.droneBlade;
    while (this.orbitBladeSprites.length < desired) {
      const blade = this.add.image(this.player.x, this.player.y, key).setScale(0.9).setDepth(24);
      this.orbitBladeSprites.push(blade);
    }
    // Runs every frame: only swap textures when the key actually changed (on evolution).
    this.orbitBladeSprites.forEach((s) => {
      if (s.texture.key !== key) s.setTexture(key);
    });
  }

  private showBanner(text: string) {
    this.bannerText = text;
    this.bannerTimerMs = 2800;
  }

  private showVignette(text: string) {
    this.vignetteText = text;
    this.vignetteTimerMs = 3800;
  }

  private addSolarpunkProgress(
    amount: number,
    cx: number,
    cy: number,
    bloomRadius: number,
    allowFinalUnlock: boolean,
  ) {
    const cap = allowFinalUnlock || this.reachedSolarpunk100 ? 100 : 90;
    const prev = this.solarpunkPct;
    // Never move backwards (a non-final gain used to clamp 98% down to the 90% pre-boss cap), and
    // beating the final boss always completes the mandate, however much % the run had banked.
    this.solarpunkPct = allowFinalUnlock ? 100 : Math.max(prev, Math.min(cap, prev + amount));
    this.updateAtmosphere(this.solarpunkPct);
    this.transformBuildingsNear(cx, cy, bloomRadius);

    const decal = this.add.circle(cx, cy, 40, 0x34d399, 0.22).setDepth(3);
    this.decals.push({ obj: decal, lifeMs: 12000, maxLifeMs: 12000 });

    // If player hits 90% before 6:30, trigger Final Boss early and advance index to 3 so Endless never duplicates it!
    if (
      !allowFinalUnlock &&
      prev < 90 &&
      this.solarpunkPct >= 90 &&
      this.nextBossStageIdx <= 2 &&
      this.bossGapElapsed() &&
      this.timeSurvivedSec >= BOSS_MIN_AT_SEC[2] &&
      !this.pendingBoss &&
      !this.enemies.some((e) => e.isBoss)
    ) {
      this.nextBossStageIdx = 3;
      this.queueTelegraphedBoss(BOSS_ROSTER[2]);
    }

    if (allowFinalUnlock && this.solarpunkPct >= 100 && !this.reachedSolarpunk100) {
      this.reachedSolarpunk100 = true;
      this.buildings.forEach((b) => this.transformBuilding(b));
      this.score += 3000;
      soundEngine.playLawPassed();
      haptics.trigger('law');
      this.cameras.main.flash(420, 250, 235, 130);

      if (!this.victoryOffered) {
        this.victoryOffered = true;
        this.victoryHold = true;
        this.paused = true;
        this.triggerPose('victory', 2800);
        soundEngine.stopMusic();
        gameBus.emit('modal:victory', this.buildRunSummary(true));
      }
    }
  }

  private transformDistrictBuildings(districtId: DistrictId) {
    for (const b of this.buildings) {
      if (b.transformed) continue;
      if (getDistrictIdForPos(b.x, b.y, HALF_WORLD) === districtId) {
        this.transformBuilding(b);
      }
    }
  }

  private spawnCivicHotspot(nearCenter: boolean, preferredDistrict?: DistrictId) {
    const def = Phaser.Utils.Array.GetRandom(CIVIC_PROBLEMS);
    const incomplete = DISTRICTS.filter((d) => !this.districtProgress[d.id].completed);
    let targetDistrictId: DistrictId = preferredDistrict ?? 'nw';

    if (!preferredDistrict) {
      const withoutActive = incomplete.filter(
        (d) => !this.hotspots.some((h) => h.districtId === d.id),
      );
      if (withoutActive.length > 0) {
        targetDistrictId = Phaser.Utils.Array.GetRandom(withoutActive).id;
      } else if (incomplete.length > 0) {
        targetDistrictId = Phaser.Utils.Array.GetRandom(incomplete).id;
      } else {
        targetDistrictId = Phaser.Utils.Array.GetRandom(DISTRICTS).id;
      }
    }

    const dDef = DISTRICTS_BY_ID[targetDistrictId];
    let x = HALF_WORLD;
    let y = HALF_WORLD;

    for (let attempt = 0; attempt < 28; attempt++) {
      if (nearCenter && targetDistrictId === 'nw') {
        x = Phaser.Math.Between(HALF_WORLD - 320, HALF_WORLD - 170);
        y = Phaser.Math.Between(HALF_WORLD - 310, HALF_WORLD - 160);
      } else {
        x = Phaser.Math.Between(Math.round(dDef.minNx * WORLD_SIZE), Math.round(dDef.maxNx * WORLD_SIZE));
        y = Phaser.Math.Between(Math.round(dDef.minNy * WORLD_SIZE), Math.round(dDef.maxNy * WORLD_SIZE));
      }

      const tooCloseToBuilding = this.buildings.some((b) => Math.hypot(b.x - x, b.y - y) < 118);
      const tooCloseToHotspot = this.hotspots.some((h) => Math.hypot(h.x - x, h.y - y) < 230);
      const tooCloseToCenter = Math.hypot(x - HALF_WORLD, y - HALF_WORLD) < 185;
      if (!tooCloseToBuilding && !tooCloseToHotspot && !tooCloseToCenter) break;
    }

    const ring = this.add.graphics().setDepth(7);
    const beacon = this.add.image(x, y, def.beaconKey).setScale(0.76).setDepth(8);
    const label = this.add
      .text(x, y - 54, hotspotLabelText(dDef, def, this.lang), {
        fontFamily: 'Fredoka, system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#0d261e',
        backgroundColor: '#fffaf0',
        padding: { x: 8, y: 4 },
      })
      .setResolution(2)
      .setOrigin(0.5)
      .setDepth(65);

    this.hotspots.push({
      id: this.nextId++,
      districtId: targetDistrictId,
      def,
      x,
      y,
      radius: 76,
      progress: 0,
      contestedSpawned: false,
      stunMs: 0,
      beacon,
      ring,
      label,
      pulsePhase: Phaser.Math.FloatBetween(0, Math.PI * 2),
    });
  }

  private queueTelegraphedBoss(bossDef: BossStageDef) {
    if (this.pendingBoss) return;
    const cam = this.cameras.main;
    const visW = cam.width / cam.zoom;
    const visH = cam.height / cam.zoom;
    const dist = Math.min(visW, visH) * 0.34;
    const ang = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const x = Phaser.Math.Clamp(this.player.x + Math.cos(ang) * dist, 180, WORLD_SIZE - 180);
    const y = Phaser.Math.Clamp(this.player.y + Math.sin(ang) * dist, 180, WORLD_SIZE - 180);

    const gfx = this.add.graphics().setDepth(70);
    this.pendingBoss = { def: bossDef, x, y, timerMs: BOSS_TELEGRAPH_MS, gfx };
    track('boss_spawn', { boss: bossDef.name.en, t: Math.round(this.timeSurvivedSec), districts: this.completedDistrictCount(), map: 1 });
    soundEngine.playBossWarning();
    haptics.trigger('boss');
    this.safeShake(220, 0.008);
    this.showBanner(`${bossDef.name[this.lang]}!`);
  }

  private spawnBossAt(bossDef: BossStageDef, x: number, y: number) {
    const def = ENEMIES.boss_baron;
    const baseScale = 0.46;
    const shadow = this.add.image(x, y + 38, TEXTURE_KEYS.shadowOval).setScale(1.85).setDepth(5);
    const sprite = this.add
      .sprite(x, y, def.textureKey, 0)
      .setScale(baseScale)
      .setOrigin(0.5, 0.78)
      .setDepth(10 + y / 400);
    sprite.play('enemy_boss_walk');

    const maxHp = Math.round(bossDef.baseHp * (1 + (this.endlessMode ? this.timeSurvivedSec / 240 : 0)));

    this.enemies.push({
      id: this.nextId++,
      kind: 'boss_baron',
      sprite,
      shadow,
      baseScale,
      hp: maxHp,
      maxHp,
      speed: def.baseSpeed * 1.15,
      damage: 22 + bossDef.stage * 4,
      radius: def.radius + 4,
      shootTimer: 1600,
      shootAnimTimerMs: 0,
      flashTimer: 0,
      vxKnock: 0,
      vyKnock: 0,
      wobbleSeed: 0,
      isBoss: true,
      isElite: false,
      bossDef,
      bossPatternIdx: 0,
      bossChargeTimer: 0,
      bossChargeVx: 0,
      bossChargeVy: 0,
      exposedSec: 0,
      rootedMs: 0,
      shieldedMs: 0,
      pulseTimerMs: 0,
      baseTint: null,
      windupMs: 0,
      lungeCdMs: 0,
      pendingDmg: 0,
      dmgPopTimerMs: 0,
    });

    // Temporary arena lock around the encounter: 15 s with a visible countdown, never re-locking within 45 s.
    if (!this.bossArenaLock && this.timeSurvivedSec - this.lastArenaLockEndedAtSec >= ARENA_LOCK_COOLDOWN_SEC) {
      const cx = Phaser.Math.Clamp((this.player.x + x) / 2, 460, WORLD_SIZE - 460);
      const cy = Phaser.Math.Clamp((this.player.y + y) / 2, 460, WORLD_SIZE - 460);
      const radius = 420;
      const label = this.add
        .text(cx, cy - radius - 6, '', {
          fontFamily: 'Lilita One, Fredoka, system-ui, sans-serif',
          fontSize: '30px',
          color: '#fde047',
          stroke: '#7f1d1d',
          strokeThickness: 7,
        })
        .setOrigin(0.5, 1)
        .setDepth(90); // above the lighting tint (86) so the countdown never dims
      this.bossArenaLock = { cx, cy, radius, timerMs: ARENA_LOCK_MS, gfx: this.add.graphics().setDepth(68), label };
    }

    this.spawnRing(x, y, 160, 0xef4444, 420);
    this.spawnDebrisBurst(x, y, 0xfacc15, 12, 180);
  }

  private spawnEnemy(kind: EnemyKind, isElite = false, customPos?: { x: number; y: number }) {
    const def = ENEMIES[kind];
    const cam = this.cameras.main;
    const visMax = Math.max(cam.width / cam.zoom, cam.height / cam.zoom);
    const spawnDist = visMax * 0.56 + 75;
    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
    const x = customPos
      ? Phaser.Math.Clamp(customPos.x, 70, WORLD_SIZE - 70)
      : Phaser.Math.Clamp(this.player.x + Math.cos(angle) * spawnDist, 70, WORLD_SIZE - 70);
    const y = customPos
      ? Phaser.Math.Clamp(customPos.y, 70, WORLD_SIZE - 70)
      : Phaser.Math.Clamp(this.player.y + Math.sin(angle) * spawnDist, 70, WORLD_SIZE - 70);

    const minutes = this.threatSec / 60;
    // Quadratic enemy HP scaling matches multiplicative player power!
    const hpScale = (1 + 0.24 * minutes + 0.055 * minutes * minutes) * (isElite ? 3.8 : 1);
    const speedScale = 1 + Math.min(0.45, minutes * 0.055);
    const slowMult = 1 - this.enemySlowPct;

    const scaleMap: Record<EnemyKind, number> = {
      lobbyist: 0.27,
      mercenary: 0.29,
      disinfo_bot: 0.24,
      influencer: 0.27,
      enforcer: 0.31,
      boss_baron: 0.46,
    };
    const animMap: Record<EnemyKind, string> = {
      lobbyist: 'enemy_lobbyist_run',
      mercenary: 'enemy_mercenary_run',
      disinfo_bot: 'enemy_bot_hover',
      influencer: 'enemy_influencer_run',
      enforcer: 'enemy_enforcer_run',
      boss_baron: 'enemy_boss_walk',
    };
    const baseScale = scaleMap[kind] * (isElite ? 1.32 : 1);
    // Phase-pack enemies fall back to a tinted lobbyist/mercenary until their own sheet ships.
    let textureKey = def.textureKey;
    let animKey = animMap[kind];
    let baseTint: number | null = null;
    if (!this.textures.exists(textureKey) || !this.anims.exists(animKey)) {
      const fallback = kind === 'enforcer' ? 'mercenary' : 'lobbyist';
      textureKey = ENEMIES[fallback].textureKey;
      animKey = animMap[fallback];
      baseTint = kind === 'enforcer' ? 0x93c5fd : 0xe9a8ff;
    }

    const shadow = this.add
      .image(x, y + 20, TEXTURE_KEYS.shadowOval)
      .setScale(isElite ? 1.0 : 0.72)
      .setDepth(5);
    const sprite = this.add
      .sprite(x, y, textureKey, 0)
      .setScale(baseScale)
      .setOrigin(0.5, 0.78)
      .setDepth(10 + y / 400);
    sprite.play(animKey);

    if (isElite) {
      sprite.setTint(0xfde047);
    } else if (baseTint !== null) {
      sprite.setTint(baseTint);
    }

    const maxHp = Math.round(def.baseHp * hpScale);

    this.enemies.push({
      id: this.nextId++,
      kind,
      sprite,
      shadow,
      baseScale,
      hp: maxHp,
      maxHp,
      speed: def.baseSpeed * speedScale * slowMult * (isElite ? 1.08 : 1),
      damage: Math.round(def.contactDamage * (this.threatSec < 45 ? 0.72 : 1) * (1 + minutes * 0.14) * (isElite ? 1.35 : 1)),
      radius: (def.radius + 4) * (isElite ? 1.25 : 1),
      shootTimer: def.shootCooldownMs ? Phaser.Math.Between(900, def.shootCooldownMs) : 99999,
      shootAnimTimerMs: 0,
      flashTimer: 0,
      vxKnock: 0,
      vyKnock: 0,
      wobbleSeed: Phaser.Math.FloatBetween(0, Math.PI * 2),
      isBoss: false,
      isElite,
      bossPatternIdx: 0,
      bossChargeTimer: 0,
      bossChargeVx: 0,
      bossChargeVy: 0,
      exposedSec: 0,
      rootedMs: 0,
      shieldedMs: 0,
      pulseTimerMs: Phaser.Math.Between(800, 1800),
      baseTint,
      windupMs: 0,
      lungeCdMs: Phaser.Math.Between(1500, 4000),
      pendingDmg: 0,
      dmgPopTimerMs: 0,
    });
  }

  private spawnPickup(x: number, y: number, kind: 'xp' | 'gratitude' | 'chest', value: number) {
    let sprite: Phaser.GameObjects.Image;
    if (kind === 'chest') {
      const hasArt = this.textures.exists(CHEST_TEXTURE_KEY);
      sprite = this.add
        .image(x, y, hasArt ? CHEST_TEXTURE_KEY : TEXTURE_KEYS.gratitudeStar)
        .setDepth(9);
      if (!hasArt) sprite.setTint(0xf59e0b);
      sprite.setData('chestBase', hasArt ? 96 / Math.max(sprite.width, 1) : 2.2);
      this.spawnRing(x, y, 90, 0xfacc15, 600);
    } else {
      sprite = this.add
        .image(x, y, kind === 'gratitude' ? TEXTURE_KEYS.gratitudeStar : TEXTURE_KEYS.xpOrb)
        .setScale(kind === 'gratitude' ? 0.95 : 0.85)
        .setDepth(9);
    }
    this.pickups.push({
      sprite,
      kind,
      value,
      // Chests never expire: they are the build payoff for beating a boss.
      lifeMs: kind === 'chest' ? Number.POSITIVE_INFINITY : kind === 'gratitude' ? 30000 : 24000,
      bobPhase: Phaser.Math.FloatBetween(0, Math.PI * 2),
    });
  }

  private spawnDebrisBurst(x: number, y: number, color: number, count: number, speed: number) {
    if (this.debris.length > 90) return;
    for (let i = 0; i < count; i++) {
      const ang = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const spd = Phaser.Math.FloatBetween(speed * 0.45, speed);
      const sz = Phaser.Math.Between(4, 8);
      const obj =
        i % 2 === 0
          ? this.add.rectangle(x, y, sz, sz * 0.75, color).setDepth(30)
          : this.add.circle(x, y, sz * 0.48, color).setDepth(30);
      this.debris.push({
        obj,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: Phaser.Math.FloatBetween(110, 210),
        z: 4,
        rotSpeed: Phaser.Math.FloatBetween(-10, 10),
        lifeMs: Phaser.Math.Between(300, 520),
        maxLifeMs: 520,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, msg: string, color: string, size = 15) {
    if (this.floatingTexts.length > 30) return;
    const pooled = this.floatingTextPool.pop();
    const text = pooled
      ? pooled.setPosition(x, y).setColor(color).setFontSize(size).setText(msg).setAlpha(1).setVisible(true)
      : this.add
          .text(x, y, msg, {
            fontFamily: 'Lilita One, Fredoka, system-ui, sans-serif',
            fontSize: `${size}px`,
            fontStyle: '900',
            color,
            stroke: '#051410',
            strokeThickness: 4,
          })
          .setOrigin(0.5)
          .setDepth(75);
    this.floatingTexts.push({ text, vy: -52, lifeMs: 740, maxLifeMs: 740 });
  }

  private spawnRing(x: number, y: number, maxRadius: number, color: number, durationMs: number) {
    const gfx = this.ringGfxPool.pop()?.setVisible(true) ?? this.add.graphics().setDepth(32);
    this.rings.push({ gfx, x, y, maxRadius, color, lifeMs: durationMs, maxLifeMs: durationMs });
  }

  private spawnLightningBolt(x1: number, y1: number, x2: number, y2: number) {
    const gfx = this.add.graphics().setDepth(36);
    gfx.lineStyle(3.5, 0xfde047, 0.95);
    const midX = (x1 + x2) / 2 + Phaser.Math.Between(-16, 16);
    const midY = (y1 + y2) / 2 + Phaser.Math.Between(-16, 16);
    gfx.beginPath();
    gfx.moveTo(x1, y1);
    gfx.lineTo(midX, midY);
    gfx.lineTo(x2, y2);
    gfx.strokePath();
    this.lightningLines.push({ gfx, lifeMs: 140, maxLifeMs: 140 });
  }

  private damageProp(prop: DestructibleProp, index: number, dmg: number) {
    prop.hp -= dmg;
    prop.flashTimer = 85;
    prop.sprite.setTintFill(0xffffff);
    prop.sprite.setScale(0.6, 0.48);
    this.spawnDebrisBurst(prop.x, prop.y - 6, 0xef4444, 4, 110);

    if (prop.hp <= 0) {
      const px = prop.x;
      const py = prop.y;
      prop.sprite.destroy();
      prop.shadow.destroy();
      this.props.splice(index, 1);

      soundEngine.playShatter();
      haptics.trigger('shatter');
      this.triggerHitStop(24);
      this.safeShake(120, 0.005);
      this.spawnDebrisBurst(px, py, 0x94a3b8, 8, 200);
      this.spawnDebrisBurst(px, py, 0xef4444, 5, 175);
      this.spawnRing(px, py, 56, 0xfacc15, 250);
      this.spawnPickup(px - 10, py, 'xp', 16);
      this.spawnPickup(px + 10, py, 'gratitude', 3);
      this.score += 65;
      this.spawnFloatingText(px, py - 20, '+3 ✦', '#fde047', 16);
    }
  }

  private triggerShockwave(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    knockback: number,
    color: number,
    heavyFeel: boolean,
  ) {
    this.spawnRing(cx, cy, radius, color, 340);
    soundEngine.playExplosion();
    // Juice hygiene: only heavy player explosions trigger shake/crit haptic, not every minor ally flash!
    if (heavyFeel) {
      haptics.trigger('crit');
      this.safeShake(110, 0.0045);
    }

    const scorch = this.add.circle(cx, cy, radius * 0.4, color, 0.14).setDepth(3);
    this.decals.push({ obj: scorch, lifeMs: 5500, maxLifeMs: 5500 });

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dx = e.sprite.x - cx;
      const dy = e.sprite.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + e.radius) {
        const nx = dist > 0.1 ? dx / dist : 1;
        const ny = dist > 0.1 ? dy / dist : 0;
        // Bosses have 95% knockback resistance!
        const kbResist = e.isBoss ? 0.05 : e.isElite ? 0.35 : 1;
        e.vxKnock += nx * knockback * kbResist;
        e.vyKnock += ny * knockback * kbResist;
        this.damageEnemy(e, i, damage);
      }
    }

    for (let pi = this.props.length - 1; pi >= 0; pi--) {
      const prop = this.props[pi];
      if (Math.hypot(prop.x - cx, prop.y - cy) <= radius + prop.radius) {
        this.damageProp(prop, pi, damage);
      }
    }
  }

  /** Tint an enemy rests at between hit flashes (elite > shielded > exposed > placeholder). */
  private applyEnemyRestTint(e: EnemyEntity) {
    if (e.isElite) e.sprite.setTint(0xfde047);
    else if (e.shieldedMs > 0) e.sprite.setTint(0xc084fc);
    else if (e.exposedSec > 0) e.sprite.setTint(0x7dd3fc);
    else if (e.baseTint !== null) e.sprite.setTint(e.baseTint);
    else e.sprite.clearTint();
  }

  private damageEnemy(enemy: EnemyEntity, index: number, rawDamage: number) {
    const exposedMult = enemy.exposedSec > 0 ? 1.3 : 1;
    const shieldMult = enemy.shieldedMs > 0 ? 0.6 : 1;
    const dmg = Math.max(1, Math.round(rawDamage * exposedMult * shieldMult));
    this.damageBySource[this.dmgSource] = (this.damageBySource[this.dmgSource] ?? 0) + Math.min(dmg, Math.max(0, enemy.hp));
    enemy.hp -= dmg;
    enemy.flashTimer = 90;
    enemy.sprite.setTintFill(0xffffff);
    enemy.sprite.setScale(enemy.baseScale * 1.2, enemy.baseScale * 0.82);
    soundEngine.playHit();

    if (dmg >= 60 || enemy.isBoss) {
      haptics.trigger('crit');
    } else {
      haptics.trigger('hit');
    }

    // Merge damage numbers per enemy over a 220ms window so dense swarms stay crisp!
    enemy.pendingDmg += dmg;
    if (enemy.dmgPopTimerMs <= 0) {
      enemy.dmgPopTimerMs = 220;
    }

    if (enemy.hp <= 0) {
      const ex = enemy.sprite.x;
      const ey = enemy.sprite.y;
      const def = ENEMIES[enemy.kind];
      const totalPop = enemy.pendingDmg;
      enemy.sprite.destroy();
      enemy.shadow.destroy();
      this.enemies.splice(index, 1);

      if (totalPop >= 45 || enemy.isBoss || enemy.isElite) {
        this.spawnFloatingText(ex, ey - enemy.radius - 12, `${totalPop}!`, '#fde047', enemy.isBoss ? 20 : 15);
      }

      this.enemiesDefeated++;
      this.score += enemy.isBoss ? SCORE_BOSS : Math.round(def.scoreValue * SCORE_KILL_MULT * (enemy.isElite ? 4 : 1));
      soundEngine.playEnemyDefeat();

      const debrisColor =
        enemy.kind === 'lobbyist'
          ? 0x475569
          : enemy.kind === 'mercenary'
            ? 0xef4444
            : enemy.kind === 'disinfo_bot'
              ? 0xc084fc
              : 0xfacc15;
      this.spawnDebrisBurst(ex, ey, debrisColor, enemy.isBoss ? 24 : enemy.isElite ? 12 : 6, enemy.isBoss ? 270 : 155);
      this.spawnRing(ex, ey, enemy.isBoss ? 210 : enemy.isElite ? 90 : 34, debrisColor, 260);
      this.spawnPickup(ex, ey, 'xp', def.xpValue * (enemy.isElite ? 3 : 1));

      if (enemy.isElite) {
        // Elite drops a juicy +10 Gratitude chest!
        this.spawnPickup(ex + 14, ey, 'gratitude', 5);
        this.spawnPickup(ex - 14, ey, 'gratitude', 5);
        this.spawnFloatingText(ex, ey - 30, 'ELITE +10 ✦!', '#fde047', 17);
        soundEngine.playGratitudeBurst();
      }

      if (enemy.isBoss) {
        this.triggerHitStop(48);
        this.safeShake(280, 0.011);
        haptics.trigger('law');
        this.endArenaLock(true);
        this.lastBossDefeatedAtSec = this.timeSurvivedSec;
        this.bossesDefeated++;

        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          this.spawnPickup(ex + Math.cos(a) * 38, ey + Math.sin(a) * 38, 'gratitude', 6);
        }
        this.spawnPickup(ex, ey, 'chest', 3);
        this.advancePhase();

        const isFinal = Boolean(enemy.bossDef?.isFinalBoss);
        this.triggerPose('victory', 750);
        const bark = Phaser.Utils.Array.GetRandom(GABRIEL_BARKS_BOSS);
        this.showVignette(bark[this.lang]);
        this.addSolarpunkProgress(isFinal ? 15 : 8, ex, ey, 540, isFinal);
        if (!isFinal) {
          this.showBanner(
            this.lang === 'pt'
              ? `${enemy.bossDef?.name.pt ?? 'CHEFE'} DERROTADO! +36 ✦`
              : `${enemy.bossDef?.name.en ?? 'BOSS'} DEFEATED! +36 ✦`,
          );
          soundEngine.playGratitudeBurst();
        }
      }
    }
  }

  private damagePlayer(amount: number, sourcePt: string, sourceEn: string) {
    if (this.invulnMs > 0 || this.shieldSec > 0) return;
    amount = Math.max(1, amount - this.armor);
    this.hp = Math.max(0, this.hp - amount);
    this.lastDamageSourcePt = sourcePt;
    this.lastDamageSourceEn = sourceEn;
    this.invulnMs = 700;
    this.triggerHitStop(30);
    soundEngine.playPlayerHurt();
    haptics.trigger('hurt');
    this.safeShake(180, 0.009);
    this.player.setScale(this.playerBaseScale * 1.26, this.playerBaseScale * 0.76);
    this.spawnFloatingText(this.player.x, this.player.y - 34, `-${amount}`, '#f87171', 18);

    // Being hit while fixing a Civic Hotspot pauses it briefly; progress never goes backwards from hits
    // (the old -18% per hit made late-game fixes impossible under constant fire).
    for (const h of this.hotspots) {
      if (Math.hypot(this.player.x - h.x, this.player.y - h.y) <= h.radius) {
        h.stunMs = HOTSPOT_HIT_PAUSE_MS;
      }
    }

    if (this.hp <= 0) {
      if (this.reviveToken === 'ready') {
        this.revivedByThePeople();
      } else {
        if (this.endlessMode) track('overtime_end', { survived: false, bank: this.overtimeBank });
        // Dying in overtime still ends a cleared mandate: it's a victory run.
        this.finalizeRun(this.endlessMode);
      }
    }
  }

  /** Auto-revive paid for by deeds: the liberated districts carry Gabriel back up. */
  private revivedByThePeople() {
    this.reviveToken = 'used';
    track('revive', { t: Math.round(this.timeSurvivedSec), cause: this.lastDamageSourceEn });
    this.hp = Math.round(this.maxHp * 0.75);
    this.shieldSec = 3.5;
    this.invulnMs = 1500;
    this.triggerHitStop(120);
    this.safeShake(320, 0.012);
    this.spawnRing(this.player.x, this.player.y, 320, 0xfde047, 700);
    this.triggerPose('victory', 1100);
    soundEngine.playLawPassed();
    haptics.trigger('law');

    // Clear surrounding bullets & push back nearby threats
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      if (this.projectiles[i].fromEnemy) {
        this.projectiles[i].sprite.destroy();
        this.projectiles.splice(i, 1);
      }
    }
    this.triggerShockwave(this.player.x, this.player.y, 260, 80, 360, 0x34d399, false);
    this.showBanner(
      this.lang === 'pt' ? 'O POVO TE LEVANTA! A luta segue!' : 'THE PEOPLE LIFT YOU UP! Fight on!',
    );
    this.emitHud();
  }

  private buildRunSummary(isVictoryEnd: boolean): RunSummary {
    const metaGratitudeAwarded = Math.max(5, Math.floor(this.gratitudeEarned * 0.1));
    const totalDmg = Math.max(1, Object.values(this.damageBySource).reduce((a, b) => a + (b ?? 0), 0));
    const arsenal: ArsenalEntry[] = (Object.entries(this.weaponLevels) as [WeaponId, number][])
      .filter(([, lv]) => lv > 0)
      .map(([weaponId, level]) => {
        const damage = Math.round(this.damageBySource[weaponId] ?? 0);
        return { weaponId, level, evolved: this.evolvedWeapons.has(weaponId), damage, pct: Math.round((damage / totalDmg) * 100) };
      })
      .sort((a, b) => b.damage - a.damage);
    return {
      arsenal,
      allyDamagePct: Math.round(((this.damageBySource.ally ?? 0) / totalDmg) * 100),
      overtimeBank: this.overtimeBank,
      score: Math.round(this.score),
      timeSurvivedSec: this.timeSurvivedSec,
      solarpunkPct: this.solarpunkPct,
      lawsPassed: [...this.passedLaws],
      problemsFixed: this.problemsFixed,
      enemiesDefeated: this.enemiesDefeated,
      gratitudeEarned: this.gratitudeEarned,
      metaGratitudeAwarded,
      reachedSolarpunk100: this.reachedSolarpunk100,
      isVictoryEnd,
      causeOfDeathPt: this.lastDamageSourcePt,
      causeOfDeathEn: this.lastDamageSourceEn,
      citySlug: this.citySlug,
      cityName: this.cityName,
    };
  }

  private finalizeRun(isVictoryEnd: boolean) {
    this.running = false;
    this.victoryHold = false;
    this.paused = false;
    this.joyPointerId = null;
    this.joyGfx.clear();
    soundEngine.stopMusic();

    const summary = this.buildRunSummary(isVictoryEnd);
    track('arsenal', {
      t: Math.round(this.timeSurvivedSec),
      victory: isVictoryEnd,
      ...Object.fromEntries(summary.arsenal.map((a) => [a.weaponId, a.pct])),
      ally: summary.allyDamagePct,
    });
    this.emitHud();
    gameBus.emit('run:gameover', summary);
  }

  update(_time: number, delta: number) {
    const dtMs = Math.min(delta, 50);
    const dtSec = dtMs / 1000;

    for (const p of this.petals) {
      p.swayPhase += dtSec * 2.2;
      p.sprite.x += (p.vx + Math.sin(p.swayPhase) * 14) * dtSec;
      p.sprite.y += p.vy * dtSec;
      p.sprite.rotation += p.rotSpeed * dtSec;
      if (p.sprite.y > WORLD_SIZE - 40) p.sprite.y = 40;
      if (p.sprite.x > WORLD_SIZE - 40) p.sprite.x = 40;
    }

    if (!this.running || this.paused) return;

    if (this.hitStopMs > 0) {
      this.hitStopMs = Math.max(0, this.hitStopMs - dtMs);
      return;
    }

    this.timeSurvivedSec += dtSec;
    this.advanceThreat(dtSec);
    this.score += dtSec * 4;

    if (this.shieldSec > 0) this.shieldSec = Math.max(0, this.shieldSec - dtSec);
    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - dtMs);
    if (this.dashCooldownLeftMs > 0) this.dashCooldownLeftMs = Math.max(0, this.dashCooldownLeftMs - dtMs);
    if (this.mutiraoCooldownLeftMs > 0) this.mutiraoCooldownLeftMs = Math.max(0, this.mutiraoCooldownLeftMs - dtMs);
    if (this.bannerTimerMs > 0) {
      this.bannerTimerMs -= dtMs;
      if (this.bannerTimerMs <= 0) this.bannerText = null;
    }
    if (this.vignetteTimerMs > 0) {
      this.vignetteTimerMs -= dtMs;
      if (this.vignetteTimerMs <= 0) this.vignetteText = null;
    }
    if (this.autoUpgradeToastMs > 0) {
      this.autoUpgradeToastMs -= dtMs;
      if (this.autoUpgradeToastMs <= 0) this.autoUpgradeToast = null;
    }

    if (this.hpRegenPerSec > 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + this.hpRegenPerSec * dtSec);
    }

    this.updatePlayerMovement(dtSec, dtMs);
    this.updateBuildingOcclusion();
    this.updatePlayerAuraAndPointer();
    this.updateBossTelegraphAndLock(dtMs);
    this.updateSpawners(dtMs);
    this.updateWeapons(dtMs, dtSec);
    this.updateAllies(dtMs, dtSec);
    this.dmgSource = 'other';
    this.updateEnemies(dtMs, dtSec);
    this.updateProjectiles(dtMs, dtSec);
    this.dmgSource = 'other';
    this.updateHotspots(dtSec);
    this.updatePickups(dtMs, dtSec);
    this.updateVisualEffects(dtMs, dtSec);

    this.hudEmitTimerMs += dtMs;
    if (this.hudEmitTimerMs >= 95) {
      this.hudEmitTimerMs = 0;
      this.emitHud();
    }
  }

  private updatePlayerMovement(dtSec: number, dtMs: number) {
    let mx = this.joyVecX;
    let my = this.joyVecY;

    if (this.cursors && this.wasd) {
      let kx = 0;
      let ky = 0;
      if (this.cursors.left.isDown || this.wasd.A.isDown) kx -= 1;
      if (this.cursors.right.isDown || this.wasd.D.isDown) kx += 1;
      if (this.cursors.up.isDown || this.wasd.W.isDown) ky -= 1;
      if (this.cursors.down.isDown || this.wasd.S.isDown) ky += 1;
      if (kx !== 0 || ky !== 0) {
        const len = Math.hypot(kx, ky);
        mx = kx / len;
        my = ky / len;
      }
    }

    if (Math.hypot(mx, my) > 0.1) {
      const len = Math.hypot(mx, my);
      this.lastMoveX = mx / len;
      this.lastMoveY = my / len;
    }

    const maxSpeed = 225 * this.moveSpeedMult;

    if (this.dashTimerMs > 0) {
      this.dashTimerMs = Math.max(0, this.dashTimerMs - dtMs);
      this.playerVx = this.dashDirX * maxSpeed * 2.75;
      this.playerVy = this.dashDirY * maxSpeed * 2.75;

      this.dashGhostTimerMs -= dtMs;
      if (this.dashGhostTimerMs <= 0) {
        this.dashGhostTimerMs = 45;
        const cos = this.cosmeticDef;
        const ghost = this.add
          .image(this.player.x, this.player.y, TEXTURE_KEYS.player, 6)
          .setOrigin(0.5, 0.78)
          .setScale(this.player.scaleX, this.player.scaleY)
          .setFlipX(this.player.flipX)
          .setTint(cos.trailColor)
          .setAlpha(0.52)
          .setDepth(this.player.depth - 0.1);
        this.ghosts.push({ sprite: ghost, lifeMs: 210, maxLifeMs: 210 });
      }
    } else {
      const targetVx = mx * maxSpeed;
      const targetVy = my * maxSpeed;
      const accel = Math.hypot(mx, my) > 0.05 ? 14 : 11;
      const blend = 1 - Math.exp(-accel * dtSec);
      this.playerVx = Phaser.Math.Linear(this.playerVx, targetVx, blend);
      this.playerVy = Phaser.Math.Linear(this.playerVy, targetVy, blend);
    }

    this.player.x = Phaser.Math.Clamp(this.player.x + this.playerVx * dtSec, 56, WORLD_SIZE - 56);
    this.player.y = Phaser.Math.Clamp(this.player.y + this.playerVy * dtSec, 56, WORLD_SIZE - 56);

    // Boss arena soft fence clamp
    if (this.bossArenaLock) {
      const dx = this.player.x - this.bossArenaLock.cx;
      const dy = this.player.y - this.bossArenaLock.cy;
      const d = Math.hypot(dx, dy);
      if (d > this.bossArenaLock.radius - 16) {
        this.player.x = this.bossArenaLock.cx + (dx / d) * (this.bossArenaLock.radius - 16);
        this.player.y = this.bossArenaLock.cy + (dy / d) * (this.bossArenaLock.radius - 16);
      }
    }

    for (const b of this.buildings) {
      const dx = this.player.x - b.x;
      const dy = this.player.y - b.y;
      const dist = Math.hypot(dx, dy);
      const minDist = 66;
      if (dist > 0 && dist < minDist) {
        const push = minDist - dist;
        this.player.x += (dx / dist) * push;
        this.player.y += (dy / dist) * push;
      }
    }

    for (let pi = this.props.length - 1; pi >= 0; pi--) {
      const p = this.props[pi];
      if (p.flashTimer > 0) {
        p.flashTimer -= dtMs;
        if (p.flashTimer <= 0) {
          p.sprite.clearTint();
          p.sprite.setScale(0.54);
        }
      }
      const dx = this.player.x - p.x;
      const dy = this.player.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < p.radius + 18) {
        if (this.dashTimerMs > 0) {
          this.damageProp(p, pi, 999);
        } else if (dist > 0.1) {
          const push = p.radius + 18 - dist;
          this.player.x += (dx / dist) * push;
          this.player.y += (dy / dist) * push;
        }
      }
    }

    if (this.playerCastPoseMs > 0) this.playerCastPoseMs = Math.max(0, this.playerCastPoseMs - dtMs);
    if (this.playerMajorCastMs > 0) this.playerMajorCastMs = Math.max(0, this.playerMajorCastMs - dtMs);
    if (this.playerVictoryPoseMs > 0) this.playerVictoryPoseMs = Math.max(0, this.playerVictoryPoseMs - dtMs);

    const speedMag = Math.hypot(this.playerVx, this.playerVy);
    const runningNorth = speedMag > 26 && this.playerVy < -35 && Math.abs(this.playerVy) > Math.abs(this.playerVx) * 0.75;

    if (Math.abs(this.playerVx) > 20) {
      this.player.setFlipX(this.playerVx < 0);
    }

    // Multi-pose Gabriel animation state machine!
    let targetAnim = 'gabriel_idle';
    if (this.dashTimerMs > 0) {
      targetAnim = 'gabriel_dash';
      if (Math.abs(this.dashDirX) > 0.15) this.player.setFlipX(this.dashDirX < 0);
    } else if (this.playerVictoryPoseMs > 0 && speedMag <= POSE_RUN_OVERRIDE_SPEED.victory) {
      targetAnim = 'gabriel_victory';
    } else if (this.playerMajorCastMs > 0 && speedMag <= POSE_RUN_OVERRIDE_SPEED.majorCast) {
      targetAnim = 'gabriel_cast';
    } else if (speedMag > 24) {
      targetAnim = runningNorth ? 'gabriel_run_up' : 'gabriel_run_side';
    } else if (this.playerCastPoseMs > 0) {
      targetAnim = 'gabriel_cast';
    }

    if (this.player.anims.currentAnim?.key !== targetAnim) {
      this.player.play(targetAnim, true);
    }

    if (speedMag > 24) {
      this.stridePhase += dtSec * 15;
      this.footstepDustTimerMs -= dtMs;
      if (this.footstepDustTimerMs <= 0) {
        this.footstepDustTimerMs = 150;
        const puff = this.add.circle(this.player.x, this.player.y + 16, 4.5, 0xd1fae5, 0.38).setDepth(4);
        this.decals.push({ obj: puff, lifeMs: 280, maxLifeMs: 280 });
      }
    }

    const strideBob = speedMag > 24 ? Math.sin(this.stridePhase) * 0.032 : Math.sin(this.timeSurvivedSec * 3.4) * 0.014;
    this.player.scaleX = Phaser.Math.Linear(this.player.scaleX, this.playerBaseScale * (1 - strideBob), 0.22);
    this.player.scaleY = Phaser.Math.Linear(this.player.scaleY, this.playerBaseScale * (1 + strideBob), 0.22);
    this.player.rotation = speedMag > 24 && this.dashTimerMs <= 0 ? Math.sin(this.stridePhase) * 0.035 : 0;
    this.player.setDepth(10 + this.player.y / 400);
    this.player.setAlpha(this.invulnMs > 0 && Math.floor(this.invulnMs / 60) % 2 === 0 ? 0.45 : 1);
    this.playerShadow.setPosition(this.player.x, this.player.y + 16);
  }

  /** Allocation-free count; called from per-frame spawner logic. */
  private completedDistrictCount(): number {
    let n = 0;
    for (const d of DISTRICTS) if (this.districtProgress[d.id].completed) n++;
    return n;
  }

  private get cosmeticDef() {
    return COSMETICS_BY_ID[this.cosmetic] ?? COSMETICS[0];
  }

  /** Starts (or extends, never shortens) a held victory / major-cast pose. */
  private triggerPose(kind: HeldPose, ms: number) {
    if (kind === 'victory') this.playerVictoryPoseMs = Math.max(this.playerVictoryPoseMs, ms);
    else this.playerMajorCastMs = Math.max(this.playerMajorCastMs, ms);
  }

  /** Prevents Gabriel from ever vanishing behind isometric building roofs! */
  private updateBuildingOcclusion() {
    let occluded = false;
    for (const b of this.buildings) {
      const behind =
        Math.abs(this.player.x - b.x) < 76 &&
        this.player.y < b.y + 10 &&
        this.player.y > b.y - 115;
      const targetAlpha = behind ? 0.42 : 1;
      b.sprite.alpha = Phaser.Math.Linear(b.sprite.alpha, targetAlpha, 0.18);
      if (behind) occluded = true;
    }

    if (!occluded) {
      if (this.playerSilhouette.alpha !== 0) this.playerSilhouette.setAlpha(0);
      return;
    }
    this.playerSilhouette
      .setFrame(this.player.frame.name)
      .setPosition(this.player.x, this.player.y)
      .setScale(this.player.scaleX, this.player.scaleY)
      .setFlipX(this.player.flipX)
      .setRotation(this.player.rotation)
      .setAlpha(0.42);
  }

  private updatePlayerAuraAndPointer() {
    // The aura geometry is drawn around (0,0) and only rebuilt when the cosmetic or shield
    // state changes; every other frame it just follows the player.
    const shielded = this.shieldSec > 0;
    const auraKey = `${this.cosmetic}|${shielded}`;
    if (auraKey !== this.auraDrawnKey) {
      this.auraDrawnKey = auraKey;
      this.playerAura.clear();
      this.playerAura.lineStyle(2.5, this.cosmeticDef.ringColor, 0.55);
      this.playerAura.strokeCircle(0, 12, 26);
      if (shielded) {
        this.playerAura.lineStyle(4, 0x4ade80, 0.9);
        this.playerAura.fillStyle(0x10b981, 0.18);
        this.playerAura.fillCircle(0, 0, 40);
        this.playerAura.strokeCircle(0, 0, 40);
      }
    }
    this.playerAura.setPosition(this.player.x, this.player.y);

    this.pointerArrow.clear();
    if (this.hotspots.length === 0) return;

    let nearest = this.hotspots[0];
    let bestD = Infinity;
    for (const h of this.hotspots) {
      const d = Math.hypot(h.x - this.player.x, h.y - this.player.y);
      if (d < bestD) {
        bestD = d;
        nearest = h;
      }
    }

    if (bestD > 115) {
      const a = Math.atan2(nearest.y - this.player.y, nearest.x - this.player.x);
      const r = 52;
      const tipX = this.player.x + Math.cos(a) * (r + 14);
      const tipY = this.player.y + Math.sin(a) * (r + 14);
      const leftX = this.player.x + Math.cos(a - 0.26) * r;
      const leftY = this.player.y + Math.sin(a - 0.26) * r;
      const rightX = this.player.x + Math.cos(a + 0.26) * r;
      const rightY = this.player.y + Math.sin(a + 0.26) * r;

      this.pointerArrow.lineStyle(2.5, 0x422006, 0.9);
      this.pointerArrow.fillStyle(0xfacc15, 0.96);
      this.pointerArrow.fillTriangle(tipX, tipY, leftX, leftY, rightX, rightY);
      this.pointerArrow.strokeTriangle(tipX, tipY, leftX, leftY, rightX, rightY);
    }
  }

  private updateBossTelegraphAndLock(dtMs: number) {
    if (this.pendingBoss) {
      this.pendingBoss.timerMs -= dtMs;
      const t = 1 - Math.max(0, this.pendingBoss.timerMs / BOSS_TELEGRAPH_MS);
      const g = this.pendingBoss.gfx;
      g.clear();
      g.fillStyle(0xef4444, 0.16 + t * 0.24);
      g.fillCircle(this.pendingBoss.x, this.pendingBoss.y, 68 * (1 - t * 0.25));
      g.lineStyle(4, 0xfacc15, 0.95);
      g.strokeCircle(this.pendingBoss.x, this.pendingBoss.y, 68 * (1 - t * 0.25));

      if (this.pendingBoss.timerMs <= 0) {
        const { def, x, y } = this.pendingBoss;
        this.pendingBoss.gfx.destroy();
        this.pendingBoss = null;
        this.spawnBossAt(def, x, y);
      }
    }

    const lock = this.bossArenaLock;
    if (lock) {
      lock.timerMs -= dtMs;
      const secsLeft = Math.max(0, Math.ceil(lock.timerMs / 1000));
      const urgent = secsLeft <= 3;
      const g = lock.gfx;
      g.clear();
      const pulse = 0.45 + Math.sin(this.timeSurvivedSec * (urgent ? 14 : 6)) * 0.25;
      g.lineStyle(5, urgent ? 0xfacc15 : 0xef4444, pulse);
      g.strokeCircle(lock.cx, lock.cy, lock.radius);
      // Remaining-time arc just inside the fence, draining clockwise.
      const frac = Math.max(0, lock.timerMs / ARENA_LOCK_MS);
      g.lineStyle(9, 0xfde047, 0.85);
      g.beginPath();
      g.arc(lock.cx, lock.cy, lock.radius - 10, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2, false);
      g.strokePath();
      lock.label.setText(`🔒 ${secsLeft}s`);
      // Keep the countdown readable: when the fence top is off-screen, pin it just below the HUD plaques (~top 28%).
      const view = this.cameras.main.worldView;
      lock.label.setPosition(lock.cx, Math.max(lock.cy - lock.radius - 6, view.y + view.height * 0.28));
      if (lock.timerMs <= 0) this.endArenaLock(true);
    }
  }

  /** Remove the arena lock; `fade` tweens it out instead of popping. Starts the re-lock cooldown. */
  private endArenaLock(fade: boolean) {
    const lock = this.bossArenaLock;
    if (!lock) return;
    this.bossArenaLock = null;
    this.lastArenaLockEndedAtSec = this.timeSurvivedSec;
    if (!fade) {
      lock.gfx.destroy();
      lock.label.destroy();
      return;
    }
    this.tweens.add({
      targets: [lock.gfx, lock.label],
      alpha: 0,
      duration: 450,
      onComplete: () => {
        lock.gfx.destroy();
        lock.label.destroy();
      },
    });
  }

  private currentPhase(): 1 | 2 | 3 {
    const activeBoss = this.enemies.some((e) => e.isBoss);
    return Math.min(3, Math.max(1, this.nextBossStageIdx + (activeBoss ? 0 : 1))) as 1 | 2 | 3;
  }

  private advanceThreat(dtSec: number) {
    const steps = this.completedDistrictCount() + this.bossesDefeated;
    const stalled = this.timeSurvivedSec - this.lastFixAtSec > THREAT_STALL_AFTER_SEC;
    const rate = this.endlessMode
      ? OVERTIME_THREAT_RATE
      : Math.min(THREAT_MAX_RATE, THREAT_BASE_RATE + THREAT_RATE_PER_STEP * steps) + (stalled ? THREAT_STALL_BONUS : 0);
    this.threatSec = Math.max(this.threatSec + rate * dtSec, steps * THREAT_FLOOR_PER_STEP_SEC);
  }

  private hotspotGapSec() {
    if (this.completedDistrictCount() >= DISTRICTS.length) return 6; // post-mandate: keep score deeds flowing
    return HOTSPOT_GAP_BASE_SEC + HOTSPOT_GAP_PER_DISTRICT_SEC * this.completedDistrictCount();
  }

  private bossGapElapsed() {
    return this.timeSurvivedSec - this.lastBossDefeatedAtSec >= BOSS_MIN_GAP_SEC;
  }

  /** Overtime clock: bank OVERTIME_BANK_PER_STEP × step every 30 s, and end the run cleanly at 3:00. */
  private updateOvertime() {
    const elapsed = this.timeSurvivedSec - this.overtimeStartSec;
    const step = Math.floor(elapsed / OVERTIME_STEP_SEC);
    if (step > this.overtimeSteps) {
      this.overtimeSteps = step;
      const bonus = OVERTIME_BANK_PER_STEP * step;
      this.overtimeBank += bonus;
      this.score += bonus;
      this.spawnRing(this.player.x, this.player.y, 180, 0xfacc15, 420);
      soundEngine.playGratitudeBurst();
      this.showBanner(this.lang === 'pt' ? `PRORROGAÇÃO: +${bonus} no banco!` : `OVERTIME: +${bonus} banked!`);
    }
    if (elapsed >= OVERTIME_SEC) {
      track('overtime_end', { survived: true, bank: this.overtimeBank });
      this.finalizeRun(true);
    }
  }

  private loadHintsSeen() {
    try {
      const raw = localStorage.getItem(HINTS_STORAGE_KEY);
      this.hintsSeen = new Set(raw ? (JSON.parse(raw) as HintId[]) : []);
    } catch {
      this.hintsSeen = new Set();
    }
  }

  /** Show a hint the first time its moment happens on this device. */
  private showHintOnce(id: HintId) {
    if (this.hintsSeen.has(id) || this.hintText) return;
    this.hintsSeen.add(id);
    try {
      localStorage.setItem(HINTS_STORAGE_KEY, JSON.stringify([...this.hintsSeen]));
    } catch {
      // Private mode / blocked storage: the hint just shows again next run.
    }
    this.hintText = HINTS[id][this.lang];
    this.hintTimerMs = HINT_MS;
    track('hint', { id });
  }

  private updateHints(dtMs: number) {
    if (this.hintTimerMs > 0) {
      this.hintTimerMs -= dtMs;
      if (this.hintTimerMs <= 0) this.hintText = null;
    }
    if (this.hintText) return;
    if (this.hotspots.length > 0 && this.timeSurvivedSec > 2) this.showHintOnce('hotspot');
    if (this.pickups.some((p) => p.kind === 'chest')) this.showHintOnce('chest');
    if (this.passedLaws.length < LAWS.length && this.gratitude >= this.getLawCost()) this.showHintOnce('law');
    if (this.reviveToken === 'ready') this.showHintOnce('revive');
  }

  private updateSpawners(dtMs: number) {
    this.updateHints(dtMs);
    if (this.endlessMode) {
      this.updateOvertime();
      if (!this.running) return;
    }
    const incompleteCount = DISTRICTS.length - this.completedDistrictCount();
    const desiredHotspots = incompleteCount > 0 ? Math.min(MAX_OPEN_HOTSPOTS, incompleteCount) : 3;
    // Always keep at least one deed on the map; the pacing gap only delays the second.
    const emptyReady = this.hotspots.length === 0 && this.timeSurvivedSec >= this.nextHotspotAtSec - (this.hotspotGapSec() - HOTSPOT_EMPTY_GAP_SEC);
    if (emptyReady || (this.hotspots.length < desiredHotspots && this.timeSurvivedSec >= this.nextHotspotAtSec)) {
      let preferred = this.hotspotRefillQueue.shift();
      while (preferred && this.districtProgress[preferred].completed) preferred = this.hotspotRefillQueue.shift();
      this.spawnCivicHotspot(false, preferred);
      this.nextHotspotAtSec = this.timeSurvivedSec + this.hotspotGapSec();
    }

    // 3 Escalating Mandato Bosses (triggered by District milestones OR timer!) + Endless Bosses
    const completedDistricts = this.completedDistrictCount();
    const hasBoss = Boolean(this.pendingBoss) || this.enemies.some((e) => e.isBoss);
    if (!hasBoss) {
      if (this.nextBossStageIdx < BOSS_ROSTER.length) {
        const nextBoss = BOSS_ROSTER[this.nextBossStageIdx];
        const idx = this.nextBossStageIdx;
        const districtTrigger =
          this.timeSurvivedSec >= BOSS_MIN_AT_SEC[idx] &&
          ((idx === 0 && completedDistricts >= 1) ||
            (idx === 1 && completedDistricts >= 3) ||
            (idx === 2 && completedDistricts >= 4));
        if (this.bossGapElapsed() && (districtTrigger || this.timeSurvivedSec >= nextBoss.spawnAtSec)) {
          this.nextBossStageIdx++;
          this.queueTelegraphedBoss(nextBoss);
        }
      } else if (this.endlessMode) {
        this.endlessBossTimerSec -= dtMs / 1000;
        if (this.endlessBossTimerSec <= 0 && this.bossGapElapsed()) {
          this.endlessBossTimerSec = 60;
          const idx = Math.floor(this.timeSurvivedSec / 95) % BOSS_ROSTER.length;
          this.queueTelegraphedBoss({ ...BOSS_ROSTER[idx], isFinalBoss: false });
        }
      }
    }

    // Ring Horde Wave every HORDE_INTERVAL_SEC for survivor-like tension.
    if (this.timeSurvivedSec >= this.nextHordeAtSec) {
      this.nextHordeAtSec += HORDE_INTERVAL_SEC;
      const count = Math.min(22, 12 + Math.floor(this.threatSec / 45) * 2);
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2;
        const r = 340;
        const kind: EnemyKind = i % 4 === 0 && this.threatSec > 40 ? 'mercenary' : 'lobbyist';
        this.spawnEnemy(kind, false, {
          x: this.player.x + Math.cos(ang) * r,
          y: this.player.y + Math.sin(ang) * r,
        });
      }
      this.showBanner(
        this.lang === 'pt' ? 'CERCO DE LOBISTAS! Rompa o bloqueio!' : 'LOBBYIST RING WAVE! Break through!',
      );
    }

    // Elite Enemy every 60s (drops +10 Gratitude!)
    if (this.timeSurvivedSec >= this.nextEliteAtSec) {
      this.nextEliteAtSec += 60;
      const kind: EnemyKind = this.threatSec > 90 ? 'mercenary' : 'lobbyist';
      this.spawnEnemy(kind, true);
    }

    // Energetic opening melee density (18–24 lobbyists by 0:30, Mercenary shooters still delayed until 0:45!)
    const maxEnemies = Math.min(95, 30 + Math.floor(this.threatSec / 5));
    this.enemySpawnTimerMs -= dtMs;
    if (this.enemySpawnTimerMs <= 0 && this.enemies.length < maxEnemies) {
      const interval = Math.max(200, 740 - this.threatSec * 3.8);
      this.enemySpawnTimerMs = interval;

      const batch = this.threatSec > 90 ? 3 : this.threatSec > 12 ? 2 : 1;
      for (let i = 0; i < batch; i++) {
        const roll = Math.random();
        let kind: EnemyKind = 'lobbyist';
        if (this.threatSec > 65 && roll < 0.22) kind = 'disinfo_bot';
        else if (this.threatSec > 45 && roll < 0.38) kind = 'mercenary';
        // Phase escalation: each boss kill adds a new enemy type to the mix.
        else if (this.bossesDefeated >= 1 && roll < 0.46) kind = 'influencer';
        else if (this.bossesDefeated >= 2 && roll < 0.56) kind = 'enforcer';
        this.spawnEnemy(kind, false);
      }
    }
  }

  private findTargetEnemy(fromX: number, fromY: number, maxDist = 560): EnemyEntity | null {
    // 35% Boss Priority Targeting when a boss is within 650px so bosses never hide behind mobs!
    const boss = this.enemies.find((e) => e.isBoss);
    if (boss && Math.random() < 0.35 && Math.hypot(boss.sprite.x - fromX, boss.sprite.y - fromY) <= 650) {
      return boss;
    }

    let best: EnemyEntity | null = null;
    let bestD = maxDist;
    for (const e of this.enemies) {
      const d = Math.hypot(e.sprite.x - fromX, e.sprite.y - fromY);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private updateWeapons(dtMs: number, dtSec: number) {
    const rate = this.fireRateMult;
    this.dmgSource = 'ciclovia_solar';
    this.updateCicloviaSolar(dtMs, rate);
    this.dmgSource = 'seed_bomb';
    this.updateSeedBomb(dtMs, rate);

    this.dmgSource = 'solar_pulse';
    // 1. Pulso Solar (smooth extra bolts at L2 & L4 + Evolution: Rede Elétrica Nacional chain lightning!)
    const solarLv = this.weaponLevels.solar_pulse ?? 0;
    if (solarLv > 0) {
      this.weaponCooldowns.solar_pulse -= dtMs * rate;
      if (this.weaponCooldowns.solar_pulse <= 0) {
        const target = this.findTargetEnemy(this.player.x, this.player.y, 580);
        if (target) {
          const def = WEAPONS_BY_ID.solar_pulse;
          const evolved = this.evolvedWeapons.has('solar_pulse');
          this.weaponCooldowns.solar_pulse = def.baseCooldownMs * Math.pow(0.91, solarLv - 1) * (evolved ? 0.85 : 1);
          const count = 1 + (solarLv >= 2 ? 1 : 0) + (solarLv >= 4 ? 1 : 0) + this.extraProjectiles;
          const baseAngle = Math.atan2(target.sprite.y - this.player.y, target.sprite.x - this.player.x);
          const dmg = def.baseDamage * (1 + (solarLv - 1) * 0.22) * this.damageMult * (evolved ? 1.25 : 1);
          this.playerCastPoseMs = 190;
          if (Math.hypot(this.playerVx, this.playerVy) < 24) {
            this.player.setFlipX(target.sprite.x < this.player.x);
          }
          soundEngine.playShot();
          this.spawnRing(
            this.player.x + Math.cos(baseAngle) * 20,
            this.player.y + Math.sin(baseAngle) * 20,
            18,
            0xfde047,
            110,
          );

          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.13;
            this.firePlayerProjectile(
              TEXTURE_KEYS.projSolar,
              this.player.x,
              this.player.y - 6,
              baseAngle + spread,
              570,
              dmg,
              10,
              1200,
              1,
              0,
              evolved,
              false,
            );
          }
        }
      }
    }

    this.dmgSource = 'transparency_beam';
    // 2. Raio de Transparência (Evolution: Portal da Transparência exposes enemies +30% dmg!)
    const beamLv = this.weaponLevels.transparency_beam ?? 0;
    if (beamLv > 0) {
      this.weaponCooldowns.transparency_beam -= dtMs * rate;
      if (this.weaponCooldowns.transparency_beam <= 0) {
        const target = this.findTargetEnemy(this.player.x, this.player.y, 650);
        if (target) {
          const def = WEAPONS_BY_ID.transparency_beam;
          const evolved = this.evolvedWeapons.has('transparency_beam');
          this.weaponCooldowns.transparency_beam = def.baseCooldownMs * Math.pow(0.91, beamLv - 1);
          const count = 1 + (beamLv >= 4 ? 1 : 0) + this.extraProjectiles;
          const baseAngle = Math.atan2(target.sprite.y - this.player.y, target.sprite.x - this.player.x);
          const dmg = def.baseDamage * (1 + (beamLv - 1) * 0.3) * this.damageMult * (evolved ? 1.25 : 1);
          soundEngine.playShot();

          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.17;
            this.firePlayerProjectile(
              TEXTURE_KEYS.projBeam,
              this.player.x,
              this.player.y - 6,
              baseAngle + spread,
              740,
              dmg,
              11,
              1100,
              4 + beamLv + (evolved ? 3 : 0),
              0,
              false,
              evolved,
            );
          }
        }
      }
    }

    this.dmgSource = 'dumont_blades';
    // 3. Drones Dumont (Evolution: Frota Dumont Turbo)
    const bladeLv = this.weaponLevels.dumont_blades ?? 0;
    if (bladeLv > 0) {
      this.syncOrbitBlades();
      const evolved = this.evolvedWeapons.has('dumont_blades');
      this.orbitBladeAngle += dtSec * (2.7 + bladeLv * 0.35 + (evolved ? 1.5 : 0)) * Math.sqrt(rate);
      const orbitR = (82 + bladeLv * 6 + (evolved ? 12 : 0)) * this.areaMult;
      const def = WEAPONS_BY_ID.dumont_blades;
      const dmg = def.baseDamage * (1 + (bladeLv - 1) * 0.28) * this.damageMult * (evolved ? 1.35 : 1);

      for (const [id, cd] of this.orbitBladeHitCooldowns.entries()) {
        if (cd - dtMs <= 0) this.orbitBladeHitCooldowns.delete(id);
        else this.orbitBladeHitCooldowns.set(id, cd - dtMs);
      }

      const count = this.orbitBladeSprites.length;
      for (let i = 0; i < count; i++) {
        const a = this.orbitBladeAngle + (i / count) * Math.PI * 2;
        const bx = this.player.x + Math.cos(a) * orbitR;
        const by = this.player.y + Math.sin(a) * orbitR;
        const sp = this.orbitBladeSprites[i];
        sp.setPosition(bx, by);
        sp.rotation += dtSec * (evolved ? 13 : 9);

        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const e = this.enemies[ei];
          if (this.orbitBladeHitCooldowns.has(e.id)) continue;
          if (Math.hypot(e.sprite.x - bx, e.sprite.y - by) <= e.radius + 16) {
            this.orbitBladeHitCooldowns.set(e.id, 300);
            const kbResist = e.isBoss ? 0.05 : e.isElite ? 0.35 : 1;
            const len = Math.max(1, Math.hypot(e.sprite.x - this.player.x, e.sprite.y - this.player.y));
            e.vxKnock += ((e.sprite.x - this.player.x) / len) * 195 * kbResist;
            e.vyKnock += ((e.sprite.y - this.player.y) / len) * 195 * kbResist;
            this.damageEnemy(e, ei, dmg);
          }
        }
      }
    }

    this.dmgSource = 'civic_nova';
    // 4. Onda Cívica
    const novaLv = this.weaponLevels.civic_nova ?? 0;
    if (novaLv > 0) {
      this.weaponCooldowns.civic_nova -= dtMs * rate;
      if (this.weaponCooldowns.civic_nova <= 0) {
        const def = WEAPONS_BY_ID.civic_nova;
        this.weaponCooldowns.civic_nova = def.baseCooldownMs * Math.pow(0.9, novaLv - 1);
        const novaEvolved = this.evolvedWeapons.has('civic_nova');
        const radius = (138 + novaLv * 24) * this.areaMult * (novaEvolved ? 1.25 : 1);
        const dmg = def.baseDamage * (1 + (novaLv - 1) * 0.32) * this.damageMult;
        if (novaEvolved) this.hp = Math.min(this.maxHp, this.hp + 4);
        this.triggerShockwave(this.player.x, this.player.y, radius, dmg, 290 + novaLv * 30, 0x4ade80, false);
      }
    }

    this.dmgSource = 'photovoltaic_cannon';
    // 5. Canhão Fotovoltaico
    const mortarLv = this.weaponLevels.photovoltaic_cannon ?? 0;
    if (mortarLv > 0) {
      this.weaponCooldowns.photovoltaic_cannon -= dtMs * rate;
      if (this.weaponCooldowns.photovoltaic_cannon <= 0) {
        const target = this.findTargetEnemy(this.player.x, this.player.y, 620);
        if (target) {
          const def = WEAPONS_BY_ID.photovoltaic_cannon;
          this.weaponCooldowns.photovoltaic_cannon = def.baseCooldownMs * Math.pow(0.92, mortarLv - 1);
          const mortarEvolved = this.evolvedWeapons.has('photovoltaic_cannon');
          const count = 1 + (mortarLv >= 3 ? 1 : 0) + (mortarEvolved ? 1 : 0) + this.extraProjectiles;
          const baseAngle = Math.atan2(target.sprite.y - this.player.y, target.sprite.x - this.player.x);
          const dmg = def.baseDamage * (1 + (mortarLv - 1) * 0.3) * this.damageMult;
          const blastR = (88 + mortarLv * 14) * this.areaMult * (mortarEvolved ? 1.2 : 1);
          soundEngine.playShot();

          for (let i = 0; i < count; i++) {
            const spread = (i - (count - 1) / 2) * 0.24;
            this.firePlayerProjectile(
              TEXTURE_KEYS.projMortar,
              this.player.x,
              this.player.y - 6,
              baseAngle + spread,
              400,
              dmg,
              12,
              1400,
              1,
              blastR,
              false,
              false,
            );
          }
        }
      }
    }
  }

  private firePlayerProjectile(
    texKey: string,
    x: number,
    y: number,
    angle: number,
    speed: number,
    damage: number,
    radius: number,
    lifeMs: number,
    pierceLeft: number,
    explosiveRadius: number,
    chainLightning = false,
    exposesEnemies = false,
  ) {
    const sprite = this.add.image(x, y, texKey).setDepth(28);
    sprite.setRotation(angle);
    this.projectiles.push({
      sprite,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      radius,
      lifeMs,
      pierceLeft,
      explosiveRadius,
      fromEnemy: false,
      hitIds: new Set(),
      trailTimer: 0,
      chainLightning,
      exposesEnemies,
      source: this.dmgSource,
    });
  }

  private updateAllies(dtMs: number, dtSec: number) {
    this.dmgSource = 'ally';
    const n = this.allies.length;
    for (let i = 0; i < n; i++) {
      const a = this.allies[i];
      a.angle += dtSec * 1.45;
      const targetAngle = a.angle + (i / n) * Math.PI * 2;
      const tx = this.player.x + Math.cos(targetAngle) * a.def.orbitRadius;
      const ty = this.player.y + Math.sin(targetAngle) * a.def.orbitRadius;
      const dx = tx - a.sprite.x;
      a.sprite.x = Phaser.Math.Linear(a.sprite.x, tx, 0.22);
      a.sprite.y = Phaser.Math.Linear(a.sprite.y, ty, 0.22);
      if (Math.abs(dx) > 1.5) a.sprite.setFlipX(dx < 0);
      a.sprite.setDepth(10 + a.sprite.y / 400);
      a.shadow.setPosition(a.sprite.x, a.sprite.y + 15);

      a.fireTimer -= dtMs * this.fireRateMult;
      if (a.fireTimer <= 0) {
        const enemy = this.findTargetEnemy(a.sprite.x, a.sprite.y, 440);
        if (enemy) {
          a.fireTimer = a.def.fireCooldownMs;
          const ang = Math.atan2(enemy.sprite.y - a.sprite.y, enemy.sprite.x - a.sprite.x);
          this.firePlayerProjectile(
            TEXTURE_KEYS.projAlly,
            a.sprite.x,
            a.sprite.y - 6,
            ang,
            510,
            a.def.damage * this.allyDamageMult * this.damageMult,
            8,
            950,
            a.def.id === 'journalist' ? 2 : 1,
            a.def.id === 'journalist' ? 48 : 0,
          );
        }
      }
    }
  }

  /** Spatial hash grid so EVERY pair of nearby enemies separates cleanly (zero stacking towers!) */
  private applyEnemySpatialSeparation() {
    const cellSize = 64;
    const grid = new Map<number, EnemyEntity[]>();

    for (const e of this.enemies) {
      const cx = Math.floor(e.sprite.x / cellSize);
      const cy = Math.floor(e.sprite.y / cellSize);
      const key = (cx << 16) ^ cy;
      let bucket = grid.get(key);
      if (!bucket) {
        bucket = [];
        grid.set(key, bucket);
      }
      bucket.push(e);
    }

    for (const e of this.enemies) {
      const cx = Math.floor(e.sprite.x / cellSize);
      const cy = Math.floor(e.sprite.y / cellSize);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const bucket = grid.get(((cx + ox) << 16) ^ (cy + oy));
          if (!bucket) continue;
          for (const other of bucket) {
            if (other.id <= e.id) continue;
            const sdx = e.sprite.x - other.sprite.x;
            const sdy = e.sprite.y - other.sprite.y;
            const sd = Math.hypot(sdx, sdy);
            const minD = e.radius + other.radius;
            if (sd < minD) {
              const nx = sd > 0.01 ? sdx / sd : Math.cos(e.id);
              const ny = sd > 0.01 ? sdy / sd : Math.sin(e.id);
              const push = (minD - sd) * 0.45;
              if (!e.isBoss) {
                e.sprite.x += nx * push;
                e.sprite.y += ny * push;
              }
              if (!other.isBoss) {
                other.sprite.x -= nx * push;
                other.sprite.y -= ny * push;
              }
            }
          }
        }
      }
    }
  }

  /** Ciclovia Solar: drop glowing segments while moving; enemies inside take damage-over-time. */
  private updateCicloviaSolar(dtMs: number, rate: number) {
    const lv = this.weaponLevels.ciclovia_solar ?? 0;
    for (let i = this.trailSegs.length - 1; i >= 0; i--) {
      this.trailSegs[i].lifeMs -= dtMs;
      if (this.trailSegs[i].lifeMs <= 0) this.trailSegs.splice(i, 1);
    }
    if (lv > 0) {
      this.weaponCooldowns.ciclovia_solar -= dtMs * rate;
      const moving = Math.hypot(this.playerVx, this.playerVy) > 40;
      if (moving && this.weaponCooldowns.ciclovia_solar <= 0) {
        this.weaponCooldowns.ciclovia_solar = WEAPONS_BY_ID.ciclovia_solar.baseCooldownMs;
        this.trailSegs.push({ x: this.player.x, y: this.player.y + 10, lifeMs: 2200 + lv * 350 });
      }
    }

    const trailEvolved = this.evolvedWeapons.has('ciclovia_solar');
    const r = 30 * this.areaMult * (trailEvolved ? 1.3 : 1);
    const g = this.trailGfx;
    g.clear();
    for (const seg of this.trailSegs) {
      const a = Math.min(1, seg.lifeMs / 600);
      g.fillStyle(0xfacc15, 0.28 * a);
      g.fillCircle(seg.x, seg.y, r);
      g.fillStyle(0xfef9c3, 0.5 * a);
      g.fillCircle(seg.x, seg.y, r * 0.38);
    }

    // Damage tick every 250 ms against every enemy touching any segment.
    if (!this.trailSegs.length || lv === 0) return;
    this.trailTickMs -= dtMs;
    if (this.trailTickMs > 0) return;
    this.trailTickMs = 250;
    const dmg =
      WEAPONS_BY_ID.ciclovia_solar.baseDamage * (1 + (lv - 1) * 0.25) * this.damageMult * 0.5 * (trailEvolved ? 1.6 : 1); // v4.7: was 0.25, the trail dealt ~1% of damage
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const reach = r + e.radius;
      if (this.trailSegs.some((seg) => Math.abs(seg.x - e.sprite.x) < reach && Math.abs(seg.y - e.sprite.y) < reach)) {
        this.damageEnemy(e, i, dmg);
      }
    }
  }

  /** Bomba de Sementes: lob seed bombs at enemies; the burst damages and roots everything inside. */
  private updateSeedBomb(dtMs: number, rate: number) {
    const lv = this.weaponLevels.seed_bomb ?? 0;
    if (lv === 0) return;
    this.weaponCooldowns.seed_bomb -= dtMs * rate;
    if (this.weaponCooldowns.seed_bomb > 0) return;
    const def = WEAPONS_BY_ID.seed_bomb;
    const inRange = this.enemies.filter((e) => Math.hypot(e.sprite.x - this.player.x, e.sprite.y - this.player.y) < 430);
    if (!inRange.length) {
      this.weaponCooldowns.seed_bomb = 300; // retry soon instead of wasting the throw
      return;
    }
    this.weaponCooldowns.seed_bomb = def.baseCooldownMs * Math.pow(0.92, lv - 1);
    const seedEvolved = this.evolvedWeapons.has('seed_bomb');
    const rootMs = seedEvolved ? 2500 : 1500;
    const count = 1 + (lv >= 3 ? 1 : 0) + (lv >= 5 ? 1 : 0) + (seedEvolved ? 1 : 0);
    const radius = (70 + lv * 8) * this.areaMult;
    const dmg = def.baseDamage * (1 + (lv - 1) * 0.25) * this.damageMult;
    for (let k = 0; k < count; k++) {
      const target = Phaser.Utils.Array.GetRandom(inRange);
      const tx = target.sprite.x;
      const ty = target.sprite.y;
      const bomb = this.add
        .circle(this.player.x, this.player.y - 20, 9, 0xa16207)
        .setStrokeStyle(3, 0x0d261e)
        .setDepth(60);
      this.tweens.add({ targets: bomb, x: tx, y: ty, duration: 520, ease: 'Quad.easeIn' });
      this.tweens.add({
        targets: bomb,
        scale: 1.6,
        duration: 260,
        yoyo: true,
        ease: 'Sine.easeOut',
        onComplete: () => {
          bomb.destroy();
          if (!this.running) return;
          this.spawnRing(tx, ty, radius, 0x84cc16, 320);
          this.spawnDebrisBurst(tx, ty, 0x65a30d, 8, 150);
          // Tween callbacks run outside updateWeapons: credit the bomb explicitly.
          const prevSource = this.dmgSource;
          this.dmgSource = 'seed_bomb';
          for (let i = this.enemies.length - 1; i >= 0; i--) {
            const e = this.enemies[i];
            if (Math.hypot(e.sprite.x - tx, e.sprite.y - ty) <= radius + e.radius) {
              e.rootedMs = Math.max(e.rootedMs, rootMs);
              this.damageEnemy(e, i, dmg);
            }
          }
          this.dmgSource = prevSource;
        },
      });
    }
  }

  private updateEnemies(dtMs: number, dtSec: number) {
    this.aimGfx.clear();
    // Shooter cap: only the nearest on-screen mercenaries get to fire.
    const view = this.cameras.main.worldView;
    const shooters = new Set<number>(
      this.enemies
        .filter((e) => !e.isBoss && ENEMIES[e.kind].shoots && view.contains(e.sprite.x, e.sprite.y))
        .map((e) => ({ id: e.id, d: Math.hypot(e.sprite.x - this.player.x, e.sprite.y - this.player.y) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, MAX_ACTIVE_SHOOTERS)
        .map((x) => x.id),
    );
    const bulletDmg = 7 + Math.floor((this.threatSec / 60) * 1.1);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e) continue;

      if (e.exposedSec > 0) e.exposedSec = Math.max(0, e.exposedSec - dtSec);
      if (e.shieldedMs > 0) {
        e.shieldedMs -= dtMs;
        if (e.shieldedMs <= 0 && e.flashTimer <= 0) this.applyEnemyRestTint(e);
      }

      // Influencer: pulses a shield onto every enemy nearby (purple ring = shielded crowd).
      if (e.kind === 'influencer') {
        e.pulseTimerMs -= dtMs;
        if (e.pulseTimerMs <= 0) {
          e.pulseTimerMs = 3200;
          e.shootAnimTimerMs = 420;
          const R = 210;
          this.spawnRing(e.sprite.x, e.sprite.y, R, 0xc084fc, 420);
          for (const o of this.enemies) {
            if (o === e || o.isBoss) continue;
            if (Math.hypot(o.sprite.x - e.sprite.x, o.sprite.y - e.sprite.y) <= R) {
              o.shieldedMs = 3600;
              if (o.flashTimer <= 0) this.applyEnemyRestTint(o);
            }
          }
        }
      }

      // Flush merged damage numbers cleanly
      if (e.pendingDmg > 0) {
        e.dmgPopTimerMs -= dtMs;
        if (e.dmgPopTimerMs <= 0) {
          this.spawnFloatingText(
            e.sprite.x + Phaser.Math.Between(-8, 8),
            e.sprite.y - e.radius - 14,
            e.pendingDmg >= 55 ? `${e.pendingDmg}!` : `${e.pendingDmg}`,
            e.isBoss || e.pendingDmg >= 55 ? '#fde047' : '#ffffff',
            e.isBoss || e.pendingDmg >= 55 ? 16 : 13,
          );
          e.pendingDmg = 0;
        }
      }

      if (e.flashTimer > 0) {
        e.flashTimer -= dtMs;
        if (e.flashTimer <= 0) {
          this.applyEnemyRestTint(e);
        }
      }

      const walkBob = e.kind === 'mercenary' || e.kind === 'influencer' || e.kind === 'enforcer' || e.isBoss ? Math.sin(this.timeSurvivedSec * 9.5 + e.wobbleSeed) * 0.045 : 0;
      e.sprite.scaleX = Phaser.Math.Linear(e.sprite.scaleX, e.baseScale * (1 - walkBob), 0.2);
      e.sprite.scaleY = Phaser.Math.Linear(e.sprite.scaleY, e.baseScale * (1 + walkBob), 0.2);

      const dx = this.player.x - e.sprite.x;
      const dy = this.player.y - e.sprite.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      let nx = dx / dist;
      let ny = dy / dist;

      if (e.kind === 'disinfo_bot') {
        const wave = Math.sin(this.timeSurvivedSec * 6.5 + e.wobbleSeed) * 0.58;
        nx += -ny * wave;
        ny += nx * wave;
      }

      let moveVx = nx * e.speed;
      let moveVy = ny * e.speed;
      if (e.rootedMs > 0) {
        e.rootedMs -= dtMs;
        const hold = e.isBoss ? 0.6 : 0;
        moveVx *= hold;
        moveVy *= hold;
      }

      // Boss lunge charge & Mercenary firing pose overrides
      if (e.shootAnimTimerMs > 0) e.shootAnimTimerMs = Math.max(0, e.shootAnimTimerMs - dtMs);
      const attackPose = e.shootAnimTimerMs > 0 || (e.isBoss && e.bossChargeTimer > 0);
      if (attackPose) {
        if (!e.sprite.anims.isPaused) {
          e.sprite.anims.pause();
          e.sprite.setFrame(1);
        }
      } else if (e.sprite.anims.isPaused) {
        e.sprite.anims.resume();
      }

      // Melee threats: lobbyists wind up and lunge, bots dash in bursts (phase pressure beyond bullets).
      if (!e.isBoss && (e.kind === 'lobbyist' || e.kind === 'disinfo_bot') && e.rootedMs <= 0) {
        e.lungeCdMs -= dtMs;
        const lunger = e.kind === 'lobbyist';
        const minThreat = lunger ? 50 : 70;
        if (e.windupMs > 0) {
          e.windupMs -= dtMs;
          moveVx *= 0.15;
          moveVy *= 0.15;
          e.sprite.setScale(e.baseScale * 1.12, e.baseScale * 0.88);
          if (e.windupMs <= 0) {
            const spd = lunger ? 300 : 330;
            e.bossChargeTimer = lunger ? 300 : 420;
            e.bossChargeVx = nx * spd;
            e.bossChargeVy = ny * spd;
          }
        } else if (e.bossChargeTimer <= 0 && e.lungeCdMs <= 0 && this.threatSec > minThreat && dist > 70 && dist < (lunger ? 170 : 260)) {
          e.lungeCdMs = lunger ? Phaser.Math.Between(3800, 5600) : Phaser.Math.Between(3000, 4500);
          e.windupMs = lunger ? LUNGE_WINDUP_MS : 220;
          if (e.flashTimer <= 0) {
            e.sprite.setTint(0xfca5a5);
            e.flashTimer = e.windupMs;
          }
        }
      }

      if (e.bossChargeTimer > 0) {
        e.bossChargeTimer -= dtMs;
        moveVx = e.bossChargeVx;
        moveVy = e.bossChargeVy;
      } else if (e.kind === 'mercenary' && dist < 175) {
        // Keep mercenaries well inside portrait screen width!
        moveVx *= 0.25;
        moveVy *= 0.25;
      } else if (e.kind === 'influencer' && dist < 240) {
        // Influencers hang back behind their crowd and back off when approached.
        const back = dist < 170 ? -0.7 : 0.1;
        moveVx *= back;
        moveVy *= back;
      }

      e.sprite.x += (moveVx + e.vxKnock) * dtSec;
      e.sprite.y += (moveVy + e.vyKnock) * dtSec;
      e.sprite.setFlipX(dx < 0);
      e.sprite.setDepth(10 + e.sprite.y / 400);
      e.shadow.setPosition(e.sprite.x, e.sprite.y + (e.isBoss ? 36 : 18));

      const knockSpeed = Math.hypot(e.vxKnock, e.vyKnock);

      // Accurate building collision footprint so enemies NEVER stand on rooftops!
      for (const b of this.buildings) {
        const bdx = e.sprite.x - b.x;
        const bdy = e.sprite.y - b.y;
        const bd = Math.hypot(bdx, bdy);
        const minD = 76 + e.radius * 0.55;
        if (bd > 0.1 && bd < minD) {
          const bnx = bdx / bd;
          const bny = bdy / bd;
          e.sprite.x = b.x + bnx * minD;
          e.sprite.y = b.y + bny * minD;
          if (!e.isBoss && knockSpeed > 145) {
            const dot = e.vxKnock * bnx + e.vyKnock * bny;
            if (dot < 0) {
              e.vxKnock = (e.vxKnock - 2 * dot * bnx) * 0.7;
              e.vyKnock = (e.vyKnock - 2 * dot * bny) * 0.7;
              soundEngine.playRicochet();
              this.spawnDebrisBurst(e.sprite.x, e.sprite.y, 0xfde047, 4, 120);
              this.damageEnemy(e, i, 12);
              if (!this.enemies[i] || this.enemies[i].id !== e.id) break;
            }
          }
        }
      }
      if (!this.enemies[i] || this.enemies[i].id !== e.id) continue;

      e.vxKnock *= Math.pow(0.05, dtSec);
      e.vyKnock *= Math.pow(0.05, dtSec);
      e.sprite.rotation = knockSpeed > 70 ? Phaser.Math.Clamp(e.vxKnock * 0.0014, -0.35, 0.35) : 0;

      if (dist < e.radius + 17) {
        const label = e.bossDef?.name ?? ENEMIES[e.kind].name;
        this.damagePlayer(e.damage, label.pt, label.en);
      }

      // Shooting & 3 Telegraphed Boss Attack Patterns!
      const def = ENEMIES[e.kind];
      if (def.shoots && def.shootCooldownMs) {
        const mayShoot = e.isBoss || shooters.has(e.id);
        // Capped/off-screen mercenaries hold their shot (timer parks just above the telegraph window).
        if (mayShoot) e.shootTimer -= dtMs;
        else e.shootTimer = Math.max(e.shootTimer, AIM_TELEGRAPH_MS + 300);
        if (!e.isBoss && mayShoot && e.shootTimer > 0 && e.shootTimer <= AIM_TELEGRAPH_MS && dist < 560) {
          // Fair mercenaries: a red aim line for the last 0.4 s before each shot.
          const k = 1 - e.shootTimer / AIM_TELEGRAPH_MS;
          if (!this.hintsSeen.has('aim')) this.showHintOnce('aim');
          const len = Math.min(dist, 340);
          this.aimGfx.lineStyle(1.5 + k * 2, 0xef4444, 0.25 + k * 0.55);
          this.aimGfx.lineBetween(e.sprite.x, e.sprite.y - 14, e.sprite.x + nx * len, e.sprite.y - 14 + ny * len);
        }
        if (e.shootTimer <= 0 && dist < 560) {
          const baseAng = Math.atan2(dy, dx);
          if (e.isBoss) {
            e.shootTimer = 2100;
            const pattern = e.bossPatternIdx % 3;
            e.bossPatternIdx++;
            if (pattern === 0) {
              // Pattern 1: Mala de Dinheiro lunge charge + red shock ring!
              e.bossChargeTimer = 550;
              e.bossChargeVx = Math.cos(baseAng) * 320;
              e.bossChargeVy = Math.sin(baseAng) * 320;
              this.spawnRing(e.sprite.x, e.sprite.y, 95, 0xef4444, 300);
            } else if (pattern === 1) {
              // Pattern 2: Fake News 3-arm rotating spiral volley
              for (let k = 0; k < 9; k++) {
                const ang = baseAng + (k / 9) * Math.PI * 2;
                this.fireEnemyBullet(e.sprite.x, e.sprite.y, ang, 225, bulletDmg + 3);
              }
            } else {
              // Pattern 3: Contrato Superfaturado — summons 2 mercenary escorts
              for (let s = -1; s <= 1; s += 2) {
                this.spawnEnemy('mercenary', false, {
                  x: e.sprite.x + s * 65,
                  y: e.sprite.y + 30,
                });
              }
              this.spawnRing(e.sprite.x, e.sprite.y, 120, 0xfacc15, 360);
            }
          } else {
            e.shootTimer = def.shootCooldownMs;
            e.shootAnimTimerMs = 240;
            this.fireEnemyBullet(e.sprite.x, e.sprite.y, baseAng, 185, bulletDmg);
          }
        }
      }
    }

    this.applyEnemySpatialSeparation();
  }

  private fireEnemyBullet(x: number, y: number, angle: number, speed: number, damage: number) {
    const sprite = this.add.image(x, y, TEXTURE_KEYS.projEnemy).setDepth(30);
    this.projectiles.push({
      sprite,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage,
      radius: 8,
      lifeMs: 2600,
      pierceLeft: 1,
      explosiveRadius: 0,
      fromEnemy: true,
      hitIds: new Set(),
      trailTimer: 0,
      source: 'other',
    });
  }

  private updateProjectiles(dtMs: number, dtSec: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      this.dmgSource = p.source;
      p.lifeMs -= dtMs;
      p.sprite.x += p.vx * dtSec;
      p.sprite.y += p.vy * dtSec;

      if (!p.fromEnemy && p.explosiveRadius > 0) {
        p.trailTimer -= dtMs;
        if (p.trailTimer <= 0) {
          p.trailTimer = 45;
          this.spawnDebrisBurst(p.sprite.x, p.sprite.y, 0xfb923c, 1, 35);
        }
      }

      if (p.lifeMs <= 0) {
        p.sprite.destroy();
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromEnemy) {
        let blocked = false;
        for (const a of this.allies) {
          if (!a.def.blocksBullets) continue;
          if (Math.hypot(a.sprite.x - p.sprite.x, a.sprite.y - p.sprite.y) <= 26) {
            blocked = true;
            this.spawnRing(a.sprite.x, a.sprite.y, 28, 0x34d399, 180);
            soundEngine.playRicochet();
            break;
          }
        }
        if (blocked) {
          p.sprite.destroy();
          this.projectiles.splice(i, 1);
          continue;
        }

        if (Math.hypot(this.player.x - p.sprite.x, this.player.y - p.sprite.y) <= 18 + p.radius) {
          if (this.dashTimerMs > 0) {
            // Dash i-frames: the bullet passes through, and we say so loudly so players learn it.
            if (!this.dashDodgeShown) {
              this.dashDodgeShown = true;
              this.spawnRing(this.player.x, this.player.y, 46, 0xe0f2fe, 220);
              this.spawnFloatingText(this.player.x, this.player.y - 40, this.lang === 'pt' ? 'DESVIOU!' : 'DODGED!', '#e0f2fe', 15);
              soundEngine.playRicochet();
            }
            continue;
          }
          this.damagePlayer(p.damage, 'Tiro de Mercenário', 'Mercenary Fire');
          p.sprite.destroy();
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      let consumed = false;

      for (let pi = this.props.length - 1; pi >= 0; pi--) {
        const prop = this.props[pi];
        if (Math.hypot(prop.x - p.sprite.x, prop.y - p.sprite.y) <= prop.radius + p.radius) {
          if (p.explosiveRadius > 0) {
            this.triggerShockwave(p.sprite.x, p.sprite.y, p.explosiveRadius, p.damage, 210, 0xfb923c, true);
          } else {
            this.damageProp(prop, pi, p.damage);
          }
          consumed = true;
          break;
        }
      }

      if (!consumed) {
        for (let ei = this.enemies.length - 1; ei >= 0; ei--) {
          const e = this.enemies[ei];
          if (p.hitIds.has(e.id)) continue;
          if (Math.hypot(e.sprite.x - p.sprite.x, e.sprite.y - p.sprite.y) <= e.radius + p.radius) {
            p.hitIds.add(e.id);
            if (p.explosiveRadius > 0) {
              this.triggerShockwave(p.sprite.x, p.sprite.y, p.explosiveRadius, p.damage, 220, 0xfb923c, p.explosiveRadius >= 70);
              consumed = true;
              break;
            } else {
              if (p.exposesEnemies) {
                e.exposedSec = Math.max(e.exposedSec, 4.0);
              }
              const kbResist = e.isBoss ? 0.05 : e.isElite ? 0.35 : 1;
              const spd = Math.max(1, Math.hypot(p.vx, p.vy));
              e.vxKnock += (p.vx / spd) * 170 * kbResist;
              e.vyKnock += (p.vy / spd) * 170 * kbResist;
              const hitX = e.sprite.x;
              const hitY = e.sprite.y;
              let projDmg = p.damage;
              if (e.kind === 'enforcer') {
                // Riot shield faces the player: shots arriving from the player's side are mostly blocked.
                const fx = e.sprite.x - this.player.x;
                const fy = e.sprite.y - this.player.y;
                const fd = Math.max(1, Math.hypot(fx, fy));
                if ((p.vx / spd) * (fx / fd) + (p.vy / spd) * (fy / fd) > 0.35) {
                  projDmg = Math.max(1, Math.round(projDmg * 0.25));
                  e.shootAnimTimerMs = 200;
                  this.spawnDebrisBurst(hitX, hitY, 0x93c5fd, 3, 110);
                }
              }
              this.damageEnemy(e, ei, projDmg);

              // Evolution: Rede Elétrica Nacional chain lightning jumps to 2 nearby enemies!
              if (p.chainLightning) {
                let chained = 0;
                for (let ci = this.enemies.length - 1; ci >= 0 && chained < 2; ci--) {
                  const target2 = this.enemies[ci];
                  if (target2.id === e.id) continue;
                  if (Math.hypot(target2.sprite.x - hitX, target2.sprite.y - hitY) <= 170) {
                    this.spawnLightningBolt(hitX, hitY, target2.sprite.x, target2.sprite.y);
                    this.damageEnemy(target2, ci, p.damage * 0.65);
                    chained++;
                  }
                }
              }

              p.pierceLeft--;
              if (p.pierceLeft <= 0) {
                consumed = true;
                break;
              }
            }
          }
        }
      }

      if (consumed) {
        p.sprite.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateHotspots(dtSec: number) {
    let currentFix: HudSnapshot['activeFix'] = null;
    let volunteers = 0;
    for (const a of this.allies) if (a.def.id === 'solar_volunteer') volunteers++;
    const volunteerBonus = 1 + volunteers * 0.16;
    const escalationMult = Math.min(1.4, 1 + this.problemsFixed * 0.03);

    for (let i = this.hotspots.length - 1; i >= 0; i--) {
      const h = this.hotspots[i];
      h.pulsePhase += dtSec * 3.6;
      const dist = Math.hypot(this.player.x - h.x, this.player.y - h.y);
      const inside = dist <= h.radius;

      if (inside) {
        // Contested Hotspot: spawns 2 melee Lobbyists at a fair 260px radius (never instant snipers!)
        if (!h.contestedSpawned) {
          h.contestedSpawned = true;
          for (let d = 0; d < 2; d++) {
            const ang = (d / 2) * Math.PI * 2 + Math.random() * 1.2;
            this.spawnEnemy('lobbyist', false, {
              x: h.x + Math.cos(ang) * 260,
              y: h.y + Math.sin(ang) * 260,
            });
          }
        }

        const effectiveDuration = Math.min(
          FIX_MAX_SEC,
          (h.def.fixDurationSec * FIX_TIME_MULT + 0.6 * this.completedDistrictCount()) * escalationMult,
        );
        const rate = (1 / effectiveDuration) * this.fixSpeedMult * volunteerBonus;
        if (h.stunMs > 0) h.stunMs -= dtSec * 1000;
        else h.progress = Math.min(1, h.progress + rate * dtSec);
        currentFix = {
          action: h.def.actionLabel,
          progress: h.progress,
        };
      } else if (h.progress > 0) {
        h.progress = Math.max(0, h.progress - dtSec * 0.25);
      }

      h.ring.clear();
      const pulse = Math.sin(h.pulsePhase) * 4;
      h.ring.fillStyle(h.def.color, inside ? 0.24 : 0.11);
      h.ring.fillCircle(h.x, h.y, h.radius + pulse);
      h.ring.lineStyle(3.5, h.def.color, inside ? 0.98 : 0.65);
      h.ring.strokeCircle(h.x, h.y, h.radius + pulse);

      if (h.progress > 0.01) {
        h.ring.lineStyle(7, h.stunMs > 0 ? 0xef4444 : 0xfde047, 1);
        h.ring.beginPath();
        h.ring.arc(h.x, h.y, h.radius - 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * h.progress, false);
        h.ring.strokePath();
      }

      h.beacon.setScale(0.76 + Math.sin(h.pulsePhase) * 0.07);

      if (h.progress >= 1) {
        const hx = h.x;
        const hy = h.y;
        const def = h.def;
        const dId = h.districtId;
        h.beacon.destroy();
        h.ring.destroy();
        h.label.destroy();
        this.hotspots.splice(i, 1);

        this.problemsFixed++;
        this.triggerPose('victory', 680);

        // Track named District completion!
        const dp = this.districtProgress[dId];
        const dDef = DISTRICTS_BY_ID[dId];
        dp.fixed++;
        if (!dp.completed && dp.fixed >= dDef.targetFixes) {
          dp.completed = true;
          track('district_done', { district: dId, t: Math.round(this.timeSurvivedSec), n: this.completedDistrictCount(), map: 1 });
          this.transformDistrictBuildings(dId);
          this.score += SCORE_DISTRICT;
          this.triggerPose('victory', 950);
          this.addSolarpunkProgress(8, hx, hy, 560, false);
          const doneCount = this.completedDistrictCount();
          if (doneCount >= 2 && this.reviveToken === 'locked') {
            this.reviveToken = 'ready';
            this.time.delayedCall(2600, () => {
              if (!this.running) return;
              this.showBanner(
                this.lang === 'pt' ? 'O POVO ESTÁ COM VOCÊ: 1 reviver garantido!' : 'THE PEOPLE HAVE YOUR BACK: 1 free revive!',
              );
              this.spawnRing(this.player.x, this.player.y, 160, 0x86efac, 520);
            });
          }
          this.showBanner(
            this.lang === 'pt'
              ? `BAIRRO ILUMINADO: ${dDef.name.pt.toUpperCase()} (${doneCount}/4)!`
              : `DISTRICT LIBERATED: ${dDef.name.en.toUpperCase()} (${doneCount}/4)!`,
          );
        }
        const totalGratitude = Math.round(def.baseGratitude * this.gratitudeMult);
        const starCount = 4;
        const baseStar = Math.floor(totalGratitude / starCount);
        const rem = totalGratitude - baseStar * starCount;
        for (let s = 0; s < starCount; s++) {
          const ang = (s / starCount) * Math.PI * 2 + Math.random() * 0.35;
          const val = baseStar + (s === 0 ? rem : 0);
          this.spawnPickup(hx + Math.cos(ang) * 32, hy + Math.sin(ang) * 32, 'gratitude', val);
        }

        this.score += SCORE_FIX;
        this.lastFixAtSec = this.timeSurvivedSec;
        // Doing good protects you: +16 HP micro-heal + 1.5s Public Trust Shield on every Civic Fix!
        this.hp = Math.min(this.maxHp, this.hp + 16);
        this.shieldSec = Math.max(this.shieldSec, 1.5);
        this.addSolarpunkProgress(def.solarpunkGain, hx, hy, 440, false);
        soundEngine.playGratitudeBurst();
        haptics.trigger('gratitude');

        this.spawnRing(hx, hy, 185, 0xfacc15, 480);
        this.spawnDebrisBurst(hx, hy, 0xfde047, 10, 175);
        this.spawnFloatingText(
          hx,
          hy - 26,
          this.lang === 'pt' ? `+${totalGratitude} ✦ GRATIDÃO!` : `+${totalGratitude} ✦ GRATITUDE!`,
          '#fde047',
          19,
        );
        // Heartfelt Brazilian Citizen Vignette!
        this.showVignette(def.vignette[this.lang]);
        // The replacement hotspot arrives via updateSpawners after the pacing gap, in the same district.
        if (!dp.completed) this.hotspotRefillQueue.push(dId);
        this.nextHotspotAtSec = Math.max(this.nextHotspotAtSec, this.timeSurvivedSec + this.hotspotGapSec());
        this.emitHud();
      }
    }

    this.activeFix = currentFix;
  }

  private updatePickups(dtMs: number, dtSec: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.lifeMs -= dtMs;
      p.bobPhase += dtSec * 5;
      if (p.kind === 'chest') {
        const base = (p.sprite.getData('chestBase') as number) ?? 1;
        p.sprite.setScale(base * (1 + Math.sin(p.bobPhase) * 0.06));
      } else {
        p.sprite.setScale((p.kind === 'gratitude' ? 0.95 : 0.82) + Math.sin(p.bobPhase) * 0.08);
      }
      if (p.lifeMs <= 0) {
        p.sprite.destroy();
        this.pickups.splice(i, 1);
        continue;
      }

      const dx = this.player.x - p.sprite.x;
      const dy = this.player.y - p.sprite.y;
      const dist = Math.hypot(dx, dy);
      const magnetR = p.kind === 'chest' ? 70 : (p.kind === 'gratitude' ? 260 : 200) * this.magnetMult;

      if (dist < magnetR && dist > 1) {
        const pullSpeed = p.kind === 'chest' ? 220 : p.kind === 'gratitude' ? 520 : 440;
        p.sprite.x += (dx / dist) * pullSpeed * dtSec;
        p.sprite.y += (dy / dist) * pullSpeed * dtSec;
      }

      if (dist < (p.kind === 'chest' ? 40 : 28)) {
        if (p.kind === 'chest') {
          this.openMandateChest(p.sprite.x, p.sprite.y);
        } else if (p.kind === 'xp') {
          this.xp += Math.round(p.value * this.xpMult);
          soundEngine.playXpPickup();
          if (this.xp >= this.xpToNext) {
            this.xp -= this.xpToNext;
            this.level++;
            this.triggerPose('victory', 650);
            this.xpToNext = Math.round(this.xpToNext * 1.24 + 24); // v4.7: a touch steeper so evolution #1 lands ~2:30, not ~1:45
            this.openWeaponLevelUpModal();
          }
        } else {
          this.gratitude += p.value;
          this.gratitudeEarned += p.value;
          this.score += p.value * 5;
          soundEngine.playXpPickup();
          haptics.trigger('tap');
        }
        p.sprite.destroy();
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateVisualEffects(dtMs: number, dtSec: number) {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.lifeMs -= dtMs;
      d.vz -= 640 * dtSec;
      d.z += d.vz * dtSec;
      if (d.z < 0) {
        d.z = 0;
        d.vz = -d.vz * 0.45;
        d.vx *= 0.72;
        d.vy *= 0.72;
      }
      d.obj.x += d.vx * dtSec;
      d.obj.y += d.vy * dtSec - d.vz * dtSec * 0.28;
      d.obj.rotation += d.rotSpeed * dtSec;
      d.obj.setAlpha(Math.max(0, d.lifeMs / d.maxLifeMs));
      if (d.lifeMs <= 0) {
        d.obj.destroy();
        this.debris.splice(i, 1);
      }
    }

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.lifeMs -= dtMs;
      g.sprite.setAlpha(Math.max(0, (g.lifeMs / g.maxLifeMs) * 0.52));
      if (g.lifeMs <= 0) {
        g.sprite.destroy();
        this.ghosts.splice(i, 1);
      }
    }

    for (let i = this.decals.length - 1; i >= 0; i--) {
      const d = this.decals[i];
      d.lifeMs -= dtMs;
      d.obj.setAlpha(Math.max(0, (d.lifeMs / d.maxLifeMs) * 0.28));
      if (d.lifeMs <= 0) {
        d.obj.destroy();
        this.decals.splice(i, 1);
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.lifeMs -= dtMs;
      f.text.y += f.vy * dtSec;
      f.text.setAlpha(Math.max(0, f.lifeMs / f.maxLifeMs));
      if (f.lifeMs <= 0) {
        f.text.setVisible(false);
        this.floatingTextPool.push(f.text);
        this.floatingTexts.splice(i, 1);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.lifeMs -= dtMs;
      const t = 1 - Math.max(0, r.lifeMs / r.maxLifeMs);
      const curR = Phaser.Math.Linear(14, r.maxRadius, t);
      r.gfx.clear();
      r.gfx.lineStyle(4.5 * (1 - t) + 1, r.color, Math.max(0, 0.9 * (1 - t)));
      r.gfx.strokeCircle(r.x, r.y, curR);
      if (r.lifeMs <= 0) {
        r.gfx.clear().setVisible(false);
        this.ringGfxPool.push(r.gfx);
        this.rings.splice(i, 1);
      }
    }

    for (let i = this.lightningLines.length - 1; i >= 0; i--) {
      const l = this.lightningLines[i];
      l.lifeMs -= dtMs;
      l.gfx.setAlpha(Math.max(0, l.lifeMs / l.maxLifeMs));
      if (l.lifeMs <= 0) {
        l.gfx.destroy();
        this.lightningLines.splice(i, 1);
      }
    }
  }

  private emitHud() {
    const activeBoss = this.enemies.find((e) => e.isBoss);
    const radarPoints: RadarPoint[] = this.hotspots.map((h) => ({
      nx: h.x / WORLD_SIZE,
      ny: h.y / WORLD_SIZE,
      kind: 'hotspot',
    }));
    if (activeBoss) {
      radarPoints.push({
        nx: activeBoss.sprite.x / WORLD_SIZE,
        ny: activeBoss.sprite.y / WORLD_SIZE,
        kind: 'boss',
      });
    }

    const snapshot: HudSnapshot = {
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      shieldSec: this.shieldSec,
      xp: this.xp,
      xpToNext: this.xpToNext,
      level: this.level,
      gratitude: this.gratitude,
      solarpunkPct: this.solarpunkPct,
      score: Math.round(this.score),
      timeSurvivedSec: this.timeSurvivedSec,
      enemiesDefeated: this.enemiesDefeated,
      problemsFixed: this.problemsFixed,
      alliesCount: this.allies.length,
      maxAllies: MAX_ALLIES,
      activeAllies: this.allies.map((a) => a.def.id),
      dashCooldownRatio: 1 - this.dashCooldownLeftMs / this.dashCooldownMaxMs,
      weapons: { ...this.weaponLevels },
      passives: { ...this.passiveLevels },
      evolvedWeapons: [...this.evolvedWeapons],
      lawsPassed: [...this.passedLaws],
      shop: {
        healCost: this.getHealCost(),
        allyCost: this.getAllyCost(),
        lawCost: this.getLawCost(),
        mutiraoCost: MUTIRAO_COST,
        canPassMoreLaws: this.passedLaws.length < LAWS.length,
        maxAlliesReached: this.allies.length >= MAX_ALLIES,
        healUseful: this.isHealUseful(),
        mutiraoReady: this.mutiraoCooldownLeftMs <= 0 && this.gratitude >= MUTIRAO_COST,
        mutiraoCooldownRatio: 1 - this.mutiraoCooldownLeftMs / MUTIRAO_COOLDOWN_MS,
      },
      boss: activeBoss
        ? {
            name: activeBoss.bossDef?.name ?? ENEMIES[activeBoss.kind].name,
            subtitle: activeBoss.bossDef?.subtitle ?? null,
            hp: activeBoss.hp,
            maxHp: activeBoss.maxHp,
            lockSecLeft: this.bossArenaLock ? Math.max(0, Math.ceil(this.bossArenaLock.timerMs / 1000)) : null,
          }
        : null,
      activeFix: this.activeFix,
      bannerText: this.bannerText,
      vignetteText: this.vignetteText,
      cityName: this.cityName,
      radar: {
        playerNx: this.player.x / WORLD_SIZE,
        playerNy: this.player.y / WORLD_SIZE,
        points: radarPoints,
      },
      districts: DISTRICTS.map((d) => ({
        id: d.id,
        name: d.name,
        short: d.shortName,
        fixed: this.districtProgress[d.id].fixed,
        target: d.targetFixes,
        completed: this.districtProgress[d.id].completed,
      })),
      currentDistrictId: getDistrictIdForPos(this.player.x, this.player.y, HALF_WORLD),
      phase: this.currentPhase(),
      reviveToken: this.reviveToken,
      hintText: this.hintText,
      overtime: this.endlessMode
        ? {
            secLeft: Math.max(0, Math.ceil(OVERTIME_SEC - (this.timeSurvivedSec - this.overtimeStartSec))),
            bank: this.overtimeBank,
          }
        : null,
      autoUpgrade: this.autoUpgrade,
      autoUpgradeToast: this.autoUpgradeToast,
    };

    gameBus.emit('hud:update', snapshot);
  }
}
