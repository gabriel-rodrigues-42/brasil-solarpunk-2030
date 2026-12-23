import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../assetManifest';
import { gameBus } from '../eventBus';
import type {
  AutoUpgradeToast,
  DefeatOverlay,
  DistrictId,
  HudAlert,
  HudSnapshot,
  RevivePromptPayload,
  StartRunConfig,
} from '../types';
import {
  MAPS,
  BASE_ALLY_ART,
  EVENT_ART,
  SHARED_REWARD_ART,
  CANETA_ART,
  getMap,
  type MapArtFile,
  type MapDef,
} from '../../data/maps';
import { ALLIES, allyPool, type AllyDef } from '../../data/allies';
import {
  registerAllyAnimations,
  registerLoadedBaseAnimations,
  registerSkinAnimations,
  skinAnimKey,
} from '../arena/mapArt';
import { applyCameraZoom, computeBaseZoom, getSceneRenderDpr, getSceneWorldZoomPref } from '../shared/camera';
import { SharedInputController } from '../shared/joystick';
import { ActionBuffer, type ActionId } from '../shared/input/InputIntent';
import { SerializedAssetQueue } from '../shared/mapLoader';
import { mapTextureBudget } from '../shared/textureBudget';
import {
  sharedMechanicRegistry,
  type ActiveMechanicInstance,
  type MechanicId,
} from '../shared/mechanics/MapMechanicPlugin';
import type { MotorBody } from '../shared/physics/CharacterMotor';
import { MAP1_ATLAS_FRAMES, MAP1_ATLAS_KEY } from '../map1Atlas';
import { WEAPONS_BY_ID, type WeaponId } from '../../data/weapons';
import { type PassiveId } from '../../data/passives';
import { type LawId } from '../../data/laws';
import { type CosmeticId } from '../../data/cosmetics';
import { ARENA_PERK_CAPS, GEAR_BY_ID, type ArenaGearPerks, type EquippedGearMap } from '../../data/gear';
import { resolveEquippedVisualRig, type EquippedVisualRig } from '../../data/gearVisuals';
import { EXP_TEX } from '../expedition/expeditionAssets';
import { assetUrl } from '../../services/assetUrl';
import { HERO_K } from '../shared/heroMotion';
import { randFloat, randInt, reseedRandom } from '../../services/seed';
import { soundEngine } from '../../services/audio';
import { haptics } from '../../services/haptics';
import { track } from '../../services/analytics';
import type { Lang } from '../../i18n/translations';
import {
  WORLD_SIZE,
  BLOCK_SIZE,
  HALF_WORLD,
  EXIT_GATE_X,
  EXIT_PORTAL_Y,
  BASE_DASH_COOLDOWN_MS,
  COMBO_STEPS,
  HintId,
  HORDE_INTERVAL_SEC,
  HOTSPOT_GAP_BASE_SEC,
  TARGET_WORLD_HEIGHT,
  MIN_WORLD_WIDTH,
  EnemyEntity,
  PendingBossSpawn,
  BossArenaLock,
  DamageSource,
  ProjectileEntity,
  PickupEntity,
  HotspotEntity,
  AllyEntity,
  CityBuilding,
  DestructibleProp,
  DebrisChunk,
  AfterimageGhost,
  FloatingText,
  ExpandingRing,
  LightningLine,
  AmbientPetal,
  hotspotLabelText,
} from '../arena/shared';
import { WorldSystem } from '../arena/systems/WorldSystem';
import { ProgressionSystem } from '../arena/systems/ProgressionSystem';
import { FxSystem } from '../arena/systems/FxSystem';
import { MandateSystem } from '../arena/systems/MandateSystem';
import { BossSystem } from '../arena/systems/BossSystem';
import { EnemySystem } from '../arena/systems/EnemySystem';
import { WeaponSystem } from '../arena/systems/WeaponSystem';
import { ProjectileSystem } from '../arena/systems/ProjectileSystem';
import { PickupSystem } from '../arena/systems/PickupSystem';
import { PlayerSystem } from '../arena/systems/PlayerSystem';
import { HudSystem } from '../arena/systems/HudSystem';
import { HazardSystem } from '../arena/systems/HazardSystem';
import { FireSystem } from '../arena/systems/FireSystem';
import { VoteSystem } from '../arena/systems/VoteSystem';
import { BossSignatureSystem } from '../arena/systems/BossSignatureSystem';
import { EventSystem } from '../arena/systems/EventSystem';
import { COSMETICS_BY_ID, skinTextureKey } from '../../data/cosmetics';
import { allyCapFor, damageBonusFor, passiveSlotsFor, startsWithRevive } from '../../data/rewards';
import { MAX_PASSIVE_SLOTS } from '../../data/passives';
import type { MedalId } from '../../data/medals';
import { pactRewardMult, sanitizePacts, type PactId } from '../../data/pacts';
import type { RelicId } from '../../data/relics';
import { DAILY_DURATION_SEC, type DailyTwistId } from '../../data/dailyChallenge';
import { HERO_SCALE } from '../shared/heroMotion';
import { crashHeartbeat, crashRunEnded } from '../../services/crashLog';

export class ArenaScene extends Phaser.Scene {
  // Systems (src/game/arena/systems): behaviour lives there, run state lives here.
  readonly world = new WorldSystem(this);
  readonly progression = new ProgressionSystem(this);
  readonly fx = new FxSystem(this);
  readonly mandate = new MandateSystem(this);
  readonly bosses = new BossSystem(this);
  readonly enemySys = new EnemySystem(this);
  readonly weapons = new WeaponSystem(this);
  readonly projectileSys = new ProjectileSystem(this);
  readonly pickupSys = new PickupSystem(this);
  readonly playerSys = new PlayerSystem(this);
  readonly hud = new HudSystem(this);
  readonly hazard = new HazardSystem(this);
  readonly fire = new FireSystem(this);
  readonly vote = new VoteSystem(this);
  readonly bossSig = new BossSignatureSystem(this);
  readonly eventSys = new EventSystem(this);

  running = false;
  paused = false;
  lang: Lang = 'pt';
  cosmetic: CosmeticId = 'default';
  auraDrawnKey = '';
  reduceShake = false;
  /** The map being played (districts, deeds, bosses, art skin, hazard). */
  mapDef: MapDef = MAPS.goiania;
  /** Ally hiring rotation for this run (base four + map-clear unlocks). */
  allyPool: AllyDef[] = ALLIES;
  /** Maps this player has cleared (unlocks map-reward allies and weapons). */
  clearedMaps: string[] = [];
  citySlug = 'goiania';
  cityName = 'Goiânia';
  citySeed = 20261207;

  // World visuals
  groundGrey!: Phaser.GameObjects.TileSprite;
  groundSolar!: Phaser.GameObjects.TileSprite;
  plazaGfx!: Phaser.GameObjects.Graphics;
  plazaMedallion!: Phaser.GameObjects.Image;
  exitGateGfx?: Phaser.GameObjects.Graphics;
  exitGateLabel?: Phaser.GameObjects.Text;
  exitPortalLabel?: Phaser.GameObjects.Text;
  lightOverlay!: Phaser.GameObjects.Rectangle;
  buildings: CityBuilding[] = [];
  trees: { sprite: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image }[] = [];
  props: DestructibleProp[] = [];
  lampGlows: Phaser.GameObjects.Image[] = [];
  petals: AmbientPetal[] = [];
  decals: { obj: Phaser.GameObjects.Arc; lifeMs: number; maxLifeMs: number }[] = [];
  lastCullX = -9999;
  lastCullY = -9999;

  // Player & momentum
  player!: Phaser.GameObjects.Sprite;
  playerSilhouette!: Phaser.GameObjects.Image;
  playerShadow!: Phaser.GameObjects.Image;
  playerAura!: Phaser.GameObjects.Graphics;
  pointerArrow!: Phaser.GameObjects.Graphics;
  playerBaseScale = HERO_SCALE;
  playerCastPoseMs = 0;
  playerMajorCastMs = 0;
  playerVictoryPoseMs = 0;
  playerVx = 0;
  playerVy = 0;
  playerBody: MotorBody = { x: HALF_WORLD, y: HALF_WORLD, vx: 0, vy: 0, kx: 0, ky: 0, r: 18 };
  actionBuffer = new ActionBuffer();
  simNowMs = 0;
  inputCtrl?: SharedInputController;
  hp = 100;
  maxHp = 100;
  shieldSec = 0;
  invulnMs = 0;
  xp = 0;
  xpToNext = 55;
  level = 1;
  gratitude = 0;
  gratitudeEarned = 0;
  solarpunkPct = 0;
  reachedSolarpunk100 = false;
  exitSanctuaryOpen = false;
  exitPortalTriggered = false;
  victoryOffered = false;
  /** True during the 1.7 s celebration between 100% and opening the victory modal. */
  victoryPending = false;
  /** True while the victory modal is open: nothing may unpause the world until the player picks. */
  victoryHold = false;
  defeatPending: {
    msLeft: number;
    isVictoryEnd: boolean;
    dailyFinishedByTime: boolean;
    overlay: DefeatOverlay;
  } | null = null;
  revivePrompt: RevivePromptPayload | null = null;
  endlessMode = false;
  /** Mandato Livre: no victory card; at 100% the run rolls straight into endless escalation. */
  freeMandate = false;
  /** Revive token earned by deeds (2nd district liberated). */
  reviveToken: 'locked' | 'ready' | 'used' = 'locked';
  /** True if the free auto-revive was consumed during this run. */
  reviveUsed = false;
  /** Starting weapon chosen for this run. */
  startingWeapon: WeaponId = 'solar_pulse';
  /** Active hard-mode pacts for this run (v6.4). */
  activePacts: PactId[] = [];
  /** Daily Challenge ("Desafio do Dia", v6.6) run state. */
  isDaily = false;
  dailyDayKey = '';
  dailyTwists: DailyTwistId[] = [];
  dailyDurationSec = DAILY_DURATION_SEC;
  dailyIsPractice = false;
  /** Medals already earned (persisted + earned this run) to avoid duplicate emits. */
  earnedMedals = new Set<MedalId>();
  /** Tier-2 meta perk state for this run. */
  freeRerollsLeft = 0;
  levelUpCardCount = 3;
  lawCostMult = 1;
  lastDamageSourcePt = 'Lobistas & Mercenários';
  lastDamageSourceEn = 'Lobbyists & Mercenaries';
  score = 0;
  timeSurvivedSec = 0;
  /** Difficulty clock (see THREAT_* constants); all enemy scaling reads this, not timeSurvivedSec. */
  threatSec = 0;
  bossesDefeated = 0;
  chestsOpened = 0;
  /** Current damage attribution; set before each weapon/ally/projectile deals damage. */
  dmgSource: DamageSource = 'other';
  damageBySource: Partial<Record<DamageSource, number>> = {};
  lastFixAtSec = 0;
  enemiesDefeated = 0;
  problemsFixed = 0;

  // Dash, OLÉ! perfect dodge, combo, hit-stop & footsteps
  hitStopMs = 0;
  dashTimerMs = 0;
  dashElapsedMs = 0;
  dashCooldownLeftMs = 0;
  dashCooldownMaxMs = BASE_DASH_COOLDOWN_MS;
  dashGhostTimerMs = 0;
  oleBurstMs = 0;
  slowMoMs = 0;
  slowMoScale = 1;
  oleFlashRect?: Phaser.GameObjects.Rectangle;
  oleFlashMs = 0;
  comboStep = 0;
  comboSeq = 0;
  comboDir: 'up' | 'down' | null = null;
  footstepDustTimerMs = 0;
  dashDirX = 1;
  dashDirY = 0;
  lastMoveX = 1;
  lastMoveY = 0;
  stridePhase = 0;

  // Mutirão Ultimate
  mutiraoCooldownLeftMs = 0;

  // Modifiers (Laws + Projetos de Bairro meta perks)
  fixSpeedMult = 1;
  magnetMult = 1;
  enemySlowPct = 0;
  fireRateMult = 1;
  moveSpeedMult = 1;
  dashShockwave = false;
  /** 4-piece Biome Set bonus (disabled in Daily Challenge): OLÉ! unleashes a wind knockback pulse. */
  oleWindBurst = false;
  equippedGear: EquippedGearMap = {};
  equippedVisualRig: EquippedVisualRig = resolveEquippedVisualRig({});
  playerCapeSprite!: Phaser.GameObjects.Image;
  playerGearGfx!: Phaser.GameObjects.Graphics;
  private appliedGearHp = 0;
  private appliedGearDmgPct = 0;
  private appliedGearDashPct = 0;
  private appliedGearMagPct = 0;
  damageMult = 1;
  /** Ladder rewards (see data/rewards.ts): ally slots and item slots grow with every map cleared. */
  maxAllies = 2;
  maxPassiveSlots = MAX_PASSIVE_SLOTS;
  xpMult = 1;
  hpRegenPerSec = 0;
  extraProjectiles = 0;
  gratitudeMult = 1;
  allyDamageMult = 1;

  // Relics (v6.5 Item 5) & map-specific law modifiers (v6.5 Item 9)
  ownedRelics: RelicId[] = [];
  fixGratitudeMult = 1;
  enemyGratDropChance = 0;
  districtBonusPct = 0;
  districtBonusHeal = 0;
  floodDurationMult = 1;
  floodDrainRadiusBonus = 0;
  floodPeriodMult = 1;
  floodSlowResist = 0;
  fireSpreadMult = 1;
  fireExtinguishMult = 1;
  campIgnitePeriodMult = 1;
  campDamageMult = 1;
  fireDrainMult = 1;
  zoneCaptureMult = 1;
  zoneVoteGainMult = 1;
  zoneFlipSlowMult = 1;
  flipperGapMult = 1;

  // Shop scaling & choice rerolls
  healPurchases = 0;
  passedLaws: LawId[] = [];
  activeChoiceKind: 'weapon' | 'law' | null = null;
  rerollCount = 0;

  // Weapons & evolutions
  weaponLevels: Partial<Record<WeaponId, number>> = {};
  passiveLevels: Partial<Record<PassiveId, number>> = {};
  /** Passive-driven multipliers (Bandeira, Colete). */
  areaMult = 1;
  armor = 0;
  evolvedWeapons = new Set<WeaponId>();
  weaponCooldowns: Record<WeaponId, number> = Object.fromEntries(
    Object.keys(WEAPONS_BY_ID).map((id) => [id, 0]),
  ) as Record<WeaponId, number>;
  orbitBladeSprites: Phaser.GameObjects.Image[] = [];
  /** Transient tweened weapon visuals (trams, planes, bombs) destroyed on run reset/restart. */
  transientObjects: Set<Phaser.GameObjects.GameObject> = new Set();
  /** Ciclovia Solar trail segments, drawn into one ground-level Graphics. */
  trailSegs: { x: number; y: number; lifeMs: number }[] = [];
  trailGfx!: Phaser.GameObjects.Graphics;
  /** Esquadrilha da Chuva (evolved Avião-Tanque) rain puddles: slow enemies −40% & extinguish fires for 4 s. */
  rainPuddles: { x: number; y: number; radius: number; lifeMs: number; maxLifeMs: number; extAccMs: number }[] = [];
  rainPuddleGfx!: Phaser.GameObjects.Graphics;
  /** Mercenary aim telegraph lines, redrawn each frame. */
  aimGfx!: Phaser.GameObjects.Graphics;
  dashDodgeShown = false;
  trailTickMs = 0;
  orbitBladeAngle = 0;
  orbitBladeHitCooldowns = new Map<number, number>();

  // Entities
  nextId = 1;
  enemies: EnemyEntity[] = [];
  projectiles: ProjectileEntity[] = [];
  pickups: PickupEntity[] = [];
  hotspots: HotspotEntity[] = [];
  allies: AllyEntity[] = [];
  debris: DebrisChunk[] = [];
  ghosts: AfterimageGhost[] = [];
  floatingTexts: FloatingText[] = [];
  rings: ExpandingRing[] = [];
  /** Hidden, reusable effect objects: avoids per-hit GameObject allocation/GC churn. */
  floatingTextPool: Phaser.GameObjects.Text[] = [];
  debrisRectPool: Phaser.GameObjects.Rectangle[] = [];
  debrisArcPool: Phaser.GameObjects.Arc[] = [];
  decalPool: Phaser.GameObjects.Arc[] = [];
  ghostPool: Phaser.GameObjects.Image[] = [];
  ringsGfx!: Phaser.GameObjects.Graphics;
  lightningGfx!: Phaser.GameObjects.Graphics;
  lightningLines: LightningLine[] = [];
  pendingBoss: PendingBossSpawn | null = null;
  bossArenaLock: BossArenaLock | null = null;

  // Spawners & narrative toasts
  enemySpawnTimerMs = 0;
  nextHordeAtSec = HORDE_INTERVAL_SEC;
  nextEliteAtSec = 60;
  nextBossStageIdx = 0;
  nextHotspotAtSec = 0;
  /** Districts whose hotspot was just fixed: refills go back there so a district can be finished in one visit. */
  hotspotRefillQueue: DistrictId[] = [];
  /** Run time (s) when the last boss died; -Infinity before the first. */
  lastBossDefeatedAtSec = Number.NEGATIVE_INFINITY;
  /** Run time (s) when the last arena lock ended; a new lock can't start within ARENA_LOCK_COOLDOWN_SEC. */
  lastArenaLockEndedAtSec = Number.NEGATIVE_INFINITY;
  endlessBossTimerSec = 105;
  overtimeStartSec = 0;
  overtimeSteps = 0;
  overtimeBank = 0;
  hintsSeen = new Set<HintId>();
  hintText: string | null = null;
  hintTimerMs = 0;
  hudEmitTimerMs = 0;
  bannerText: string | null = null;
  bannerTimerMs = 0;
  vignetteText: string | null = null;
  vignetteTimerMs = 0;
  alerts: (HudAlert & { ms: number })[] = [];
  alertSeq = 0;
  newsLog: string[] = [];
  autoUpgrade = true;
  autoUpgradeToast: AutoUpgradeToast | null = null;
  autoUpgradeToastMs = 0;
  districtProgress: Record<DistrictId, { fixed: number; completed: boolean }> = {
    nw: { fixed: 0, completed: false },
    ne: { fixed: 0, completed: false },
    sw: { fixed: 0, completed: false },
    se: { fixed: 0, completed: false },
  };
  activeFix: HudSnapshot['activeFix'] = null;

  // Input
  cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  wasd!: {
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
  joyPointerId: number | null = null;
  joyOriginX = 0;
  joyOriginY = 0;
  joyVecX = 0;
  joyVecY = 0;
  joyGfx!: Phaser.GameObjects.Graphics;

  unsubs: (() => void)[] = [];
  private resizeHandler: (() => void) | null = null;
  private groundFollowHandler: (() => void) | null = null;
  private assetQueue!: SerializedAssetQueue;
  private activeMechanics: ActiveMechanicInstance[] = [];

  constructor() {
    super({ key: 'ArenaScene' });
  }

  private ensureArenaMechanicPlugins() {
    if (!sharedMechanicRegistry.has('flood')) {
      sharedMechanicRegistry.register<ArenaScene>({
        id: 'flood',
        create: (ctx) => ctx.host as ArenaScene,
        update: (s, dtSec) => s.hazard.update(dtSec),
        modifyMove: (s, x, y, isPlayer) => ({ speedMult: s.hazard.speedMult(x, y, isPlayer) }),
        destroy: () => {},
      });
    }
    if (!sharedMechanicRegistry.has('fire')) {
      sharedMechanicRegistry.register<ArenaScene>({
        id: 'fire',
        create: (ctx) => ctx.host as ArenaScene,
        update: (s, dtSec) => s.fire.update(dtSec),
        destroy: () => {},
      });
    }
    if (!sharedMechanicRegistry.has('vote')) {
      sharedMechanicRegistry.register<ArenaScene>({
        id: 'vote',
        create: (ctx) => ctx.host as ArenaScene,
        update: (s, dtSec) => {
          if (s.running) s.vote.update(dtSec);
        },
        destroy: () => {},
      });
    }
  }

  create() {
    this.running = false;
    this.paused = false;
    this.pauseSynced = false;
    this.joyPointerId = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.petals = [];
    this.actionBuffer.clear();
    this.simNowMs = 0;
    this.playerBody = { x: HALF_WORLD, y: HALF_WORLD, vx: 0, vy: 0, kx: 0, ky: 0, r: 18 };
    this.assetQueue = new SerializedAssetQueue(this);
    this.ensureArenaMechanicPlugins();
    sharedMechanicRegistry.unmountAll(this.activeMechanics);

    this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);

    // Viewport-sized scrollFactor(0) ground layers keep VRAM flat (~4–16 MB instead of 48–99 MB at 2× world size).
    this.groundGrey = this.add
      .tileSprite(
        this.scale.width * 0.5,
        this.scale.height * 0.5,
        this.scale.width + 16,
        this.scale.height + 16,
        TEXTURE_KEYS.cityBlockDark,
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(0);
    this.groundSolar = this.add
      .tileSprite(
        this.scale.width * 0.5,
        this.scale.height * 0.5,
        this.scale.width + 16,
        this.scale.height + 16,
        TEXTURE_KEYS.cityBlockSolar,
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(1)
      .setAlpha(0);

    // Light screen-space golden flash for OLÉ! perfect dodges (v6.2) — created before initial updateCameraZoom().
    this.oleFlashRect = this.add
      .rectangle(0, 0, this.scale.width, this.scale.height, 0xfef08a, 1)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(92)
      .setAlpha(0);

    this.updateCameraZoom();
    this.resizeHandler = () => this.updateCameraZoom();
    this.scale.on('resize', this.resizeHandler);
    this.groundFollowHandler = () => this.syncGroundPosition();
    this.cameras.main.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this.groundFollowHandler);

    this.plazaGfx = this.add.graphics().setDepth(2);
    this.exitGateGfx = this.add.graphics().setDepth(4.2);
    this.exitGateLabel = this.add
      .text(EXIT_GATE_X, 46, '', {
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
        fontSize: '13px',
        fontStyle: '900',
        color: '#fef08a',
        stroke: '#051410',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(74)
      .setVisible(false);
    this.exitPortalLabel = this.add
      .text(EXIT_GATE_X, EXIT_PORTAL_Y - 82, '', {
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
        fontSize: '14px',
        fontStyle: '900',
        color: '#a7f3d0',
        stroke: '#051410',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(74)
      .setVisible(false);
    const initialPlaza = this.textures.exists(TEXTURE_KEYS.plazaMedallion)
      ? TEXTURE_KEYS.plazaMedallion
      : TEXTURE_KEYS.shadowOval;
    this.plazaMedallion = this.add
      .image(HALF_WORLD, HALF_WORLD, initialPlaza)
      .setDepth(2.5)
      .setScale(0.72)
      .setVisible(this.textures.exists(TEXTURE_KEYS.plazaMedallion));
    this.world.drawCentralPlaza(0);

    this.lampGlows = [];
    for (let x = BLOCK_SIZE; x < WORLD_SIZE; x += BLOCK_SIZE * 2) {
      for (let y = BLOCK_SIZE; y < WORLD_SIZE; y += BLOCK_SIZE * 2) {
        this.lampGlows.push(
          this.add
            .image(x + 68, y + 68, TEXTURE_KEYS.lampGlow)
            .setDepth(3)
            .setScale(1.65)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setAlpha(0.5),
        );
      }
    }

    this.ringsGfx = this.add.graphics().setDepth(32);
    this.lightningGfx = this.add.graphics().setDepth(36);

    this.playerShadow = this.add
      .image(HALF_WORLD, HALF_WORLD + 20, TEXTURE_KEYS.shadowOval)
      .setDepth(5)
      .setScale(0.82);
    this.playerAura = this.add.graphics().setDepth(6);
    this.auraDrawnKey = '';
    this.player = this.add
      .sprite(HALF_WORLD, HALF_WORLD, TEXTURE_KEYS.player, 0)
      .setScale(this.playerBaseScale)
      .setOrigin(0.5, 0.78)
      .setDepth(15);
    this.player.play('gabriel_idle');
    this.playerCapeSprite = this.add
      .image(HALF_WORLD, HALF_WORLD, TEXTURE_KEYS.shadowOval)
      .setOrigin(0.5, 0.14)
      .setDepth(14.9)
      .setVisible(false);
    this.playerGearGfx = this.add.graphics().setDepth(15.1);

    // X-ray silhouette drawn cleanly when Gabriel walks behind a tall building
    this.playerSilhouette = this.add
      .image(HALF_WORLD, HALF_WORLD, TEXTURE_KEYS.player, 0)
      .setScale(this.playerBaseScale)
      .setOrigin(0.5, 0.78)
      .setTintFill(0x34d399)
      .setAlpha(0)
      .setDepth(82);

    this.pointerArrow = this.add.graphics().setDepth(84);
    this.rainPuddleGfx = this.add.graphics().setDepth(3.2);
    this.trailGfx = this.add.graphics().setDepth(4);
    this.aimGfx = this.add.graphics().setDepth(8);
    this.cameras.main.startFollow(this.player, true, 0.11, 0.11);

    // World-space lighting tint (immune to camera zoom distortion!). MULTIPLY keeps colours
    // saturated: the old normal-blend navy wash greyed every sprite by up to 31%.
    this.lightOverlay = this.add
      .rectangle(HALF_WORLD, HALF_WORLD - 150, WORLD_SIZE + 400, WORLD_SIZE + 800, 0xb9cde6, 0.3)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setDepth(86);

    // Unified dual-first input controller (touch-only joystick, desktop keyboard/mouse aim, Gamepad API)
    this.joyGfx = this.add.graphics().setDepth(95);
    this.inputCtrl = new SharedInputController(this, () => this.running && !this.paused, TARGET_WORLD_HEIGHT, {
      showMouseReticle: false,
      onAction: (action: ActionId) => {
        if (action === 'pause') {
          if (this.running && !this.victoryHold && !this.revivePrompt && !this.defeatPending) {
            gameBus.emit('ui:toggle_pause');
          }
          return;
        }
        if (action === 'map') {
          if (this.running && !this.paused) gameBus.emit('ui:toggle_map');
          return;
        }
        if (action === 'dash') this.bufferDash();
        else if (action === 'ultimate') this.bufferDash();
        else if (action === 'heal') this.progression.tryBuyHeal();
        else if (action === 'skill1') this.progression.tryBuyAlly();
        else if (action === 'skill2') this.progression.tryOpenLawShop();
        else if (action === 'skill3') this.progression.tryTriggerMutirao();
      },
    });

    for (let i = 0; i < 28; i++) {
      const key = i % 3 === 0 ? TEXTURE_KEYS.petalPink : TEXTURE_KEYS.petalYellow;
      const sp = this.add
        .image(randInt(80, WORLD_SIZE - 80), randInt(80, WORLD_SIZE - 80), key)
        .setDepth(85)
        .setAlpha(0.06)
        .setScale(randFloat(0.75, 1.3));
      this.petals.push({
        sprite: sp,
        vx: randFloat(14, 34),
        vy: randFloat(10, 24),
        swayPhase: randFloat(0, Math.PI * 2),
        rotSpeed: randFloat(-2.2, 2.2),
      });
    }

    this.setupInputs();
    this.bindBusEvents();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.shutdown());
    gameBus.emit('scene:ready');
    gameBus.emit('mode:ready', 'arena');
  }

  /** Base zoom for this screen × the player's Game size (Settings). `animate` eases live setting changes. */
  updateCameraZoom(animate = false) {
    if (!this.cameras?.main) return;
    const base = computeBaseZoom(
      this.scale.width,
      this.scale.height,
      getSceneRenderDpr(this),
      TARGET_WORLD_HEIGHT,
      MIN_WORLD_WIDTH,
    );
    applyCameraZoom(this, base * getSceneWorldZoomPref(this), animate, () => this.syncGroundSize());
    if (this.oleFlashRect?.scene) {
      this.oleFlashRect.setSize(this.scale.width, this.scale.height);
    }
    this.syncGroundSize();
  }

  private syncGroundSize() {
    const cam = this.cameras?.main;
    if (!cam) return;
    const sw = this.scale.width;
    const sh = this.scale.height;
    const zoom = Math.max(0.1, cam.zoom || 1);
    const gw = Math.ceil(sw / zoom) + 16;
    const gh = Math.ceil(sh / zoom) + 16;
    for (const g of [this.groundGrey, this.groundSolar]) {
      if (!g?.scene) continue;
      g.setPosition(sw * 0.5, sh * 0.5).setSize(gw, gh);
    }
    this.syncGroundPosition();
  }

  private syncGroundPosition() {
    const cam = this.cameras?.main;
    if (!cam) return;
    const midX = cam.midPoint.x;
    const midY = cam.midPoint.y;
    for (const g of [this.groundGrey, this.groundSolar]) {
      if (!g?.scene) continue;
      g.tilePositionX = midX - g.width * 0.5;
      g.tilePositionY = midY - g.height * 0.5;
    }
  }

  /** Active civic & OLÉ! combo multiplier (×1.0 to ×2.0). */
  get comboMult(): number {
    return COMBO_STEPS[this.comboStep];
  }

  hasPact(id: PactId): boolean {
    return this.activePacts.includes(id);
  }

  hasDailyTwist(id: DailyTwistId): boolean {
    return this.isDaily && this.dailyTwists.includes(id);
  }

  /** Boss arrival time multiplier (0.65 when Daily Challenge `early_bosses` twist is active). */
  get bossTimeScale(): number {
    return this.hasDailyTwist('early_bosses') ? 0.65 : 1;
  }

  /** Additive score & gratitude multiplier from active hard-mode pacts (1.0 / 1.25 / 1.5 / 1.75). */
  get pactRewardMult(): number {
    return pactRewardMult(this.activePacts);
  }

  get enemySpeedPactMult(): number {
    return (this.hasPact('fast_enemies') ? 1.25 : 1) * (this.hasDailyTwist('fast_enemies') ? 1.2 : 1);
  }

  get bossHpPactMult(): number {
    return this.hasPact('tough_bosses') ? 1.5 : 1;
  }

  get noRevivePact(): boolean {
    return this.hasPact('no_revive_hazards');
  }

  get hazardSpeedPactMult(): number {
    const pactMult = this.hasPact('no_revive_hazards') ? 1.25 : 1;
    const tideMult = this.hasDailyTwist('fast_tide') && this.mapDef.hazard === 'flood' ? 2 : 1;
    return pactMult * tideMult;
  }

  /** Emits a medal unlock once per medal across the player's profile. */
  checkMedal(id: MedalId) {
    if (this.earnedMedals.has(id)) return;
    this.earnedMedals.add(id);
    gameBus.emit('medal:earned', { id, mapOrder: this.mapDef.order });
  }

  /** Step combo up by 1 (capped at ×2.0) and bump seq so the HUD flame chip pops. */
  stepComboUp() {
    if (this.comboStep < COMBO_STEPS.length - 1) this.comboStep++;
    this.comboSeq++;
    this.comboDir = 'up';
    if (this.comboMult >= 2) this.checkMedal('combo_max');
  }

  /** Taking damage drops combo by 1 step (not a full reset) and triggers the HUD shake. */
  stepComboDown() {
    if (this.comboStep > 0) {
      this.comboStep--;
      this.comboSeq++;
      this.comboDir = 'down';
    }
  }

  addScore(base: number): number {
    const pts = base * this.comboMult * this.pactRewardMult;
    this.score += pts;
    return pts;
  }

  addGratitude(base: number): number {
    const amt = Math.max(1, Math.round(base * this.comboMult * this.pactRewardMult * this.eventSys.gratitudeMult));
    this.gratitude += amt;
    this.gratitudeEarned += amt;
    return amt;
  }

  shutdown() {
    this.running = false;
    this.paused = false;
    this.pauseSynced = false;
    soundEngine.setBossActive(false, true);
    soundEngine.stopMusic();
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    if (this.resizeHandler) {
      this.scale.off('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.groundFollowHandler && this.cameras?.main) {
      this.cameras.main.off(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, this.groundFollowHandler);
      this.groundFollowHandler = null;
    }
    this.assetQueue?.clear();
    sharedMechanicRegistry.unmountAll(this.activeMechanics);
    this.actionBuffer.clear();
    this.inputCtrl?.destroy();
    this.inputCtrl = undefined;
    this.clearRunEntities();
    this.petals = [];
    this.lampGlows = [];
    this.buildings = [];
    this.trees = [];
    this.props = [];
    this.oleFlashRect = undefined;
  }

  setupInputs() {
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
      kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT).on('down', () => this.bufferDash());
      kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q).on('down', () => this.progression.tryTriggerMutirao());
      kb.addKey(Phaser.Input.Keyboard.KeyCodes.L).on('down', () => this.progression.tryOpenLawShop());

      this.wasd.SPACE.on('down', () => this.bufferDash());
      this.wasd.ONE.on('down', () => this.progression.tryBuyHeal());
      this.wasd.TWO.on('down', () => this.progression.tryBuyAlly());
      this.wasd.THREE.on('down', () => this.progression.tryOpenLawShop());
      this.wasd.FOUR.on('down', () => this.progression.tryTriggerMutirao());
    }
  }

  bufferDash() {
    if (!this.running || this.paused) return;
    this.actionBuffer.press('dash', this.simNowMs);
    this.actionBuffer.consume('dash', this.simNowMs, () => this.playerSys.tryDash());
  }

  drawJoystick(_curX: number, _curY: number) {
    // Delegated to SharedInputController (touch-only floating joystick with dynamic origin).
  }

  bindBusEvents() {
    this.unsubs.push(
      gameBus.on('cmd:start', (cfg: StartRunConfig) => this.startNewRun(cfg)),
      gameBus.on('cmd:pause', (p: boolean) => {
        this.paused = p || this.victoryHold;
        if (p) {
          this.joyPointerId = null;
          this.joyVecX = 0;
          this.joyVecY = 0;
          this.joyGfx.clear();
          this.inputCtrl?.reset();
          this.actionBuffer.clear();
          soundEngine.stopMusic();
        } else if (this.running && !this.victoryHold && !this.victoryPending) {
          soundEngine.startMusic();
        }
      }),
      gameBus.on('cmd:dash', () => this.bufferDash()),
      gameBus.on('cmd:buy_heal', () => this.progression.tryBuyHeal()),
      gameBus.on('cmd:buy_ally', () => this.progression.tryBuyAlly()),
      gameBus.on('cmd:open_law_shop', () => this.progression.tryOpenLawShop()),
      gameBus.on('cmd:trigger_mutirao', () => this.progression.tryTriggerMutirao()),
      gameBus.on('cmd:reroll_choice', () => this.progression.tryRerollChoice()),
      gameBus.on('cmd:pick_weapon', (wId) => this.progression.applyWeaponChoice(wId)),
      gameBus.on('cmd:pick_passive', (pId) => this.progression.applyPassiveChoice(pId)),
      gameBus.on('cmd:pick_law', (lId) => this.progression.applyLawChoice(lId)),
      gameBus.on('cmd:pick_relic', (rId) => this.eventSys.buyRelic(rId)),
      gameBus.on('cmd:close_relic_modal', () => this.eventSys.closeRelicModal()),
      gameBus.on('cmd:continue_endless', () => {
        this.endlessMode = true;
        this.exitSanctuaryOpen = false;
        this.exitPortalTriggered = false;
        this.shieldSec = 3;
        this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
        if (this.player.y < 110) {
          this.player.y = 110;
          this.playerBody.y = 110;
        }
        this.world.drawCentralPlaza(1);
        this.world.updateExitGate(this.timeSurvivedSec);
        this.overtimeStartSec = this.timeSurvivedSec;
        this.overtimeSteps = 0;
        this.overtimeBank = 0;
        this.endlessBossTimerSec = 40;
        this.victoryPending = false;
        this.victoryHold = false;
        this.paused = false;
        soundEngine.startMusic();
        track('overtime_start', { t: Math.round(this.timeSurvivedSec) });
        this.fx.showBanner(
          this.lang === 'pt'
            ? 'PRORROGAÇÃO! 3 min — o bônus cresce a cada 30 s!'
            : 'OVERTIME! 3 min — the bonus grows every 30 s!',
          '⏱️',
        );
        this.hud.emitHud();
      }),
      gameBus.on('cmd:finish_victory', () => this.finalizeRun(true)),
      gameBus.on('cmd:set_cosmetic', (c) => {
        this.cosmetic = c;
        this.applyCosmeticTint();
      }),
      gameBus.on('cmd:set_lang', (l) => {
        this.lang = l;
        this.hotspots.forEach((h) => {
          h.label.setText(hotspotLabelText(this.mapDef.districtsById[h.districtId], h.def, l));
        });
      }),
      gameBus.on('cmd:set_reduce_shake', (r) => {
        this.reduceShake = r;
      }),
      gameBus.on('cmd:set_world_zoom', (z) => {
        this.registry.set('worldZoom', z);
        this.updateCameraZoom(true);
      }),
      gameBus.on('cmd:set_auto_upgrade', (enabled) => {
        this.autoUpgrade = enabled;
        this.hud.emitHud();
      }),
      gameBus.on('cmd:gear_updated', ({ equippedGear, gearPerks }) => {
        this.equippedGear = { ...equippedGear };
        this.refreshGearVisuals();
        if (this.running) {
          this.applyLiveGearPerks(gearPerks);
          this.drawInGameGearRig();
          this.hud.emitHud();
        }
      }),
      gameBus.on('cmd:confirm_revive', () => {
        if (!this.revivePrompt || !this.running) return;
        const cause = this.revivePrompt.cause;
        this.revivePrompt = null;
        this.paused = false;
        soundEngine.startMusic();
        if (cause === 'hp') this.playerSys.revivedByThePeople();
        else this.playerSys.revivedForMeter(cause);
      }),
      gameBus.on('cmd:decline_revive', () => {
        if (!this.revivePrompt || !this.running) return;
        this.revivePrompt = null;
        this.paused = false;
        if (this.endlessMode) track('overtime_end', { survived: false, bank: this.overtimeBank });
        this.finalizeRun(this.isDaily ? false : this.endlessMode, false);
      }),
    );
  }

  private refreshGearVisuals() {
    this.equippedVisualRig = resolveEquippedVisualRig({
      visor: this.equippedGear.visor ? GEAR_BY_ID[this.equippedGear.visor] : undefined,
      mantle: this.equippedGear.mantle ? GEAR_BY_ID[this.equippedGear.mantle] : undefined,
      tool: this.equippedGear.tool ? GEAR_BY_ID[this.equippedGear.tool] : undefined,
      emblem: this.equippedGear.emblem ? GEAR_BY_ID[this.equippedGear.emblem] : undefined,
    });
  }

  private applyLiveGearPerks(gp: ArenaGearPerks | null) {
    const active = this.isDaily ? null : gp;
    const nextHp = active ? Math.min(ARENA_PERK_CAPS.bonusMaxHp, Math.max(0, active.bonusMaxHp)) : 0;
    const nextDmg = active ? Math.min(ARENA_PERK_CAPS.damageBonusPct, Math.max(0, active.damageBonusPct)) : 0;
    const nextDash = active ? Math.min(ARENA_PERK_CAPS.dashCdReductionPct, Math.max(0, active.dashCdReductionPct)) : 0;
    const nextMag = active ? Math.min(ARENA_PERK_CAPS.magnetBonusPct, Math.max(0, active.magnetBonusPct)) : 0;

    const hpMult = (this.hasDailyTwist('glass_cannon') ? 0.75 : 1) * (this.hasPact('fragile_mandate') ? 0.75 : 1);
    const hpDelta = Math.round((nextHp - this.appliedGearHp) * hpMult);
    if (hpDelta !== 0) {
      this.maxHp = Math.max(40, this.maxHp + hpDelta);
      this.hp = Math.max(1, Math.min(this.maxHp, this.hp + Math.max(0, hpDelta)));
    }
    if (nextDmg !== this.appliedGearDmgPct) {
      this.damageMult *= (1 + nextDmg / 100) / (1 + this.appliedGearDmgPct / 100);
    }
    if (nextDash !== this.appliedGearDashPct) {
      this.dashCooldownMaxMs = Math.max(
        400,
        Math.round(this.dashCooldownMaxMs * ((1 - nextDash / 100) / (1 - this.appliedGearDashPct / 100))),
      );
    }
    if (nextMag !== this.appliedGearMagPct) {
      this.magnetMult = Math.max(0.5, this.magnetMult + (nextMag - this.appliedGearMagPct) / 100);
    }

    this.appliedGearHp = nextHp;
    this.appliedGearDmgPct = nextDmg;
    this.appliedGearDashPct = nextDash;
    this.appliedGearMagPct = nextMag;
    this.oleWindBurst = Boolean(active?.oleWindBurst);
  }

  private heroView(): 'side' | 'front' | 'back' {
    const f = Number(this.player.frame.name);
    if (this.player.texture.key === TEXTURE_KEYS.playerWalk) return f >= 8 ? 'front' : f >= 4 ? 'back' : 'side';
    if (f === 4 || f === 5) return 'back';
    if (f === 0 || f === 7) return 'front';
    return 'side';
  }

  /** Renders equipped Mantle cape and tinted glass Visor onto Gabriel in Arena mode. */
  drawInGameGearRig() {
    if (!this.playerCapeSprite?.scene || !this.playerGearGfx?.scene) return;
    const rig = this.equippedVisualRig;
    const facing = this.player.flipX ? -1 : 1;
    const K = HERO_K;
    const view = this.heroView();
    const x = this.player.x;
    const y = this.player.y;
    const playerDepth = this.player.depth;
    const alpha = this.player.alpha;
    const speedMag = Math.hypot(this.playerVx, this.playerVy);

    if (rig.mantle && this.cosmetic !== 'ipe_cape' && this.textures.exists(EXP_TEX.gearCape)) {
      if (this.playerCapeSprite.texture.key !== EXP_TEX.gearCape) {
        this.playerCapeSprite.setTexture(EXP_TEX.gearCape);
      }
      const running = speedMag > 20;
      const flutter = Math.sin(this.timeSurvivedSec * (running ? 11 : 3.2));
      const backOffsetX = view === 'side' ? -facing * (running ? 8 : 4) * K : 0;
      const capeScaleY = 0.145 * K;
      const capeScaleX = (view === 'side' ? 0.115 : 0.145) * K * (1 + flutter * (running ? 0.06 : 0.025));
      this.playerCapeSprite
        .setVisible(true)
        .setAlpha(alpha)
        .setDepth(view === 'back' ? playerDepth + 0.06 : playerDepth - 0.08)
        .setPosition(x + backOffsetX, y - 42 * K)
        .setScale(capeScaleX, capeScaleY)
        .setRotation(
          view === 'side' ? facing * (running ? 0.22 : 0.08) + flutter * 0.06 : flutter * (running ? 0.05 : 0.02),
        )
        .setTint(rig.mantle.primaryHex);
    } else {
      this.playerCapeSprite.setVisible(false);
    }

    this.playerGearGfx.clear();
    this.playerGearGfx.setDepth(playerDepth + 0.08).setAlpha(alpha);

    if (rig.visor && this.cosmetic !== 'cerrado_visor') {
      const g = this.playerGearGfx;
      const tint = rig.visor.primaryHex;
      // Arena originY is 0.78 on 256px frame → eyes (~52px) sit at (52 - 199.7) = -147.7 * playerBaseScale
      const ey = y - 147 * this.playerBaseScale;
      const rim = Phaser.Display.Color.IntegerToColor(tint).darken(45).color;
      if (view === 'back') {
        g.lineStyle(1.6, rim, 0.85);
        g.lineBetween(x - 11, ey, x + 11, ey);
      } else if (view === 'front') {
        const cx = x + 1.5 * facing;
        const pts = [
          new Phaser.Geom.Point(cx - 12, ey - 2.5),
          new Phaser.Geom.Point(cx + 12, ey - 2.5),
          new Phaser.Geom.Point(cx + 11, ey + 2.5),
          new Phaser.Geom.Point(cx + 2, ey + 3),
          new Phaser.Geom.Point(cx, ey + 1.5),
          new Phaser.Geom.Point(cx - 2, ey + 3),
          new Phaser.Geom.Point(cx - 11, ey + 2.5),
        ];
        g.fillStyle(tint, 0.34);
        g.fillPoints(pts, true);
        g.fillStyle(0xffffff, 0.22);
        g.fillRect(cx - 11, ey - 2.5, 22, 1.6);
        g.lineStyle(1.2, rim, 0.9);
        g.strokePoints(pts, true);
      } else {
        const cx = x + facing * 7.5;
        const pts = [
          new Phaser.Geom.Point(cx - 6.5 * facing, ey - 2.5),
          new Phaser.Geom.Point(cx + 5.5 * facing, ey - 2.5),
          new Phaser.Geom.Point(cx + 5 * facing, ey + 2.5),
          new Phaser.Geom.Point(cx - 5.5 * facing, ey + 2.5),
        ];
        g.fillStyle(tint, 0.36);
        g.fillPoints(pts, true);
        g.lineStyle(1.2, rim, 0.9);
        g.strokePoints(pts, true);
      }
    }
  }

  clearRunEntities() {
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
      h.prop?.destroy();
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
    this.debrisRectPool.forEach((r) => r.destroy());
    this.debrisRectPool = [];
    this.debrisArcPool.forEach((a) => a.destroy());
    this.debrisArcPool = [];
    this.ghosts.forEach((g) => g.sprite.destroy());
    this.ghosts = [];
    this.ghostPool.forEach((g) => g.destroy());
    this.ghostPool = [];
    this.decals.forEach((d) => d.obj.destroy());
    this.decals = [];
    this.decalPool.forEach((d) => d.destroy());
    this.decalPool = [];
    this.floatingTexts.forEach((f) => f.text.destroy());
    this.floatingTexts = [];
    this.floatingTextPool.forEach((t) => t.destroy());
    this.floatingTextPool = [];
    this.rings = [];
    this.ringsGfx?.clear();
    this.rainPuddles = [];
    this.rainPuddleGfx?.clear();
    this.lightningLines = [];
    this.lightningGfx?.clear();
    this.pendingBoss?.gfx.destroy();
    this.pendingBoss = null;
    this.bosses.endArenaLock(false);
    this.eventSys.clearActive();
    this.orbitBladeHitCooldowns.clear();
    // Explicitly kill any previous-run tweens (planes, trams, bombs, stamps), destroy transient objects,
    // and unpause the tween manager so restarting while paused never leaves the new run's tweens frozen.
    this.tweens.killAll();
    this.tweens.resumeAll();
    for (const obj of this.transientObjects) {
      if (obj && obj.scene) obj.destroy();
    }
    this.transientObjects.clear();
    this.time.removeAllEvents();
    this.time.paused = false;
    this.pauseSynced = false;
  }

  /** Serializes on-demand Phaser loader batches via shared SerializedAssetQueue with per-map texture budget tracking. */
  queueLoad(files: readonly MapArtFile[], onDone: () => void, ownerMapId?: string) {
    this.assetQueue.enqueue(files, onDone, ownerMapId);
  }

  /** Unloads previous map VRAM, loads ONLY the target map's frame-1 art, then starts the run. */
  startNewRun(cfg: StartRunConfig) {
    const map = getMap(cfg.mapId);
    // Detach any sprites referencing old map textures before releasing old map VRAM
    this.clearRunEntities();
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
    this.groundGrey?.setTexture(TEXTURE_KEYS.cityBlockDark);
    this.groundSolar?.setTexture(TEXTURE_KEYS.cityBlockSolar);
    this.plazaMedallion?.setTexture(TEXTURE_KEYS.shadowOval).setVisible(false);

    mapTextureBudget.releaseOtherMaps(this, map.id);
    this.queueLoad(
      map.art,
      () => {
        registerLoadedBaseAnimations(this);
        registerSkinAnimations(this, map);
        this.beginRun(cfg, map);
      },
      map.id,
    );
  }

  /** Texture Gabriel is drawn with: his base sheet, or the equipped skin's outfit sheet once loaded. */
  playerTexture: string = TEXTURE_KEYS.player;

  /** Animation key for a base Gabriel animation on the current outfit. */
  playerAnim(base: string) {
    return this.playerTexture === TEXTURE_KEYS.player ? base : skinAnimKey(this.playerTexture, base);
  }

  /** Puts Gabriel in the equipped skin's outfit (loading the sheet the first time), or back in his jacket. */
  applyCosmeticTint() {
    const def = COSMETICS_BY_ID[this.cosmetic];
    const key = def?.sheet ? skinTextureKey(def.id) : null;
    const wear = (tex: string) => {
      this.playerTexture = tex;
      if (tex !== TEXTURE_KEYS.player) {
        for (const base of [
          'gabriel_idle',
          'gabriel_run_side',
          'gabriel_run_up',
          'gabriel_cast',
          'gabriel_dash',
          'gabriel_victory',
        ]) {
          const src = this.anims.get(base);
          const k = skinAnimKey(tex, base);
          if (!src || this.anims.exists(k)) continue;
          this.anims.create({
            key: k,
            frames: src.frames.map((f) => ({ key: tex, frame: f.textureFrame })),
            frameRate: src.frameRate,
            repeat: src.repeat,
          });
        }
      }
      // The golden-suit tint is only a fallback while its sheet is missing.
      if (tex === TEXTURE_KEYS.player && def?.playerTint) this.player?.setTint(def.playerTint);
      else this.player?.clearTint();
      const cur = this.player?.anims.currentAnim?.key ?? 'gabriel_idle';
      const base = cur.includes(':') ? cur.slice(cur.indexOf(':') + 1) : cur;
      this.player?.play(this.playerAnim(base), true);
      this.playerSilhouette?.setTexture(tex, 0);
      this.auraDrawnKey = '';
    };
    if (!key || !def?.sheet) return wear(TEXTURE_KEYS.player);
    if (this.textures.exists(key)) return wear(key);
    wear(TEXTURE_KEYS.player);
    this.queueLoad([{ key, path: def.sheet, frame: 256 }], () => {
      if (this.textures.exists(key) && this.cosmetic === def.id) wear(key);
    });
  }

  /** Map 1 key → this map's texture when it's loaded, else the Map 1 key. */
  skin(key: string): string {
    const k = this.mapDef.skins[key];
    return k && this.textures.exists(k) ? k : key;
  }

  /** Resolves a texture key (after map skinning) to [textureKey, frameName] supporting Map 1's packed prop atlas. */
  resolveTexture(key: string): [string, string | undefined] {
    const k = this.skin(key);
    if (MAP1_ATLAS_FRAMES.has(k) && this.textures.exists(MAP1_ATLAS_KEY)) {
      return [MAP1_ATLAS_KEY, k];
    }
    return [k, undefined];
  }

  /** Tint for a Map 1 texture used as a stand-in for this map's missing art (null = none). */
  skinTint(key: string): number | null {
    return this.mapDef.fallbackTint !== null && this.skin(key) === key ? this.mapDef.fallbackTint : null;
  }

  private applyGroundSkin() {
    for (const [img, key] of [
      [this.groundGrey, TEXTURE_KEYS.cityBlockDark],
      [this.groundSolar, TEXTURE_KEYS.cityBlockSolar],
    ] as const) {
      img.setTexture(this.skin(key));
      const t = this.skinTint(key);
      if (t === null) img.clearTint();
      else img.setTint(t);
    }
    // Each map has its own central plaza (Map 1's Rio-style mosaic elsewhere looked out of place).
    const plazaKey = this.skin(TEXTURE_KEYS.plazaMedallion);
    if (this.textures.exists(plazaKey)) {
      this.plazaMedallion?.setTexture(plazaKey).setVisible(true);
    } else {
      this.plazaMedallion?.setVisible(false);
    }
  }

  private beginRun(cfg: StartRunConfig, map: MapDef) {
    this.mapDef = map;
    soundEngine.stopMusic();
    soundEngine.setMusicStyle(map.music);

    // Daily Challenge (v6.6): equal baseline for every player — ignore Civic Hub upgrades, pacts & campaign ladder bonuses.
    const daily = cfg.daily ?? null;
    this.isDaily = daily !== null;
    this.dailyDayKey = daily?.dayKey ?? '';
    this.dailyTwists = daily ? [...daily.twists] : [];
    this.dailyDurationSec = daily?.durationSec ?? DAILY_DURATION_SEC;
    this.dailyIsPractice = daily?.isPractice ?? false;

    this.clearedMaps = this.isDaily ? [] : [...(cfg.clearedMaps ?? [])];
    this.allyPool = allyPool(this.clearedMaps);
    this.activePacts = this.isDaily ? [] : sanitizePacts(cfg.activePacts);
    this.earnedMedals = new Set(cfg.earnedMedals ?? []);
    this.applyGroundSkin();
    reseedRandom(daily ? daily.seed : null);
    soundEngine.unlock();
    this.lang = cfg.lang;
    this.cosmetic = cfg.cosmetic;
    this.applyCosmeticTint();
    this.citySlug = cfg.citySlug;
    this.cityName = cfg.cityName;
    this.citySeed = daily ? daily.seed : cfg.citySeed;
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
    this.world.buildCityLayout(this.citySeed);
    this.hazard.reset(this.citySeed);

    // Apply permanent Projetos de Bairro meta perks (disabled in Daily Challenge so scores are fair).
    const clinicLv = this.isDaily ? 0 : (cfg.metaLevels.solar_clinic ?? 0);
    const magnetLv = this.isDaily ? 0 : (cfg.metaLevels.community_magnet ?? 0);
    const seedLv = this.isDaily ? 0 : (cfg.metaLevels.civic_seed ?? 0);
    const bikeLv = this.isDaily ? 0 : (cfg.metaLevels.express_bike ?? 0);
    const freeRerollLv = this.isDaily ? 0 : (cfg.metaLevels.free_reroll ?? 0);
    const extraCardLv = this.isDaily ? 0 : (cfg.metaLevels.extra_card ?? 0);
    const startingAllyLv = this.isDaily ? 0 : (cfg.metaLevels.starting_ally ?? 0);
    const cheaperLawsLv = this.isDaily ? 0 : (cfg.metaLevels.cheaper_laws ?? 0);

    this.freeRerollsLeft = freeRerollLv;
    this.levelUpCardCount = 3 + (extraCardLv > 0 ? 1 : 0);
    this.lawCostMult = Math.max(0.5, 1 - cheaperLawsLv * 0.15) * (this.hasPact('austerity_budget') ? 1.35 : 1);

    this.player.setPosition(HALF_WORLD, HALF_WORLD);
    this.player.setAlpha(1).setScale(this.playerBaseScale).setFlipX(false);
    this.player.play(this.playerAnim('gabriel_idle'), true);
    this.playerSilhouette.setAlpha(0);
    this.playerCastPoseMs = 0;
    this.playerMajorCastMs = 0;
    this.playerVictoryPoseMs = 0;
    this.playerVx = 0;
    this.playerVy = 0;

    // Bounded gear perks (strictly disabled in Daily Challenge for leaderboard fairness).
    const gp = this.isDaily ? null : (cfg.gearPerks ?? null);
    const gearHp = gp ? Math.min(ARENA_PERK_CAPS.bonusMaxHp, Math.max(0, gp.bonusMaxHp)) : 0;
    const gearDmgPct = gp ? Math.min(ARENA_PERK_CAPS.damageBonusPct, Math.max(0, gp.damageBonusPct)) : 0;
    const gearDashPct = gp ? Math.min(ARENA_PERK_CAPS.dashCdReductionPct, Math.max(0, gp.dashCdReductionPct)) : 0;
    const gearGrat = gp ? Math.min(ARENA_PERK_CAPS.startGratitude, Math.max(0, gp.startGratitude)) : 0;
    const gearMagPct = gp ? Math.min(ARENA_PERK_CAPS.magnetBonusPct, Math.max(0, gp.magnetBonusPct)) : 0;
    this.appliedGearHp = gearHp;
    this.appliedGearDmgPct = gearDmgPct;
    this.appliedGearDashPct = gearDashPct;
    this.appliedGearMagPct = gearMagPct;
    this.oleWindBurst = Boolean(gp?.oleWindBurst);
    this.equippedGear = { ...(cfg.equippedGear ?? {}) };
    this.refreshGearVisuals();

    const baseMaxHp = 130 + clinicLv * 15 + gearHp;
    const hpMult = (this.hasDailyTwist('glass_cannon') ? 0.75 : 1) * (this.hasPact('fragile_mandate') ? 0.75 : 1);
    this.maxHp = Math.max(40, Math.round(baseMaxHp * hpMult));
    this.hp = this.maxHp;
    this.shieldSec = 2.6;
    this.invulnMs = 0;
    this.hitStopMs = 0;
    this.xp = 0;
    this.xpToNext = 55;
    this.level = 1;
    const startGrat = this.hasDailyTwist('civic_windfall') ? 130 : seedLv * 10 + gearGrat;
    this.gratitude = startGrat;
    this.gratitudeEarned = startGrat;
    this.solarpunkPct = map.startPct;
    this.world.updateAtmosphere(map.startPct);
    this.reachedSolarpunk100 = false;
    this.exitSanctuaryOpen = false;
    this.exitPortalTriggered = false;
    this.cameras.main.setBounds(0, 0, WORLD_SIZE, WORLD_SIZE);
    this.world.updateExitGate(0);
    this.victoryOffered = false;
    this.victoryPending = false;
    this.victoryHold = false;
    this.defeatPending = null;
    this.revivePrompt = null;
    this.endlessMode = false;
    this.freeMandate = this.isDaily ? false : Boolean(cfg.freeMandate);
    this.overtimeSteps = 0;
    this.overtimeBank = 0;
    this.hintText = null;
    this.hintTimerMs = 0;
    this.fx.loadHintsSeen();
    this.reviveUsed = false;
    this.reviveToken = this.noRevivePact ? 'locked' : startsWithRevive(this.clearedMaps) ? 'ready' : 'locked';
    this.maxAllies = allyCapFor(this.clearedMaps);
    this.maxPassiveSlots = passiveSlotsFor(this.clearedMaps);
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
    this.magnetMult = 1 + magnetLv * 0.18 + gearMagPct / 100;
    this.enemySlowPct = 0;
    this.fireRateMult = this.hasDailyTwist('glass_cannon') ? 1.15 : 1;
    this.moveSpeedMult = 1 + bikeLv * 0.05;
    this.dashCooldownMaxMs = Math.round(BASE_DASH_COOLDOWN_MS * Math.pow(0.9, bikeLv) * (1 - gearDashPct / 100));
    this.dashShockwave = false;
    this.damageMult =
      damageBonusFor(this.clearedMaps) * (1 + gearDmgPct / 100) * (this.hasDailyTwist('glass_cannon') ? 1.25 : 1);
    this.xpMult = 1;
    this.hpRegenPerSec = 0;
    this.extraProjectiles = 0;
    this.gratitudeMult = 1;
    this.allyDamageMult = 1;
    this.ownedRelics = [];
    this.fixGratitudeMult = 1;
    this.enemyGratDropChance = 0;
    this.districtBonusPct = 0;
    this.districtBonusHeal = 0;
    this.floodDurationMult = 1;
    this.floodDrainRadiusBonus = 0;
    this.floodPeriodMult = 1;
    this.floodSlowResist = 0;
    this.fireSpreadMult = 1;
    this.fireExtinguishMult = 1;
    this.campIgnitePeriodMult = 1;
    this.campDamageMult = 1;
    this.fireDrainMult = 1;
    this.zoneCaptureMult = 1;
    this.zoneVoteGainMult = 1;
    this.zoneFlipSlowMult = 1;
    this.flipperGapMult = 1;

    const starter: WeaponId =
      cfg.startingWeapon && cfg.startingWeapon in WEAPONS_BY_ID ? cfg.startingWeapon : 'solar_pulse';
    this.startingWeapon = starter;
    this.weaponLevels = { [starter]: 1 };
    this.trailSegs = [];
    this.trailTickMs = 0;
    this.trailGfx?.clear();
    this.rainPuddles = [];
    this.rainPuddleGfx?.clear();
    this.passiveLevels = {};
    this.areaMult = 1;
    this.armor = 0;
    this.evolvedWeapons.clear();
    this.weaponCooldowns = {
      ...(Object.fromEntries(Object.keys(WEAPONS_BY_ID).map((id) => [id, 900])) as Record<WeaponId, number>),
      solar_pulse: 220,
      transparency_beam: 600,
      dumont_blades: 0,
      civic_nova: 1200,
      photovoltaic_cannon: 900,
      ciclovia_solar: 0,
      seed_bomb: 800,
      aviao_tanque: 2500,
      caneta_reforma: 1800,
      bonde_solar: 2100,
    };
    this.weaponCooldowns[starter] = Math.min(this.weaponCooldowns[starter], 220);
    if (starter === 'dumont_blades') this.progression.syncOrbitBlades();

    this.dashTimerMs = 0;
    this.dashElapsedMs = 0;
    this.dashCooldownLeftMs = 0;
    this.oleBurstMs = 0;
    this.slowMoMs = 0;
    this.slowMoScale = 1;
    this.oleFlashMs = 0;
    this.oleFlashRect?.setAlpha(0);
    this.comboStep = 0;
    this.comboSeq = 0;
    this.comboDir = null;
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
    this.alerts = [];
    this.newsLog = [];
    this.activeFix = null;

    // Tier-2 meta perk: start the run with 1 ally (respecting ally cap from rewards.ts).
    if (startingAllyLv > 0 && this.allies.length < this.maxAllies && this.allyPool.length > 0) {
      this.progression.spawnAlly(this.allyPool[0], HALF_WORLD + 42, HALF_WORLD, true);
    }

    // Map 3/4/etc. mechanics reset & mounted through the pluggable MapMechanicPlugin registry.
    this.fire.reset();
    this.vote.reset();
    this.bossSig.reset();
    this.eventSys.reset();
    sharedMechanicRegistry.unmountAll(this.activeMechanics);
    const mechanicIds: MechanicId[] = map.hazard ? [map.hazard] : [];
    this.activeMechanics = sharedMechanicRegistry.mount(mechanicIds, { mapId: map.id, host: this });

    // Open with 2 civic objectives (NW close to spawn for instant action); the rest refill on the pacing gap.
    this.mandate.spawnCivicHotspot(true, 'nw');
    this.mandate.spawnCivicHotspot(false, 'se');

    // Immediate opening energy: 7 melee lobbyists at safe distance (fun ramp, no 0:29 ambush!)
    for (let i = 0; i < 7; i++) {
      this.enemySys.spawnEnemy('lobbyist', false);
    }

    this.running = true;
    this.paused = false;
    soundEngine.setMusicPhase(1);
    soundEngine.setBossActive(false, true);
    soundEngine.startMusic();
    haptics.trigger('tap');
    this.world.cullStaticWorld(true);
    this.syncGroundSize();
    this.hud.emitHud();

    // Background-load deferred art (bosses, phase 2/3 enemies, allies, unlockable reward art) after frame 1 is live.
    const allySheets = this.allyPool.flatMap((a) => (a.sheet ? [a.sheet] : []));
    const deferred: MapArtFile[] = [
      ...(map.deferredArt ?? []),
      ...BASE_ALLY_ART,
      ...EVENT_ART,
      ...allySheets.map((sh) => ({ key: sh.key, path: sh.path, frame: 256 })),
      ...(this.clearedMaps.includes('fire') ? SHARED_REWARD_ART : []),
      ...(this.clearedMaps.includes('congress') ? CANETA_ART : []),
      { key: EXP_TEX.gearCape, path: assetUrl('/assets/expedition/gear_cape.webp') },
    ];
    this.queueLoad(
      deferred,
      () => {
        registerLoadedBaseAnimations(this);
        registerSkinAnimations(this, map);
        registerAllyAnimations(
          this,
          allySheets.map((sh) => sh.key),
        );
        this.progression.upgradeAllySprites();
      },
      map.id,
    );
  }

  /** Closing a pick/chest resumes play, except while a modal or the victory card holds the world frozen. */
  resumeUnlessHeld() {
    this.paused =
      this.victoryHold || this.revivePrompt !== null || this.activeChoiceKind !== null || this.eventSys.relicModalOpen;
  }

  /** Pauses the run and opens an interactive Revive prompt showing remaining revives. */
  openRevivePrompt(payload: RevivePromptPayload) {
    if (this.revivePrompt || this.defeatPending || !this.running) return;
    this.revivePrompt = payload;
    this.paused = true;
    this.joyPointerId = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.joyGfx.clear();
    this.inputCtrl?.reset();
    this.actionBuffer.clear();
    soundEngine.stopMusic();
    this.fx.safeShake(240, 0.01);
    haptics.trigger('hurt');
    this.hud.emitHud();
  }

  /** True while a boss is alive or the boss arena lock is active (pauses off-screen Vote/Forest drain). */
  isBossActive(): boolean {
    return Boolean(this.bossArenaLock) || this.enemies.some((e) => e.isBoss);
  }

  /** Plays a 1.2s slow-mo defeat callout showing the exact cause before opening GameOverModal. */
  beginDefeatSequence(overlay: DefeatOverlay, isVictoryEnd: boolean, dailyFinishedByTime = false) {
    if (this.defeatPending || !this.running) return;
    this.defeatPending = { msLeft: 1200, isVictoryEnd, dailyFinishedByTime, overlay };
    this.slowMoMs = 1200;
    this.slowMoScale = 0.22;
    this.invulnMs = 2000;
    this.joyPointerId = null;
    this.joyVecX = 0;
    this.joyVecY = 0;
    this.joyGfx.clear();
    this.fx.safeShake(260, 0.011);
    haptics.trigger('hurt');
    this.hud.emitHud();
  }

  finalizeRun(isVictoryEnd: boolean, dailyFinishedByTime = false) {
    this.running = false;
    this.victoryPending = false;
    this.victoryHold = false;
    this.defeatPending = null;
    this.revivePrompt = null;
    this.paused = false;
    this.joyPointerId = null;
    this.joyGfx.clear();
    this.inputCtrl?.reset();
    this.actionBuffer.clear();
    soundEngine.setBossActive(false, true);
    soundEngine.stopMusic();
    if (dailyFinishedByTime) soundEngine.playLawPassed();

    const summary = this.hud.buildRunSummary(isVictoryEnd, dailyFinishedByTime);
    track('arsenal', {
      t: Math.round(this.timeSurvivedSec),
      victory: isVictoryEnd,
      ...Object.fromEntries(summary.arsenal.map((a) => [a.weaponId, a.pct])),
      ally: summary.allyDamagePct,
    });
    this.hud.emitHud();
    gameBus.emit('run:gameover', summary);
  }

  /** Last pause state pushed to Phaser's tweens and clock. */
  private pauseSynced = false;

  override update(_time: number, delta: number) {
    const rawDtMs = Math.min(delta, 50);

    // Pause really pauses: tweens (planes, stamps, confetti) and scene timers freeze with the game.
    const freeze = this.paused && this.running;
    if (freeze !== this.pauseSynced) {
      this.pauseSynced = freeze;
      if (freeze) this.tweens.pauseAll();
      else this.tweens.resumeAll();
      this.time.paused = freeze;
    }

    if (this.running && this.paused) {
      this.inputCtrl?.pollPauseOnly();
    }
    if (!this.running || this.paused) {
      crashRunEnded();
      return;
    }
    if (this.defeatPending) {
      this.defeatPending.msLeft -= rawDtMs;
      this.fx.updateVisualEffects(rawDtMs * 0.25, (rawDtMs * 0.25) / 1000);
      if (this.defeatPending.msLeft <= 0) {
        const { isVictoryEnd, dailyFinishedByTime } = this.defeatPending;
        this.defeatPending = null;
        this.finalizeRun(isVictoryEnd, dailyFinishedByTime);
      }
      return;
    }
    crashHeartbeat({
      mode: 'arena',
      map: this.mapDef.id,
      t: Math.round(this.timeSurvivedSec),
      fps: Math.round(this.game.loop.actualFps),
      enemies: this.enemies.length,
      objects: this.children.list.length,
    });

    // Brief OLÉ! slow-mo flash (~120 ms at 0.4×) and light golden screen flash.
    let timeScale = 1;
    if (this.slowMoMs > 0) {
      this.slowMoMs = Math.max(0, this.slowMoMs - rawDtMs);
      timeScale = this.slowMoScale;
    }
    if (this.oleFlashMs > 0) {
      this.oleFlashMs = Math.max(0, this.oleFlashMs - rawDtMs);
      const peak = this.reduceShake ? 0.14 : 0.24;
      this.oleFlashRect?.setAlpha((this.oleFlashMs / 150) * peak);
    }

    const dtMs = rawDtMs * timeScale;
    const dtSec = dtMs / 1000;
    this.simNowMs += dtMs;

    if (!this.fire.active) {
      for (const p of this.petals) {
        p.swayPhase += dtSec * 2.2;
        p.sprite.x += (p.vx + Math.sin(p.swayPhase) * 14) * dtSec;
        p.sprite.y += p.vy * dtSec;
        p.sprite.rotation += p.rotSpeed * dtSec;
        if (p.sprite.y > WORLD_SIZE - 40) p.sprite.y = 40;
        if (p.sprite.x > WORLD_SIZE - 40) p.sprite.x = 40;
      }
    }

    if (this.hitStopMs > 0) {
      this.hitStopMs = Math.max(0, this.hitStopMs - rawDtMs);
      return;
    }

    if (this.oleBurstMs > 0) this.oleBurstMs = Math.max(0, this.oleBurstMs - rawDtMs);
    this.timeSurvivedSec += dtSec;
    if (this.isDaily && this.timeSurvivedSec >= this.dailyDurationSec) {
      this.timeSurvivedSec = this.dailyDurationSec;
      this.finalizeRun(true, true);
      return;
    }
    if (this.freeMandate && this.timeSurvivedSec >= 300) this.checkMedal('free_mandate_5m');
    if (this.freeMandate && this.timeSurvivedSec >= 600) this.checkMedal('free_mandate_10m');
    if (!this.exitSanctuaryOpen) {
      this.mandate.advanceThreat(dtSec * (this.hasPact('rapid_escalation') ? 1.25 : 1));
      this.score += dtSec * 4 * this.comboMult * this.pactRewardMult;
    }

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
    for (let i = this.alerts.length - 1; i >= 0; i--) {
      this.alerts[i].ms -= dtMs;
      if (this.alerts[i].ms <= 0) this.alerts.splice(i, 1);
    }
    if (this.autoUpgradeToastMs > 0) {
      this.autoUpgradeToastMs -= dtMs;
      if (this.autoUpgradeToastMs <= 0) this.autoUpgradeToast = null;
    }

    if (this.hpRegenPerSec > 0 && this.hp < this.maxHp) {
      this.hp = Math.min(this.maxHp, this.hp + this.hpRegenPerSec * dtSec);
    }

    for (let i = 0; i < this.activeMechanics.length; i++) {
      const m = this.activeMechanics[i];
      m.plugin.update(m.state, dtSec);
      if (!this.running) break;
    }
    if (this.running) this.bossSig.update(dtSec);
    if (!this.running) return;
    this.playerSys.updatePlayerMovement(dtSec, dtMs);
    this.syncGroundPosition();
    this.world.cullStaticWorld();
    this.world.updateLivingWorld(this.timeSurvivedSec);
    this.world.updateBuildingOcclusion();
    this.world.updateExitGate(this.timeSurvivedSec);
    this.playerSys.updatePlayerAuraAndPointer();
    if (this.exitSanctuaryOpen && !this.exitPortalTriggered) {
      if (Math.hypot(this.player.x - EXIT_GATE_X, this.player.y - EXIT_PORTAL_Y) <= 68) {
        this.mandate.triggerExitPortalVictory();
        return;
      }
    }
    this.bosses.updateBossTelegraphAndLock(dtMs);
    const bossLayerOn = Boolean(this.bossArenaLock) || this.enemies.some((e) => e.isBoss);
    soundEngine.setBossActive(bossLayerOn);
    if (!this.exitSanctuaryOpen) {
      this.enemySys.updateSpawners(dtMs);
      this.eventSys.update(dtMs, dtSec, bossLayerOn);
    }
    if (!this.running || this.paused) return;
    this.weapons.updateWeapons(dtMs, dtSec);
    this.weapons.updateAllies(dtMs, dtSec);
    this.dmgSource = 'other';
    this.enemySys.updateEnemies(dtMs, dtSec);
    if (!this.running || this.paused) return;
    this.projectileSys.updateProjectiles(dtMs, dtSec);
    if (!this.running || this.paused) return;
    this.dmgSource = 'other';
    this.mandate.updateHotspots(dtSec);
    if (!this.running || this.paused) return;
    this.pickupSys.updatePickups(dtMs, dtSec);
    this.fx.updateVisualEffects(dtMs, dtSec);

    this.hudEmitTimerMs += dtMs;
    if (this.hudEmitTimerMs >= 95) {
      this.hudEmitTimerMs = 0;
      this.hud.emitHud();
    }
  }
}
