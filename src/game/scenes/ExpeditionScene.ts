import Phaser from 'phaser';
import { getExpedition, type ExpeditionDef, type OptionalShrineDef, type SolarRelayDef } from '../../data/expeditions';
import { ENEMIES } from '../../data/enemies';
import { getMap, type MapArtFile, type MapDef } from '../../data/maps';
import {
  GEAR_BY_ID,
  RARITY_META,
  computeExpeditionStats,
  getLootPoolForMap,
  type ComputedExpeditionStats,
  type EquippedGearMap,
  type OwnedGearItem,
} from '../../data/gear';
import { resolveEquippedVisualRig, type EquippedVisualRig } from '../../data/gearVisuals';
import {
  EXPEDITION_BLESSINGS_BY_ID,
  pickRandomBlessings,
  type ExpeditionBlessingId,
} from '../../data/expeditionBlessings';
import {
  computeTalentBonuses,
  getUnspentTalentPoints,
  sanitizeAllocatedTalents,
  type AllocatedTalentsMap,
  type ComputedTalentBonuses,
} from '../../data/expeditionTalents';
import { COSMETICS_BY_ID, type CosmeticId } from '../../data/cosmetics';
import type { Lang } from '../../i18n/translations';
import { soundEngine } from '../../services/audio';
import { haptics } from '../../services/haptics';
import { randFloat, randInt } from '../../services/seed';
import { fetchWorldCommunityState, publishWorldPresence } from '../../services/worldPresence';
import { TEXTURE_KEYS } from '../assetManifest';
import { gameBus } from '../eventBus';
import { registerLoadedBaseAnimations, registerSkinAnimations, skinAnimKey } from '../arena/mapArt';
import { MAP1_ATLAS_FRAMES, MAP1_ATLAS_KEY } from '../map1Atlas';
import {
  applyCameraZoom,
  computeBaseZoom,
  getSceneRenderDpr,
  getSceneWorldZoomPref,
  safeCameraShake,
} from '../shared/camera';
import { SharedInputController } from '../shared/joystick';
import { ActionBuffer, type ActionId, type AimIntent } from '../shared/input/InputIntent';
import {
  DEFAULT_MOTOR_TUNING,
  applyKnockback,
  clampBodyToBounds,
  stepMotor,
  type CircleCollider,
  type MotorBody,
} from '../shared/physics/CharacterMotor';
import { SharedFxPool } from '../shared/fxPool';
import { SerializedAssetQueue, applyHeroCosmeticSheet } from '../shared/mapLoader';
import { mapTextureBudget } from '../shared/textureBudget';
import {
  EXP_TEX,
  EXPEDITION_SHARED_ART,
  ensureExpeditionFallbackTextures,
  getExpeditionBiomeArt,
} from '../expedition/expeditionAssets';
import { TerrainSystem } from '../expedition/systems/TerrainSystem';
import { LadderSystem } from '../expedition/systems/LadderSystem';
import { EncounterSystem, type EncounterCallbacks, type ExpeditionEnemy } from '../expedition/systems/EncounterSystem';
import { CombatSystem } from '../expedition/systems/CombatSystem';
import { GatheringSystem, type GatherCompleteEvent } from '../expedition/systems/GatheringSystem';
import { LootSystem, type LootCollectedEvent } from '../expedition/systems/LootSystem';
import { BiomeHazardSystem, type BiomeHazardCallbacks } from '../expedition/systems/BiomeHazardSystem';
import type {
  ExpeditionHudSnapshot,
  ExpeditionLootToast,
  ExpeditionRadarPoint,
  ExpeditionSkillId,
  ExpeditionSummary,
  ExpeditionTierIndex,
  StartExpeditionConfig,
} from '../expedition/types';
import { HERO_K, HERO_SCALE, updateHeroRunPose } from '../shared/heroMotion';
import { crashHeartbeat, crashRunEnded } from '../../services/crashLog';

const EXP_DASH_CD_MS = 2100;
const EXP_DASH_DUR_MS = 220;
const EXP_FLASK_MAX_CHARGES = 3;
const EXP_FLASK_CD_MS = 3500;

export class ExpeditionScene extends Phaser.Scene {
  private assetQueue!: SerializedAssetQueue;
  private inputCtrl!: SharedInputController;
  private fx!: SharedFxPool;
  private terrain!: TerrainSystem;
  private ladders!: LadderSystem;
  private encounters!: EncounterSystem;
  private combat!: CombatSystem;
  private gathering!: GatheringSystem;
  private loot!: LootSystem;
  private hazards!: BiomeHazardSystem;
  private encounterCallbacks!: EncounterCallbacks;
  private hazardCallbacks!: BiomeHazardCallbacks;
  private getEnemySpeedMult!: (ex: number, ey: number) => number;
  private onAutoBasicCast!: (flipLeft: boolean) => void;
  private onGatherComplete!: (ev: GatherCompleteEvent) => void;
  private onLootCollected!: (ev: LootCollectedEvent) => void;
  private pointerMoveHandler?: (pointer: Phaser.Input.Pointer) => void;

  private unsubs: (() => void)[] = [];
  private resizeHandler?: () => void;

  private running = false;
  private paused = false;
  private completed = false;
  private defeated = false;
  private lang: Lang = 'pt';
  private reduceShake = false;
  private cosmetic: CosmeticId = 'default';
  private playerTexture: string = TEXTURE_KEYS.player;

  private expDef: ExpeditionDef = getExpedition('goiania');
  private mapDef: MapDef = getMap('goiania');
  private equippedGear: EquippedGearMap = {};
  private ownedGear: OwnedGearItem[] = [];
  private allocatedTalents: AllocatedTalentsMap = {};
  private talentBonuses: ComputedTalentBonuses = computeTalentBonuses({});
  private stats: ComputedExpeditionStats = computeExpeditionStats({}, [], 1);

  private playerKey = '';
  private nicknameSeed = 0;
  private heroic = false;
  private activeBlessings = new Set<ExpeditionBlessingId>();
  private offeredBlessingTiers = new Set<ExpeditionTierIndex>();
  private civicShieldReady = false;
  private hasRecentMouseMove = false;
  private lastMouseMoveMs = -10_000;

  // Player visuals & physics
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private playerAura!: Phaser.GameObjects.Graphics;
  private playerCapeSprite!: Phaser.GameObjects.Image;
  private playerGearGfx!: Phaser.GameObjects.Graphics;
  private equippedVisualRig: EquippedVisualRig = resolveEquippedVisualRig({});
  private playerAuraKey = '';
  private playerLabel!: Phaser.GameObjects.Text;
  private px = 480;
  private py = 2240;
  private vx = 0;
  private vy = 0;
  private playerBaseScale = HERO_SCALE;
  private stridePhase = 0;
  private heroLiftPx = 0;
  private footstepDustMs = 0;
  private lastAimX = 0;
  private lastAimY = -1;
  private lastIntentAim: AimIntent | null = null;
  private actionBuffer = new ActionBuffer();
  private simNowMs = 0;
  private bufferedPointerAim: Partial<Record<ExpeditionSkillId, boolean>> = {};
  private motorBody: MotorBody = { x: 480, y: 2240, vx: 0, vy: 0, kx: 0, ky: 0, r: 20 };
  private dashTimerMs = 0;
  private dashCdMs = 0;
  private dashGhostTimerMs = 0;
  private dashDirX = 0;
  private dashDirY = -1;
  private dashOleAwarded = false;
  private skillRecoveryMs = 0;
  private invulnMs = 0;
  private dazzleMs = 0;
  private castPoseMs = 0;
  private hitStopMs = 0;
  private slowMoMs = 0;

  // Run state
  private currentTier: ExpeditionTierIndex = 1;
  private checkpointTier: ExpeditionTierIndex = 1;
  private hp = 150;
  private maxHp = 150;
  private flaskCharges = EXP_FLASK_MAX_CHARGES;
  private flaskCdMs = 0;
  private heroLevel = 1;
  private heroXp = 0;
  private xpEarned = 0;
  private timeSec = 0;
  private mobsDefeated = 0;
  private shardsEarned = 0;
  private gratitudeEarned = 0;
  private lootedGearIds: string[] = [];
  private bannerText: string | null = null;
  private bannerMs = 0;
  private lootToasts: (ExpeditionLootToast & { ms: number })[] = [];
  private toastSeq = 1;
  private hudTimerMs = 0;
  private campHealAccSec = 0;
  private campFlaskRefillArmed = true;
  private lastMusicTier = 0;
  private tierTotalMobs: Record<ExpeditionTierIndex, number> = { 1: 7, 2: 8, 3: 8, 4: 8, 5: 8, 6: 4 };
  private communityState = { restorationPct: 52, activeBuilders: 18, source: 'offline' as 'live' | 'offline' };
  private victoryDelayTimer: Phaser.Time.TimerEvent | null = null;
  private victoryLootStage: 'none' | 'wait_vacuum' | 'vacuuming' | 'celebrate' = 'none';
  private victoryStageMs = 0;
  private exitSanctuaryOpen = false;
  private exitPortalEntered = false;
  private ultimateCharge = 0;
  private overdriveMs = 0;
  private dashSurgeHitIds = new Set<number>();
  private relays: {
    tierIndex: ExpeditionTierIndex;
    def: SolarRelayDef;
    state: 'idle' | 'active' | 'cleared';
    gfx: Phaser.GameObjects.Graphics;
    label: Phaser.GameObjects.Text;
  }[] = [];
  private shrines: {
    tierIndex: ExpeditionTierIndex;
    def: OptionalShrineDef;
    state: 'idle' | 'active' | 'cleared';
    gfx: Phaser.GameObjects.Graphics;
    label: Phaser.GameObjects.Text;
  }[] = [];

  constructor() {
    super({ key: 'ExpeditionScene' });
  }

  create(): void {
    this.assetQueue = new SerializedAssetQueue(this);
    this.fx = new SharedFxPool(this, 78);
    this.terrain = new TerrainSystem(this);
    this.ladders = new LadderSystem(this);
    this.encounters = new EncounterSystem(this);
    this.combat = new CombatSystem();
    this.gathering = new GatheringSystem(this);
    this.loot = new LootSystem(this);
    this.hazards = new BiomeHazardSystem(this);
    this.encounterCallbacks = this.makeEncounterCallbacks();
    this.hazardCallbacks = this.makeHazardCallbacks();
    this.getEnemySpeedMult = (ex, ey) => this.hazards.getSpeedMult(ex, ey, this.currentTier, false);
    this.onAutoBasicCast = (flipLeft) => {
      this.castPoseMs = 170;
      this.player.setFlipX(flipLeft);
    };
    this.onGatherComplete = (ev) => this.handleGatherComplete(ev);
    this.onLootCollected = (ev) => this.handleLootCollected(ev);

    this.pointerMoveHandler = (pointer: Phaser.Input.Pointer) => {
      const ev = pointer.event as PointerEvent | MouseEvent | undefined;
      const isMouse = ev && 'pointerType' in ev ? ev.pointerType === 'mouse' : !this.sys.game.device.input.touch;
      if (isMouse) {
        this.hasRecentMouseMove = true;
        this.lastMouseMoveMs = this.time.now;
      }
    };
    this.input.on('pointermove', this.pointerMoveHandler);

    this.inputCtrl = new SharedInputController(
      this,
      () => this.running && !this.paused && !this.completed && !this.defeated,
      undefined,
      {
        enableMouseSkills: true,
        showMouseReticle: true,
        onAction: (action: ActionId, source) => {
          if (action === 'pause') {
            if (this.running && !this.completed && !this.defeated) {
              gameBus.emit('ui:toggle_pause');
            }
            return;
          }
          if (action === 'map') {
            if (this.running && !this.paused) gameBus.emit('ui:toggle_map');
            return;
          }
          const usePtr = source === 'mouse';
          if (action === 'dash') this.bufferAction('dash');
          else if (action === 'skill1') this.bufferSkill('solar_arc', usePtr);
          else if (action === 'skill2') this.bufferSkill('transparency_lance', usePtr);
          else if (action === 'skill3') this.bufferSkill('civic_slam', usePtr);
          else if (action === 'ultimate') this.bufferAction('ultimate');
          else if (action === 'heal') this.bufferAction('heal');
        },
      },
    );

    // Hero visual rig
    this.playerShadow = this.add.image(480, 2260, TEXTURE_KEYS.shadowOval).setScale(1.15, 0.85).setDepth(9);
    this.playerAura = this.add.graphics().setDepth(9);
    this.playerCapeSprite = this.add
      .image(480, 2240, TEXTURE_KEYS.shadowOval)
      .setOrigin(0.5, 0.08)
      .setVisible(false)
      .setDepth(19);
    this.player = this.add
      .sprite(480, 2240, TEXTURE_KEYS.player, 0)
      .setScale(HERO_SCALE)
      .setOrigin(0.5, 0.72)
      .setDepth(20);
    this.playerGearGfx = this.add.graphics().setDepth(21);
    this.playerLabel = this.add
      .text(480, 2185, 'Gabriel • Lv.1', {
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: '800',
        color: '#a7f3d0',
        stroke: '#051410',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(75);

    this.setupHotkeys();
    this.bindBus();

    this.resizeHandler = () => this.updateZoom();
    this.scale.on('resize', this.resizeHandler);
    this.updateZoom();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.onShutdown());

    // Preload any pending config stored on registry by createGame/App
    const pending = this.registry.get('pendingExpeditionConfig') as StartExpeditionConfig | undefined;
    if (pending) {
      this.registry.remove('pendingExpeditionConfig');
      this.startExpedition(pending);
    }

    gameBus.emit('scene:ready');
    gameBus.emit('mode:ready', 'expedition');
  }

  /** Base zoom for this screen × the player's Game size (Settings). `animate` eases live setting changes. */
  private updateZoom(animate = false): void {
    if (!this.cameras?.main) return;
    const baseZoom = computeBaseZoom(this.scale.width, this.scale.height, getSceneRenderDpr(this), 780, 460);
    // On wide desktop monitors, gently zoom to fill worldWidth (up to 1.45x) and center any ultrawide margin symmetrically
    const fillZoom = Math.min(1.45, this.scale.width / Math.max(1, this.expDef.worldWidth));
    const zoom = Math.max(baseZoom, fillZoom) * getSceneWorldZoomPref(this);
    applyCameraZoom(this, zoom, animate, () => this.syncCameraBounds());
  }

  /** Camera bounds depend on the live zoom (ultrawide margins are centred symmetrically). */
  private syncCameraBounds(): void {
    if (!this.cameras?.main) return;
    const zoom = Math.max(0.1, this.cameras.main.zoom || 1);
    const visibleW = this.scale.width / zoom;
    const padX = Math.max(0, (visibleW - this.expDef.worldWidth) / 2);
    // Top -120 px headroom lets the +68 px followOffset keep Tier 4 Summit Lieutenants clear of the Top HUD!
    this.cameras.main.setBounds(-padX, -120, this.expDef.worldWidth + padX * 2, this.expDef.worldHeight + 120);
  }

  private setupHotkeys(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', () => this.bufferAction('dash'));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT).on('down', () => this.bufferAction('dash'));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE).on('down', () => this.bufferSkill('solar_arc', true));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO).on('down', () => this.bufferSkill('transparency_lance', true));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.THREE).on('down', () => this.bufferSkill('civic_slam', true));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.E).on('down', () => this.bufferSkill('civic_slam', true));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.R).on('down', () => this.bufferAction('ultimate'));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.F).on('down', () => this.bufferAction('ultimate'));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR).on('down', () => this.bufferAction('heal'));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q).on('down', () => this.bufferAction('heal'));
  }

  private bufferAction(action: ActionId): void {
    if (!this.running || this.paused || this.completed || this.defeated) return;
    this.actionBuffer.press(action, this.simNowMs);
    // Attempt immediate execution on the press frame; if cooling down or dashing, stays buffered for 130 ms of sim time!
    this.drainBufferedActions();
  }

  private bufferSkill(skillId: ExpeditionSkillId, usePointerAim: boolean): void {
    if (!this.running || this.paused || this.completed || this.defeated) return;
    const action: ActionId =
      skillId === 'solar_arc' ? 'skill1' : skillId === 'transparency_lance' ? 'skill2' : 'skill3';
    this.bufferedPointerAim[skillId] = usePointerAim;
    this.actionBuffer.press(action, this.simNowMs);
    this.drainBufferedActions();
  }

  private drainBufferedActions(): void {
    if (!this.running || this.paused || this.completed || this.defeated || this.ladders.climb.active) return;
    const now = this.simNowMs;
    this.actionBuffer.consume('dash', now, () => this.tryDash());
    this.actionBuffer.consume('skill1', now, () =>
      this.trySkill('solar_arc', Boolean(this.bufferedPointerAim.solar_arc)),
    );
    this.actionBuffer.consume('skill2', now, () =>
      this.trySkill('transparency_lance', Boolean(this.bufferedPointerAim.transparency_lance)),
    );
    this.actionBuffer.consume('skill3', now, () =>
      this.trySkill('civic_slam', Boolean(this.bufferedPointerAim.civic_slam)),
    );
    this.actionBuffer.consume('ultimate', now, () => this.tryUltimate());
    this.actionBuffer.consume('heal', now, () => this.tryHeal());
  }

  private bindBus(): void {
    this.unsubs.push(
      gameBus.on('exp:cmd_start', (cfg) => this.startExpedition(cfg)),
      gameBus.on('exp:cmd_pause', (p) => {
        this.paused = p;
        if (p) {
          this.inputCtrl.reset();
          this.actionBuffer.clear();
          soundEngine.stopMusic();
        } else if (this.running && !this.completed && !this.defeated) {
          soundEngine.startMusic();
        }
      }),
      gameBus.on('exp:cmd_dash', () => this.bufferAction('dash')),
      gameBus.on('exp:cmd_heal', () => this.bufferAction('heal')),
      gameBus.on('exp:cmd_skill', (skillId) => this.bufferSkill(skillId, false)),
      gameBus.on('exp:cmd_ultimate', () => this.bufferAction('ultimate')),
      gameBus.on('exp:cmd_retry_checkpoint', () => this.respawnAtCheckpoint()),
      gameBus.on('exp:cmd_abort', () => {
        if (!this.running) return;
        this.finishExpedition(false);
      }),
      gameBus.on('exp:cmd_talents_updated', ({ allocatedTalents }) => {
        this.allocatedTalents = sanitizeAllocatedTalents(allocatedTalents, this.heroLevel);
        const prevMax = this.maxHp;
        this.recomputeStats();
        this.maxHp = this.stats.maxHp;
        this.hp = Math.min(this.maxHp, this.hp + Math.max(0, this.maxHp - prevMax));
        if (this.running) {
          this.fx.spawnRing(this.px, this.py, 88, 0xfacc15, 360);
          soundEngine.playGratitudeBurst();
          this.emitHud();
        }
      }),
      gameBus.on('exp:cmd_gear_updated', ({ equippedGear, ownedGear }) => {
        this.equippedGear = { ...equippedGear };
        this.ownedGear = [...ownedGear];
        const prevMax = this.maxHp;
        this.recomputeStats();
        this.maxHp = this.stats.maxHp;
        this.hp = Math.min(this.maxHp, this.hp + Math.max(0, this.maxHp - prevMax));
        if (this.running) {
          const rMeta = RARITY_META[this.stats.highestRarity];
          this.fx.spawnRing(this.px, this.py, 78, rMeta.hex, 360);
          this.fx.spawnText(this.px, this.py - 56, `PWR ${this.stats.powerScore}`, rMeta.color, 18);
          soundEngine.playGratitudeBurst();
          this.emitHud();
        }
      }),
      gameBus.on('exp:cmd_pick_blessing', (blessingId) => {
        this.applyBlessing(blessingId);
      }),
      gameBus.on('cmd:set_cosmetic', (c) => {
        this.cosmetic = c;
        this.applyHeroOutfit();
      }),
      gameBus.on('cmd:set_lang', (l) => {
        this.lang = l;
        this.emitHud();
      }),
      gameBus.on('cmd:set_reduce_shake', (r) => {
        this.reduceShake = r;
      }),
      gameBus.on('cmd:set_world_zoom', (z) => {
        this.registry.set('worldZoom', z);
        this.updateZoom(true);
      }),
    );
  }

  private playerAnim(base: string): string {
    return this.playerTexture === TEXTURE_KEYS.player ? base : skinAnimKey(this.playerTexture, base);
  }

  private applyHeroOutfit(): void {
    applyHeroCosmeticSheet(this, this.assetQueue, this.cosmetic, (tex, tint) => {
      this.playerTexture = tex;
      if (tint !== null) this.player?.setTint(tint);
      else this.player?.clearTint();
      this.player?.play(this.playerAnim('gabriel_idle'), true);
    });
  }

  /** Returns only the map art entries actually rendered in this Expedition chapter (scenery, enemies, lieutenant). */
  private collectChapterMapArt(): MapArtFile[] {
    const needed = new Set<string>();
    const addResolved = (baseKey: string) => {
      const key = this.mapDef.skins[baseKey] ?? baseKey;
      if (MAP1_ATLAS_FRAMES.has(key)) needed.add(MAP1_ATLAS_KEY);
      else needed.add(key);
    };

    // Flanking + interior landmark scenery used by TerrainSystem
    addResolved(TEXTURE_KEYS.treeIpeYellow);
    addResolved(TEXTURE_KEYS.treeIpePink);
    addResolved(TEXTURE_KEYS.buildingSolarA);
    addResolved(TEXTURE_KEYS.buildingSolarB);

    // Mobs + Tier 4 Summit Lieutenant spawned by EncounterSystem
    const walk4fMap: Partial<Record<string, string>> = {
      [TEXTURE_KEYS.enemyLobbyist]: TEXTURE_KEYS.enemyLobbyistWalk,
      [TEXTURE_KEYS.enemyMercenary]: TEXTURE_KEYS.enemyMercenaryWalk,
      [TEXTURE_KEYS.enemyInfluencer]: TEXTURE_KEYS.enemyInfluencerWalk,
      [TEXTURE_KEYS.enemyEnforcer]: TEXTURE_KEYS.enemyEnforcerWalk,
    };
    for (const tier of this.expDef.tiers) {
      for (const mob of tier.mobs) {
        const baseKey = ENEMIES[mob.kind].textureKey;
        addResolved(baseKey);
        if (!this.mapDef.skins[baseKey] && walk4fMap[baseKey]) {
          needed.add(walk4fMap[baseKey]!);
        }
      }
      if (tier.lieutenant) {
        needed.add(tier.lieutenant.textureKey);
      }
    }

    const allMapArt = [...this.mapDef.art, ...(this.mapDef.deferredArt ?? [])];
    return allMapArt.filter((f) => needed.has(f.key));
  }

  private startExpedition(cfg: StartExpeditionConfig): void {
    this.victoryDelayTimer?.remove(false);
    this.victoryDelayTimer = null;

    this.expDef = getExpedition(cfg.mapId);
    this.mapDef = getMap(cfg.mapId);
    this.lang = cfg.lang;
    this.cosmetic = cfg.cosmetic;
    this.reduceShake = cfg.reduceShake;
    this.equippedGear = { ...cfg.equippedGear };
    this.ownedGear = [...cfg.ownedGear];
    this.heroLevel = Math.max(1, cfg.heroLevel);
    this.heroXp = Math.max(0, cfg.heroXp);
    this.allocatedTalents = sanitizeAllocatedTalents(cfg.allocatedTalents, this.heroLevel);
    this.playerKey = cfg.playerKey;
    this.nicknameSeed = cfg.nicknameSeed;
    this.heroic = Boolean(cfg.heroic);
    this.activeBlessings.clear();
    this.offeredBlessingTiers.clear();
    this.civicShieldReady = false;

    this.recomputeStats();

    // Clear any previous chapter sprites before releasing old map VRAM so no active sprite holds a removed texture
    this.terrain.destroy();
    this.hazards.destroy();
    this.ladders.destroy();
    this.encounters.destroy();
    this.gathering.destroy();
    this.loot.clear();
    mapTextureBudget.releaseOtherMaps(this, cfg.mapId);

    // Load ONLY expedition shared UI/props + this chapter's biome floor/cliff + chapter-used scenery/enemies/lieutenant.
    const chapterFiles = [
      ...EXPEDITION_SHARED_ART,
      ...getExpeditionBiomeArt(cfg.mapId),
      ...this.collectChapterMapArt(),
    ];
    this.assetQueue.enqueue(
      chapterFiles,
      () => {
        ensureExpeditionFallbackTextures(this, cfg.mapId);
        registerLoadedBaseAnimations(this);
        registerSkinAnimations(this, this.mapDef);
        this.beginChapter();
      },
      cfg.mapId,
    );
  }

  private beginChapter(): void {
    soundEngine.unlock();
    soundEngine.stopMusic();
    soundEngine.setMusicStyle(this.mapDef.music);
    soundEngine.setMusicPhase(1);
    soundEngine.setSolarpunkPct(25);
    soundEngine.setBossActive(false, true);
    this.lastMusicTier = 1;
    soundEngine.startMusic();

    this.cameras.main.setBackgroundColor(this.expDef.palette.bgHex);
    this.updateZoom();

    this.fx.clear();
    this.combat.reset();
    this.terrain.build(this.expDef, this.mapDef, this.lang);
    this.hazards.build(this.expDef);
    this.ladders.build(this.expDef, this.lang);
    this.encounters.build(this.expDef, this.mapDef, this.lang, this.heroic);
    this.gathering.build(this.expDef, this.lang);
    this.loot.clear();

    this.tierTotalMobs = {
      1: this.encounters.countAliveInTier(1),
      2: this.encounters.countAliveInTier(2),
      3: this.encounters.countAliveInTier(3),
      4: this.encounters.countAliveInTier(4),
      5: this.encounters.countAliveInTier(5),
      6: this.encounters.countAliveInTier(6),
    };
    this.buildRelaysAndShrines();

    const startCamp = this.expDef.tiers[0].campPos;
    this.px = startCamp.x;
    this.py = startCamp.y - 44;
    this.vx = 0;
    this.vy = 0;
    this.motorBody = { x: this.px, y: this.py, vx: 0, vy: 0, kx: 0, ky: 0, r: 20 };
    this.actionBuffer.clear();
    this.simNowMs = 0;
    this.dashGhostTimerMs = 0;
    this.skillRecoveryMs = 0;
    this.stridePhase = 0;
    this.footstepDustMs = 0;
    this.currentTier = 1;
    this.checkpointTier = 1;
    this.maxHp = this.stats.maxHp;
    this.hp = this.maxHp;
    this.flaskCharges = this.maxFlaskCharges;
    this.flaskCdMs = 0;
    this.campFlaskRefillArmed = true;
    this.ultimateCharge = 0;
    this.overdriveMs = 0;
    this.exitSanctuaryOpen = false;
    this.exitPortalEntered = false;
    this.dashSurgeHitIds.clear();
    this.xpEarned = 0;
    this.timeSec = 0;
    this.mobsDefeated = 0;
    this.shardsEarned = 0;
    this.gratitudeEarned = 0;
    this.lootedGearIds = [];
    this.lootToasts = [];
    this.dashTimerMs = 0;
    this.dashCdMs = 0;
    this.invulnMs = 800;
    this.dazzleMs = 0;
    this.castPoseMs = 0;
    this.hitStopMs = 0;
    this.slowMoMs = 0;
    this.running = true;
    this.paused = false;
    this.completed = false;
    this.defeated = false;
    this.victoryLootStage = 'none';
    this.victoryStageMs = 0;

    this.applyHeroOutfit();
    this.playerAuraKey = '';
    this.player
      .setPosition(this.px, this.py)
      .setVisible(true)
      .setAlpha(1)
      .setScale(this.playerBaseScale)
      .setRotation(0);
    this.playerShadow.setPosition(this.px, this.py + 26 * HERO_K);
    this.playerAura.setPosition(this.px, this.py);
    this.playerLabel.setText(`Gabriel • Lv.${this.heroLevel}`).setPosition(this.px, this.py - 88 * HERO_K);

    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
    // Positive Y offset shifts camera center 68 world px NORTH so Gabriel sits lower (~58% screen height),
    // keeping northern enemies, ladders & Tier 4 Summit Lieutenants clear of the Top HUD.
    this.cameras.main.setFollowOffset(0, 68);
    this.cameras.main.centerOn(this.px, this.py - 68);
    this.terrain.syncGroundPosition();

    this.showBanner(`${this.expDef.title[this.lang]} — ${this.expDef.tiers[0].name[this.lang]}`);
    this.emitHud();
    // Signal UI after the first WebGL render pass so the loading curtain hides initial texture upload spikes.
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => gameBus.emit('exp:chapter_ready'));
    } else {
      gameBus.emit('exp:chapter_ready');
    }

    // Fetch Async MMO community restoration state (shown in top 🌐 pill; no camp clone NPCs)
    void fetchWorldCommunityState(this.expDef.mapId).then((state) => {
      if (!this.running || this.expDef.mapId !== state.mapId) return;
      this.communityState = {
        restorationPct: state.restorationPct,
        activeBuilders: state.activeBuilders,
        source: state.source,
      };
      this.emitHud();
    });

    // Publish initial anonymized presence ping
    void publishWorldPresence({
      mapId: this.expDef.mapId,
      playerKey: this.playerKey,
      nicknameSeed: this.nicknameSeed,
      tier: 1,
      gearRarity: this.stats.highestRarity,
      cosmetic: this.cosmetic,
      emoteId: 0,
      x: this.px,
      y: this.py,
    });
  }

  private get maxFlaskCharges(): number {
    return EXP_FLASK_MAX_CHARGES + this.talentBonuses.extraFlaskCharges;
  }

  private addUltimateCharge(amount: number): void {
    if (amount <= 0) return;
    const prev = this.ultimateCharge;
    this.ultimateCharge = Math.min(100, this.ultimateCharge + amount);
    if (prev < 100 && this.ultimateCharge >= 100) {
      this.fx.spawnRing(this.px, this.py, 96, 0xfacc15, 360);
      this.fx.spawnText(
        this.px,
        this.py - 74,
        this.lang === 'pt' ? '☀ ALVORADA PRONTA! (R)' : '☀ ALVORADA READY! (R)',
        '#fde047',
        18,
        -40,
        1100,
      );
      soundEngine.playGratitudeBurst();
      haptics.trigger('law');
    }
  }

  private smashBarricadesNear(cx: number, cy: number, radius: number): void {
    for (const b of this.terrain.barricades) {
      if (b.broken || b.tierIndex !== this.currentTier) continue;
      if (Math.hypot(cx - b.x, cy - b.y) <= radius + b.r) {
        if (this.terrain.damageBarricade(b, 999)) {
          this.fx.spawnSparks(b.x, b.y, 0xfacc15, 12, 190);
          this.fx.spawnRing(b.x, b.y, 68, 0xfde047, 240);
          this.loot.spawnShardPillar(b.x, b.y, 5 * (this.heroic ? 2 : 1), 5, this.lang);
          soundEngine.playExplosion();
        }
      }
    }
  }

  private destroyRelaysAndShrines(): void {
    for (const r of this.relays) {
      r.gfx.destroy();
      r.label.destroy();
    }
    this.relays = [];
    for (const s of this.shrines) {
      s.gfx.destroy();
      s.label.destroy();
    }
    this.shrines = [];
  }

  private buildRelaysAndShrines(): void {
    this.destroyRelaysAndShrines();
    for (const tier of this.expDef.tiers) {
      if (tier.relay) {
        const gfx = this.add.graphics().setDepth(6);
        const label = this.add
          .text(tier.relay.x, tier.relay.y - 54, tier.relay.name[this.lang], {
            fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: '900',
            color: '#7dd3fc',
            stroke: '#051410',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(75);
        this.relays.push({ tierIndex: tier.index, def: tier.relay, state: 'idle', gfx, label });
      }
      if (tier.shrine) {
        const gfx = this.add.graphics().setDepth(6);
        const label = this.add
          .text(tier.shrine.x, tier.shrine.y - 54, tier.shrine.name[this.lang], {
            fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: '900',
            color: '#d8b4fe',
            stroke: '#051410',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(75);
        this.shrines.push({ tierIndex: tier.index, def: tier.shrine, state: 'idle', gfx, label });
      }
    }
  }

  private updateRelaysAndShrines(): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.timeSec * 4.2);
    for (const r of this.relays) {
      r.gfx.clear();
      const visible = r.tierIndex === this.currentTier;
      r.label.setVisible(visible && r.state !== 'cleared');
      if (!visible) continue;
      const col = r.state === 'cleared' ? 0x34d399 : r.state === 'active' ? 0xf97316 : 0x38bdf8;
      r.gfx.fillStyle(col, r.state === 'cleared' ? 0.14 : 0.22 + pulse * 0.14);
      r.gfx.fillCircle(r.def.x, r.def.y, r.state === 'active' ? 58 + pulse * 8 : 44 + pulse * 5);
      r.gfx.lineStyle(3, col, r.state === 'cleared' ? 0.45 : 0.9);
      r.gfx.strokeCircle(r.def.x, r.def.y, r.state === 'active' ? 54 : 40);
      r.gfx.fillStyle(0xfef9c3, 0.9);
      r.gfx.fillCircle(r.def.x, r.def.y, 10 + pulse * 2);

      if (r.state === 'idle' && Math.hypot(this.px - r.def.x, this.py - r.def.y) <= 185) {
        r.state = 'active';
        const tag = `relay:${r.def.id}`;
        for (const m of r.def.waveMobs) {
          this.encounters.spawnDynamicMob(r.tierIndex, m, this.mapDef, this.lang, tag);
          this.fx.spawnRing(m.x, m.y, 64, 0x38bdf8, 300);
        }
        this.fx.spawnRing(r.def.x, r.def.y, 175, 0x38bdf8, 420);
        soundEngine.playBossWarning();
        this.showBanner(
          this.lang === 'pt'
            ? `${r.def.name.pt} ATIVADO! Vença a emboscada!`
            : `${r.def.name.en} ACTIVATED! Clear the ambush!`,
        );
        r.label.setText(this.lang === 'pt' ? 'EMBOLSADA EM CURSO!' : 'AMBUSH ACTIVE!').setColor('#fb923c');
      }
    }

    for (const s of this.shrines) {
      s.gfx.clear();
      const visible = s.tierIndex === this.currentTier;
      s.label.setVisible(visible && s.state !== 'cleared');
      if (!visible) continue;
      const col = s.state === 'cleared' ? 0x34d399 : s.state === 'active' ? 0xf43f5e : 0xc084fc;
      s.gfx.fillStyle(col, s.state === 'cleared' ? 0.12 : 0.2 + pulse * 0.14);
      s.gfx.fillCircle(s.def.x, s.def.y, 46 + pulse * 6);
      s.gfx.lineStyle(3, col, s.state === 'cleared' ? 0.45 : 0.9);
      s.gfx.strokeCircle(s.def.x, s.def.y, 42);
      s.gfx.fillStyle(0xfacc15, 0.92);
      s.gfx.fillCircle(s.def.x, s.def.y, 9 + pulse * 2);

      if (s.state === 'idle' && Math.hypot(this.px - s.def.x, this.py - s.def.y) <= 165) {
        s.state = 'active';
        const tag = `shrine:${s.def.id}`;
        const g = this.encounters.spawnDynamicMob(s.tierIndex, s.def.guardian, this.mapDef, this.lang, tag);
        this.fx.spawnRing(g.x, g.y, 95, 0xc084fc, 380);
        soundEngine.playBossWarning();
        this.showBanner(
          this.lang === 'pt'
            ? `${s.def.name.pt}! Derrote o Guardião pelo Relicário!`
            : `${s.def.name.en}! Defeat the Guardian for the Reliquary!`,
        );
        s.label.setText(this.lang === 'pt' ? 'GUARDIÃO DESPERTO!' : 'GUARDIAN AWAKENED!').setColor('#fda4af');
      }
    }
  }

  private recomputeStats(): void {
    this.talentBonuses = computeTalentBonuses(this.allocatedTalents);
    const base = computeExpeditionStats(this.equippedGear, this.ownedGear, this.heroLevel);
    this.equippedVisualRig = resolveEquippedVisualRig({
      visor: this.equippedGear.visor ? GEAR_BY_ID[this.equippedGear.visor] : undefined,
      mantle: this.equippedGear.mantle ? GEAR_BY_ID[this.equippedGear.mantle] : undefined,
      tool: this.equippedGear.tool ? GEAR_BY_ID[this.equippedGear.tool] : undefined,
      emblem: this.equippedGear.emblem ? GEAR_BY_ID[this.equippedGear.emblem] : undefined,
    });
    let atkPct = this.overdriveMs > 0 ? 30 : 0;
    let hpBonus = this.talentBonuses.maxHpBonus;
    let armorBonus = (this.activeBlessings.has('solar_vanguard') ? 4 : 0) + this.talentBonuses.armorBonus;
    let critBonus = this.talentBonuses.critPctBonus;
    let hasteBonus = this.talentBonuses.hastePctBonus + (this.overdriveMs > 0 ? 30 : 0);
    let speedBonus = (this.activeBlessings.has('ember_haste') ? 14 : 0) + this.talentBonuses.speedPctBonus;
    let gatherBonus = this.talentBonuses.gatherPctBonus;
    let finisherMult = 1;
    let staggerMult = 1;
    for (const bId of this.activeBlessings) {
      const st = EXPEDITION_BLESSINGS_BY_ID[bId]?.stats;
      if (!st) continue;
      if (st.atkPct) atkPct += st.atkPct;
      if (st.maxHpBonus) hpBonus += st.maxHpBonus;
      if (st.armorBonus) armorBonus += st.armorBonus;
      if (st.critPct) critBonus += st.critPct;
      if (st.hastePct) hasteBonus += st.hastePct;
      if (st.speedPct) speedBonus += st.speedPct;
      if (st.gatherPct) gatherBonus += st.gatherPct;
      if (st.finisherMult) finisherMult *= st.finisherMult;
      if (st.staggerMult) staggerMult *= st.staggerMult;
    }
    this.stats = {
      ...base,
      atk: Math.round(base.atk * (1 + atkPct / 100)),
      maxHp: base.maxHp + hpBonus,
      armor: base.armor + armorBonus,
      critPct: Math.min(85, base.critPct + critBonus),
      hastePct: Math.min(75, base.hastePct + hasteBonus),
      speedPct: Math.min(60, base.speedPct + speedBonus),
      gatherPct: base.gatherPct + gatherBonus,
      finisherMult,
      staggerMult,
    };
  }

  private applyBlessing(blessingId: ExpeditionBlessingId): void {
    if (!this.running) return;
    const prevMax = this.maxHp;
    this.activeBlessings.add(blessingId);
    this.recomputeStats();
    this.maxHp = this.stats.maxHp;
    const maxDelta = Math.max(0, this.maxHp - prevMax);
    if (blessingId === 'solar_vanguard') {
      this.hp = Math.min(this.maxHp, this.hp + Math.max(45, maxDelta));
      this.civicShieldReady = true;
    } else if (blessingId === 'civic_flask') {
      const healAmt = Math.round(this.maxHp * 0.35);
      this.hp = Math.min(this.maxHp, this.hp + healAmt);
      this.flaskCharges = Math.min(this.maxFlaskCharges, this.flaskCharges + 1);
    } else if (blessingId === 'slam_sanctuary') {
      const healAmt = Math.round(this.maxHp * 0.3) + maxDelta;
      this.hp = Math.min(this.maxHp, this.hp + healAmt);
    } else if (maxDelta > 0) {
      this.hp = Math.min(this.maxHp, this.hp + maxDelta);
    }

    const def = EXPEDITION_BLESSINGS_BY_ID[blessingId];
    this.paused = false;
    soundEngine.startMusic();
    soundEngine.playLawPassed();
    haptics.trigger('law');
    this.fx.spawnRing(this.px, this.py, 118, 0xfacc15, 420);
    this.fx.spawnSparks(this.px, this.py - 10, 0xfde047, 14, 195);
    if (def) {
      this.fx.spawnText(this.px, this.py - 70, def.name[this.lang], '#fde047', 19, -40, 1100);
    }
    this.emitHud();
  }

  private makeHazardCallbacks(): BiomeHazardCallbacks {
    return {
      onPlayerHit: (dmg, srcPt, srcEn) => {
        this.encounterCallbacks.onPlayerHit(dmg, srcPt, srcEn);
      },
      onPlayerOle: () => this.triggerOle(),
      onWindBoost: () => {
        soundEngine.playDash();
        this.fx.spawnRing(this.px, this.py, 68, 0x34d399, 260);
        this.fx.spawnSparks(this.px, this.py + 8, 0x6ee7b7, 8, 150);
        this.fx.spawnText(
          this.px,
          this.py - 56,
          this.lang === 'pt' ? 'VENTO SOLAR +30%' : 'SOLAR WIND +30%',
          '#6ee7b7',
          15,
          -44,
          760,
        );
      },
      onVentErupt: (x, y, r) => {
        this.fx.spawnRing(x, y, r * 1.12, 0xf97316, 300);
        this.fx.spawnSparks(x, y, 0xfacc15, 10, 175);
      },
      onDamageEnemy: (e, dmg) => {
        const dealt = this.encounters.damageEnemy(e, dmg, { knockX: 0, knockY: -90 }, this.encounterCallbacks);
        if (dealt > 0) {
          this.fx.spawnText(e.x, e.y - 36, `${dealt}!`, '#fb923c', 18);
          this.fx.spawnSparks(e.x, e.y - 8, 0xf97316, 7, 150);
        }
      },
    };
  }

  private xpForNextLevel(level: number): number {
    return 90 + (level - 1) * 45;
  }

  private awardXp(amount: number): void {
    const boosted = Math.max(1, Math.round(amount * (1 + this.talentBonuses.xpBonusPct / 100)));
    this.xpEarned += boosted;
    this.heroXp += boosted;
    let needed = this.xpForNextLevel(this.heroLevel);
    while (this.heroXp >= needed && this.heroLevel < 50) {
      this.heroXp -= needed;
      this.heroLevel += 1;
      this.recomputeStats();
      this.maxHp = this.stats.maxHp;
      this.hp = this.maxHp;
      this.playerLabel.setText(`Gabriel • Lv.${this.heroLevel}`);
      this.fx.spawnRing(this.px, this.py, 125, 0xfacc15, 520);
      this.fx.spawnSparks(this.px, this.py, 0xfde047, 16, 200);
      this.fx.spawnText(
        this.px,
        this.py - 68,
        this.lang === 'pt'
          ? `LEVEL UP! Lv.${this.heroLevel} (+1 Talento!)`
          : `LEVEL UP! Lv.${this.heroLevel} (+1 Talent!)`,
        '#fde047',
        23,
        -42,
        1350,
      );
      soundEngine.playLevelUp();
      haptics.trigger('law');
      needed = this.xpForNextLevel(this.heroLevel);
    }
  }

  private showBanner(msg: string): void {
    this.bannerText = msg;
    this.bannerMs = 3400;
  }

  private pushLootToast(toast: Omit<ExpeditionLootToast, 'id'>): void {
    this.lootToasts = [...this.lootToasts, { ...toast, id: this.toastSeq++, ms: 3400 }].slice(-3);
  }

  private tryDash(): boolean {
    if (!this.running || this.paused || this.completed || this.defeated || this.ladders.climb.active) return false;
    if (this.dashCdMs > 0 || this.dashTimerMs > 0) return false;
    // Dash-cancel: allowed cleanly once >60 ms of skill cast has elapsed (total recovery 170 ms -> cancelable <= 110 ms)
    if (this.skillRecoveryMs > 110) return false;

    const hasteMult = 1 / (1 + Math.max(0, this.stats.hastePct) / 100);
    this.dashTimerMs = EXP_DASH_DUR_MS;
    this.dashCdMs = Math.round(EXP_DASH_CD_MS * hasteMult);
    this.dashGhostTimerMs = 0;
    this.skillRecoveryMs = 0;
    this.castPoseMs = 0;
    this.invulnMs = Math.max(this.invulnMs, EXP_DASH_DUR_MS + 140);
    // Dash direction priority: active move input -> desktop mouse/right-stick aim -> last facing
    const curMove = this.inputCtrl.getMovementVector();
    const curMoveMag = Math.hypot(curMove.x, curMove.y);
    if (curMoveMag > 0.12) {
      this.dashDirX = curMove.x / curMoveMag;
      this.dashDirY = curMove.y / curMoveMag;
    } else if (this.lastIntentAim && this.lastIntentAim.source !== 'move') {
      this.dashDirX = this.lastIntentAim.x;
      this.dashDirY = this.lastIntentAim.y;
    } else {
      this.dashDirX = this.lastAimX;
      this.dashDirY = this.lastAimY;
    }
    this.dashOleAwarded = false;
    this.dashSurgeHitIds.clear();

    soundEngine.playDash();
    haptics.trigger('dash');
    this.combat.extendComboWindow();
    const cos = COSMETICS_BY_ID[this.cosmetic];
    this.fx.spawnRing(this.px, this.py, 54, cos?.trailColor ?? 0x34d399, 230);
    this.fx.spawnSparks(this.px, this.py + 8, cos?.trailColor ?? 0x34d399, 6, 120);

    // Check immediate OLÉ! dodge inside a charging crimson telegraph or biome hazard beam/vent
    if (
      this.encounters.checkDashOle(this.px, this.py) ||
      this.hazards.checkDashOle(this.px, this.py, this.currentTier)
    ) {
      this.triggerOle();
    }
    return true;
  }

  private triggerOle(): void {
    if (this.dashOleAwarded) return;
    this.dashOleAwarded = true;
    const hasOleMaster = this.activeBlessings.has('ole_master');
    const oleRank = this.talentBonuses.oleCounterRank;
    const ultBonus = 14 + (oleRank === 1 ? 10 : oleRank === 2 ? 16 : oleRank >= 3 ? 22 : 0);
    this.addUltimateCharge(ultBonus);
    this.slowMoMs = 140;
    this.combat.refundCooldowns(hasOleMaster ? 0.45 : 0.25);
    this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * (hasOleMaster ? 0.12 : 0.06)));
    this.fx.spawnRing(this.px, this.py, hasOleMaster || oleRank > 0 ? 132 : 72, 0xfde047, 290);
    this.fx.spawnSparks(this.px, this.py, 0xfde047, hasOleMaster ? 16 : 10, 175);
    this.fx.spawnText(this.px, this.py - 56, hasOleMaster ? 'OLÉ! -45% CD' : 'OLÉ! -25% CD', '#fde047', 22, -52, 950);
    if (hasOleMaster || oleRank > 0) {
      const dmgMult = hasOleMaster ? 1.25 + oleRank * 0.25 : 0.8 + oleRank * 0.25;
      for (const e of [...this.encounters.enemies]) {
        if (e.tierIndex !== this.currentTier || e.hp <= 0) continue;
        if (Math.hypot(e.x - this.px, e.y - this.py) <= 195 + e.radius) {
          const dealt = this.encounters.damageEnemy(
            e,
            Math.round(this.stats.atk * dmgMult),
            { knockX: (e.x - this.px) * 1.4, knockY: (e.y - this.py) * 1.4 },
            this.encounterCallbacks,
          );
          if (dealt > 0) this.fx.spawnText(e.x, e.y - 34, `${dealt}!`, '#fde047', 19);
        }
      }
    }
    // OLÉ! perfect dodge applies heavy +45 Stagger pressure to nearby Elites & Summit Lieutenants!
    this.encounters.applyStaggerPulse(this.currentTier, this.px, this.py, 220, 45, this.encounterCallbacks);
    soundEngine.playRicochet();
    soundEngine.playGratitudeBurst();
    haptics.trigger('crit');
  }

  private tryUltimate(): boolean {
    if (!this.running || this.paused || this.completed || this.defeated || this.ladders.climb.active) return false;
    if (this.ultimateCharge < 100) return false;

    this.ultimateCharge = 0;
    this.castPoseMs = 340;
    this.invulnMs = Math.max(this.invulnMs, 1500);
    const healAmt = Math.round(this.maxHp * 0.25);
    this.hp = Math.min(this.maxHp, this.hp + healAmt);
    this.fx.spawnText(
      this.px,
      this.py - 84,
      this.lang === 'pt' ? '☀ ALVORADA SOLAR!' : '☀ SOLAR DAWN!',
      '#fde047',
      25,
      -42,
      1250,
    );
    this.fx.spawnText(this.px, this.py - 52, `+${healAmt} HP`, '#4ade80', 18);

    const res = this.combat.triggerUltimate(
      this.currentTier,
      this.px,
      this.py,
      this.stats,
      this.encounters,
      this.fx,
      this.encounterCallbacks,
      this.talentBonuses,
    );
    this.smashBarricadesNear(this.px, this.py, res.smashRadius);
    if (res.overdriveMs > 0) {
      this.overdriveMs = Math.max(this.overdriveMs, res.overdriveMs);
      this.recomputeStats();
    }
    if (!this.reduceShake) this.hitStopMs = Math.max(this.hitStopMs, 65);
    safeCameraShake(this, 220, 0.011, this.reduceShake);
    this.emitHud();
    return true;
  }

  private tryHeal(): boolean {
    if (!this.running || this.paused || this.completed || this.defeated || this.ladders.climb.active) return false;
    if (this.flaskCharges <= 0 || this.flaskCdMs > 0) return false;
    if (this.hp >= this.maxHp) return false;

    const healAmt = Math.max(50, Math.round(this.maxHp * 0.4 * this.talentBonuses.flaskHealMult));
    this.hp = Math.min(this.maxHp, this.hp + healAmt);
    this.flaskCharges -= 1;
    this.flaskCdMs = EXP_FLASK_CD_MS;
    soundEngine.playBuyHeal();
    haptics.trigger('gratitude');
    this.fx.spawnRing(this.px, this.py, 82, 0x4ade80, 340);
    this.fx.spawnSparks(this.px, this.py - 8, 0x86efac, 12, 165);
    this.fx.spawnText(this.px, this.py - 56, `+${healAmt} HP`, '#4ade80', 22, -46, 950);
    this.emitHud();
    return true;
  }

  private getDesktopPointerAim(): { x: number; y: number } | null {
    const wp = this.inputCtrl.getMouseWorldPoint(6000);
    if (wp) return wp;
    if (!this.hasRecentMouseMove || this.time.now - this.lastMouseMoveMs > 4500) return null;
    const ptr = this.input.activePointer;
    if (!ptr || !this.cameras?.main) return null;
    const fallback = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
    return Number.isFinite(fallback.x) && Number.isFinite(fallback.y) ? { x: fallback.x, y: fallback.y } : null;
  }

  private trySkill(skillId: ExpeditionSkillId, usePointerAim = false): boolean {
    if (!this.running || this.paused || this.completed || this.defeated || this.ladders.climb.active) return false;
    // Queue skills pressed mid-dash until the dash completes
    if (this.dashTimerMs > 0) return false;
    const pointerAim = usePointerAim ? this.getDesktopPointerAim() : null;
    const hasExplicitStickAim =
      this.lastIntentAim?.source === 'stick' && Math.hypot(this.lastIntentAim.x, this.lastIntentAim.y) > 0.15;
    const explicitAim =
      pointerAim ??
      (hasExplicitStickAim
        ? { x: this.px + this.lastIntentAim!.x * 240, y: this.py + this.lastIntentAim!.y * 240 }
        : null);
    const aimX = hasExplicitStickAim ? this.lastIntentAim!.x : this.lastAimX;
    const aimY = hasExplicitStickAim ? this.lastIntentAim!.y : this.lastAimY;
    const fired = this.combat.triggerSkill(
      skillId,
      this.currentTier,
      this.px,
      this.py,
      aimX,
      aimY,
      this.stats,
      this.encounters,
      this.fx,
      this.encounterCallbacks,
      ({ healPct, hitStopMs, shake, flipLeft, grantFlaskCharge, smashRadius, ultCharge }) => {
        this.castPoseMs = 240;
        this.skillRecoveryMs = 170;
        this.player.setFlipX(flipLeft);
        if (smashRadius) this.smashBarricadesNear(this.px, this.py, smashRadius);
        if (ultCharge) this.addUltimateCharge(ultCharge);
        if (healPct) {
          const healed = Math.max(8, Math.round(this.maxHp * healPct));
          this.hp = Math.min(this.maxHp, this.hp + healed);
          this.fx.spawnText(this.px, this.py - 46, `+${healed} HP`, '#4ade80', 17);
        }
        if (grantFlaskCharge && this.flaskCharges < this.maxFlaskCharges) {
          this.flaskCharges = Math.min(this.maxFlaskCharges, this.flaskCharges + 1);
          this.fx.spawnText(this.px, this.py - 68, this.lang === 'pt' ? '+1 FRASCO!' : '+1 FLASK!', '#4ade80', 16);
        }
        if (hitStopMs && !this.reduceShake) this.hitStopMs = Math.max(this.hitStopMs, hitStopMs);
        if (shake) safeCameraShake(this, 130, shake, this.reduceShake);
      },
      this.activeBlessings,
      explicitAim,
      this.talentBonuses,
    );
    if (fired) this.emitHud();
    return fired;
  }

  private makeEncounterCallbacks(): EncounterCallbacks {
    return {
      onPlayerHit: (rawDmg, _srcPt, _srcEn, dazzleMs, fromX, fromY) => {
        if (this.invulnMs > 0 || this.completed || this.defeated) return;
        if (this.civicShieldReady) {
          this.civicShieldReady = false;
          this.invulnMs = 650;
          this.fx.spawnRing(this.px, this.py, 94, 0x38bdf8, 320);
          this.fx.spawnSparks(this.px, this.py - 10, 0x7dd3fc, 12, 170);
          this.fx.spawnText(
            this.px,
            this.py - 62,
            this.lang === 'pt' ? 'ESCUDO CÍVICO!' : 'CIVIC SHIELD!',
            '#7dd3fc',
            18,
            -42,
            880,
          );
          // OLÉ! perfect dodge applies heavy +45 Stagger pressure to nearby Elites & Summit Lieutenants!
          this.encounters.applyStaggerPulse(this.currentTier, this.px, this.py, 220, 45, this.encounterCallbacks);
          soundEngine.playRicochet();
          haptics.trigger('dash');
          return;
        }
        const dmg = Math.max(1, rawDmg - this.stats.armor);
        this.hp = Math.max(0, this.hp - dmg);
        this.invulnMs = 620;
        // Player knockback impulse away from hit origin (150-240 px/s by severity)
        if (fromX !== undefined && fromY !== undefined) {
          const kdx = this.px - fromX;
          const kdy = this.py - fromY;
          const kd = Math.hypot(kdx, kdy) || 1;
          const kImpulse = Math.min(240, 140 + dmg * 3);
          applyKnockback(this.motorBody, (kdx / kd) * kImpulse, (kdy / kd) * kImpulse);
        }
        if (dazzleMs && dazzleMs > 0) {
          this.dazzleMs = Math.max(this.dazzleMs, dazzleMs);
          this.fx.spawnRing(this.px, this.py, 72, 0xf5d0fe, 280);
          this.fx.spawnSparks(this.px, this.py - 12, 0xe879f9, 10, 150);
          this.fx.spawnText(
            this.px,
            this.py - 68,
            this.lang === 'pt' ? 'OFUSCADO!' : 'DAZZLED!',
            '#f0abfc',
            16,
            -38,
            780,
          );
        }
        if (!this.reduceShake) this.hitStopMs = Math.max(this.hitStopMs, 28);
        safeCameraShake(this, 160, 0.008, this.reduceShake);
        soundEngine.playPlayerHurt();
        haptics.trigger('hurt');
        this.fx.spawnText(this.px, this.py - 42, `-${dmg}`, '#f87171', 19);

        // Reflexo Solar (sun_parry) blessing: taking damage reflects a solar counter blast + +15 Alvorada!
        if (this.activeBlessings.has('sun_parry') && this.hp > 0) {
          this.addUltimateCharge(15);
          this.fx.spawnRing(this.px, this.py, 175, 0xfacc15, 300);
          for (const e of [...this.encounters.enemies]) {
            if (e.tierIndex !== this.currentTier || e.hp <= 0) continue;
            if (Math.hypot(e.x - this.px, e.y - this.py) <= 185 + e.radius) {
              const dealt = this.encounters.damageEnemy(
                e,
                Math.round(this.stats.atk * 1.6),
                { knockX: (e.x - this.px) * 1.2, knockY: (e.y - this.py) * 1.2 },
                this.encounterCallbacks,
              );
              if (dealt > 0) this.fx.spawnText(e.x, e.y - 36, `${dealt}!`, '#fde047', 19);
            }
          }
        }

        if (this.hp <= 0) {
          this.defeated = true;
          this.inputCtrl.reset();
          this.actionBuffer.clear();
          soundEngine.setBossActive(false, true);
          soundEngine.stopMusic();
          this.emitHud();
          gameBus.emit('exp:defeat', this.buildSummary(false));
        }
      },
      onPlayerOle: () => this.triggerOle(),
      onTelegraphBurst: (x, y, radius, color) => {
        this.fx.spawnRing(x, y, radius, color, 260);
        if (radius >= 95) this.fx.spawnDecal(x, y + 6, radius * 0.55, color, 1500, 0.16);
      },
      onBossPhase2: (enemy) => {
        safeCameraShake(this, 240, 0.012, this.reduceShake);
        soundEngine.playBossWarning();
        this.showBanner(
          this.lang === 'pt'
            ? `${enemy.namePt} entrou em FASE 2! Cuidado com a rajada!`
            : `${enemy.nameEn} entered PHASE 2! Watch the barrage!`,
        );
        this.emitHud();
      },
      onEnemyStaggered: (enemy) => {
        safeCameraShake(this, 180, 0.01, this.reduceShake);
        soundEngine.playCivicSlam();
        haptics.trigger('crit');
        this.addUltimateCharge(18);
        if (this.talentBonuses.staggerCdRefund > 0) {
          this.combat.refundCooldowns(this.talentBonuses.staggerCdRefund);
        }
        if (this.activeBlessings.has('stagger_breaker')) {
          const heal = Math.round(this.maxHp * 0.12);
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.fx.spawnText(this.px, this.py - 50, `+${heal} HP`, '#4ade80', 16);
          this.fx.spawnRing(enemy.x, enemy.y, 175, 0x38bdf8, 320);
        }
        this.fx.spawnDecal(enemy.x, enemy.y + 8, 95, 0x38bdf8, 1800, 0.24);
        this.fx.spawnText(
          enemy.x,
          enemy.y - 78,
          this.lang === 'pt' ? 'QUEBRA DE POSTURA! +40%' : 'STAGGERED! +40%',
          '#38bdf8',
          22,
          -45,
          1200,
        );
      },
      onEnemyDied: (enemy: ExpeditionEnemy) => {
        this.mobsDefeated += 1;
        this.fx.spawnSparks(
          enemy.x,
          enemy.y - 10,
          enemy.isLieutenant || enemy.isElite ? 0xfacc15 : 0x34d399,
          enemy.isLieutenant ? 20 : enemy.isElite ? 15 : 10,
          195,
        );
        this.fx.spawnRing(
          enemy.x,
          enemy.y,
          enemy.isLieutenant ? 120 : enemy.isElite ? 82 : 58,
          enemy.isLieutenant || enemy.isElite ? 0xfacc15 : 0x34d399,
          320,
        );
        soundEngine.playExplosion();

        this.awardXp(enemy.isLieutenant ? (enemy.lieutenantDef?.isMidBoss ? 220 : 320) : enemy.isElite ? 85 : 32);
        this.addUltimateCharge(enemy.isLieutenant ? 30 : enemy.isElite ? 20 : 8);

        // Check Solar Relay ambush & Optional Shrine guardian completion!
        if (enemy.tag?.startsWith('relay:')) {
          const relayId = enemy.tag.slice(6);
          const relay = this.relays.find((r) => r.def.id === relayId && r.state === 'active');
          if (relay && this.encounters.countAliveByTag(enemy.tag) === 0) {
            relay.state = 'cleared';
            const rShards = relay.def.shards * (this.heroic ? 2 : 1);
            this.shardsEarned += rShards;
            this.awardXp(relay.def.xp);
            this.addUltimateCharge(25);
            this.fx.spawnRing(relay.def.x, relay.def.y, 185, 0x34d399, 460);
            this.fx.spawnSparks(relay.def.x, relay.def.y, 0xfde047, 20, 220);
            this.fx.spawnText(
              relay.def.x,
              relay.def.y - 54,
              this.lang === 'pt' ? `RELÉ LIMPO! +${rShards} Frag.` : `RELAY CLEARED! +${rShards} Shards`,
              '#4ade80',
              19,
              -42,
              1200,
            );
            soundEngine.playLawPassed();
          }
        } else if (enemy.tag?.startsWith('shrine:')) {
          const shrineId = enemy.tag.slice(7);
          const shrine = this.shrines.find((s) => s.def.id === shrineId && s.state === 'active');
          if (shrine && this.encounters.countAliveByTag(enemy.tag) === 0) {
            shrine.state = 'cleared';
            this.gathering.spawnDynamicNode(shrine.tierIndex, shrine.def.rewardChest, this.lang);
            this.fx.spawnRing(shrine.def.rewardChest.x, shrine.def.rewardChest.y, 130, 0xfacc15, 420);
            this.showBanner(
              this.lang === 'pt'
                ? 'GUARDIÃO DERROTADO! Relicário do Santuário liberado!'
                : 'GUARDIAN DEFEATED! Shrine Reliquary unlocked!',
            );
            soundEngine.playLawPassed();
          }
        }

        // Mutirão Impact blessing: felling Elites emits a radial shockwave + heals +15% HP
        if (enemy.isElite && this.activeBlessings.has('civic_flask')) {
          const eliteHeal = Math.round(this.maxHp * 0.15);
          this.hp = Math.min(this.maxHp, this.hp + eliteHeal);
          this.fx.spawnRing(enemy.x, enemy.y, 175, 0x4ade80, 340);
          this.fx.spawnText(this.px, this.py - 52, `+${eliteHeal} HP`, '#4ade80', 17);
          for (const other of [...this.encounters.enemies]) {
            if (other === enemy || other.tierIndex !== enemy.tierIndex || other.hp <= 0) continue;
            if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 185 + other.radius) {
              this.encounters.damageEnemy(
                other,
                Math.round(this.stats.atk * 1.4),
                { stunMs: 700 },
                this.encounterCallbacks,
              );
            }
          }
        }

        const shardMult = this.heroic ? 2 : 1;

        // Drop glowing rarity loot pillars (vacuumed straight into Gabriel on boss defeat!)
        if (enemy.isLieutenant && enemy.lieutenantDef) {
          this.loot.spawnGearPillar(enemy.x, enemy.y, enemy.lieutenantDef.guaranteedDropId, this.lang);
          this.loot.spawnShardPillar(enemy.x + 36, enemy.y + 12, 12 * shardMult, 18, this.lang);
        } else {
          const pool = getLootPoolForMap(this.expDef.mapId);
          const unowned = pool.filter(
            (g) => !this.ownedGear.some((o) => o.id === g.id) && !this.lootedGearIds.includes(g.id),
          );
          const dropChance = enemy.isElite ? (this.heroic ? 0.85 : 0.65) : this.heroic ? 0.34 : 0.22;
          if (randFloat(0, 1) < dropChance && (unowned.length > 0 || (this.heroic && pool.length > 0))) {
            const srcPool = unowned.length > 0 ? unowned : pool;
            const pick = srcPool[randInt(0, srcPool.length - 1)];
            this.loot.spawnGearPillar(enemy.x, enemy.y, pick.id, this.lang);
          } else {
            this.loot.spawnShardPillar(
              enemy.x,
              enemy.y,
              (enemy.isElite ? randInt(10, 16) : randInt(3, 6)) * shardMult,
              enemy.isElite ? randInt(10, 15) : randInt(3, 6),
              this.lang,
            );
          }
        }

        // Check if current tier is now cleared!
        const finalTier = this.expDef.tiers.length as ExpeditionTierIndex;
        const left = this.encounters.countAliveInTier(enemy.tierIndex);
        if (left === 0) {
          if (enemy.tierIndex < finalTier) {
            const unlocked = this.ladders.unlockLadderFrom(enemy.tierIndex, this.lang);
            if (unlocked) {
              this.showBanner(
                this.lang === 'pt'
                  ? `Terraço ${enemy.tierIndex} limpo! Suba a escada dourada!`
                  : `Terrace ${enemy.tierIndex} cleared! Climb the golden ladder!`,
              );
              soundEngine.playLawPassed();
            }
            // Defeating Tier 3 Mid-Boss grants an immediate celebratory Solar Blessing choice!
            if (enemy.tierIndex === 3 && !this.offeredBlessingTiers.has(3)) {
              this.offeredBlessingTiers.add(3);
              const options = pickRandomBlessings(this.activeBlessings, 3);
              if (options.length > 0) {
                this.paused = true;
                this.inputCtrl.reset();
                this.actionBuffer.clear();
                gameBus.emit('exp:modal_blessing', { tierIndex: 3, options });
              }
            }
          } else if (!this.exitSanctuaryOpen) {
            // Tier 6 Summit Boss cleared -> Unseal the Northern Solar Exit Sanctuary so the player can collect ALL chests & loot!
            this.exitSanctuaryOpen = true;
            this.terrain.openExitSanctuary();
            soundEngine.setBossActive(false, true);
            soundEngine.setSolarpunkPct(100);
            this.slowMoMs = 240;
            const es = this.expDef.exitSanctuary;
            if (es) {
              this.gathering.spawnDynamicNode(finalTier, es.vaultChest, this.lang);
              this.fx.spawnRing(es.gateX, es.gateY, 210, 0xfacc15, 520);
              this.fx.spawnSparks(es.gateX, es.gateY, 0xfde047, 24, 240);
            }
            this.showBanner(
              this.lang === 'pt'
                ? 'PORTÃO NORTE ABERTO! Colete todos os baús e entre na saída!'
                : 'NORTH EXIT OPEN! Collect all chests and step into the exit!',
            );
            this.fx.spawnRing(enemy.x, enemy.y, 165, 0xfacc15, 480);
            this.fx.spawnSparks(enemy.x, enemy.y - 12, 0xfde047, 24, 240);
            soundEngine.playLawPassed();
            haptics.trigger('law');
          }
        }
        this.emitHud();
      },
    };
  }

  private respawnAtCheckpoint(): void {
    if (!this.defeated) return;
    this.defeated = false;
    const camp = this.expDef.tiers[this.checkpointTier - 1].campPos;
    this.currentTier = this.checkpointTier;
    this.px = camp.x;
    this.py = camp.y - 20;
    this.vx = 0;
    this.vy = 0;
    this.motorBody = { x: this.px, y: this.py, vx: 0, vy: 0, kx: 0, ky: 0, r: 20 };
    this.actionBuffer.clear();
    this.simNowMs = 0;
    this.hp = this.maxHp;
    // Fair failure rule: reset living bosses/elites to full HP & spawn, keep loot/XP, refill 2 of 3 flasks.
    this.encounters.resetLivingBossesAndElitesForRetry(this.checkpointTier);
    this.flaskCharges = Math.min(this.maxFlaskCharges, 2 + this.talentBonuses.extraFlaskCharges);
    this.campFlaskRefillArmed = false;
    this.flaskCdMs = 0;
    this.dazzleMs = 0;
    this.invulnMs = 1500;
    this.civicShieldReady = this.activeBlessings.has('solar_vanguard');
    this.player.setPosition(this.px, this.py);
    this.cameras.main.centerOn(this.px, this.py - 68);
    this.terrain.syncGroundPosition();
    this.fx.spawnRing(this.px, this.py, 110, 0x34d399, 450);
    this.fx.spawnText(
      this.px,
      this.py - 52,
      this.lang === 'pt' ? 'DE VOLTA AO ACAMPAMENTO!' : 'BACK AT CAMP!',
      '#4ade80',
      18,
    );
    this.lastMusicTier = 0;
    this.syncMusicEscalation();
    soundEngine.startMusic();
    this.emitHud();
  }

  private syncMusicEscalation(): void {
    const finalTier = this.expDef.tiers.length;
    if (this.currentTier !== this.lastMusicTier) {
      this.lastMusicTier = this.currentTier;
      const phase = this.currentTier >= 5 ? 3 : this.currentTier >= 3 ? 2 : 1;
      const pct = Math.min(95, Math.round((this.currentTier / Math.max(1, finalTier)) * 95));
      soundEngine.setMusicPhase(phase);
      soundEngine.setSolarpunkPct(pct);
    }
    const lt = this.encounters.getActiveLieutenant(this.currentTier);
    const bossEngaged = Boolean(
      !this.completed && !this.exitSanctuaryOpen && lt && lt.hp > 0 && Math.hypot(this.px - lt.x, this.py - lt.y) < 580,
    );
    soundEngine.setBossActive(bossEngaged);
  }

  private buildSummary(victory: boolean): ExpeditionSummary {
    const lootSet = new Set(this.lootedGearIds);
    if (victory) {
      lootSet.add(this.expDef.clearReward.guaranteedGearId);
    }
    // Clear bonus shards & gratitude are credited + added once in App.tsx (exact wallet parity!)
    return {
      mapId: this.expDef.mapId,
      victory,
      timeSec: Math.round(this.timeSec),
      mobsDefeated: this.mobsDefeated,
      nodesGathered: this.gathering.counts.gathered,
      shardsEarned: this.shardsEarned,
      metaGratitudeEarned: this.gratitudeEarned,
      xpEarned: this.xpEarned,
      newHeroLevel: this.heroLevel,
      newHeroXp: this.heroXp,
      lootedGearIds: [...lootSet],
      firstClear: false, // Filled by App.tsx against PlayerProfile
      unlockedArena: victory,
      heroic: this.heroic,
    };
  }

  private finishExpedition(victory: boolean): void {
    this.running = false;
    this.inputCtrl.reset();
    soundEngine.stopMusic();

    if (victory) {
      void publishWorldPresence({
        mapId: this.expDef.mapId,
        playerKey: this.playerKey,
        nicknameSeed: this.nicknameSeed,
        tier: this.expDef.tiers.length as ExpeditionTierIndex,
        gearRarity: this.stats.highestRarity,
        cosmetic: this.cosmetic,
        emoteId: 5,
        x: this.px,
        y: this.py,
        nodesDelta: this.gathering.counts.gathered,
        cleared: true,
      });
    }

    gameBus.emit(victory ? 'exp:complete' : 'exp:defeat', this.buildSummary(victory));
  }

  private playHeroAnim(key: string): void {
    if (this.player.anims.currentAnim?.key !== key) {
      this.player.play(key, true);
    }
  }

  private handleGatherComplete(ev: GatherCompleteEvent): void {
    const yieldMult = 1 + Math.max(0, this.stats.gatherPct) / 100;
    const shardGain = Math.max(1, Math.round(ev.node.shards * (this.heroic ? 2 : 1) * yieldMult));
    this.shardsEarned += shardGain;
    this.gratitudeEarned += ev.node.gratitude;
    this.awardXp(ev.node.xp);
    if (this.activeBlessings.has('cerrado_bloom')) {
      this.addUltimateCharge(20);
    }
    const isChest = Boolean(ev.node.isChest);
    this.fx.spawnRing(ev.x, ev.y, isChest ? 96 : 74, isChest ? 0xfacc15 : 0x4ade80, 360);
    this.fx.spawnSparks(ev.x, ev.y, 0xfde047, isChest ? 18 : 12, isChest ? 210 : 175);
    this.fx.spawnText(ev.x, ev.y - 46, `+${shardGain}  +${ev.node.gratitude}`, isChest ? '#fde047' : '#4ade80', 17);
    soundEngine.playGratitudeBurst();
    haptics.trigger(isChest ? 'law' : 'gratitude');

    // Hidden Solar Chests guarantee a bonus Gear pillar!
    if (isChest) {
      const pool = getLootPoolForMap(this.expDef.mapId);
      const unowned = pool.filter(
        (g) => !this.ownedGear.some((o) => o.id === g.id) && !this.lootedGearIds.includes(g.id),
      );
      const pick = unowned.length > 0 ? unowned[randInt(0, unowned.length - 1)] : pool[randInt(0, pool.length - 1)];
      if (pick) {
        this.loot.spawnGearPillar(ev.x + 28, ev.y + 18, pick.id, this.lang);
      }
    }

    this.pushLootToast({
      gearId: null,
      rarity: isChest ? 'epic' : 'common',
      label: ev.node.name,
      isNew: false,
      shards: shardGain,
    });
    gameBus.emit('exp:loot_picked', { gearId: null, shards: shardGain, gratitude: ev.node.gratitude });
    this.emitHud();
  }

  private handleLootCollected(ev: LootCollectedEvent): void {
    let totalShards = ev.shards;
    this.gratitudeEarned += ev.gratitude;
    soundEngine.playGratitudeBurst();
    haptics.trigger('gratitude');
    if (ev.gearId) {
      const def = GEAR_BY_ID[ev.gearId];
      const isNew = !this.ownedGear.some((o) => o.id === ev.gearId) && !this.lootedGearIds.includes(ev.gearId);
      this.lootedGearIds.push(ev.gearId);
      if (def) {
        if (isNew) {
          this.fx.spawnRing(ev.x, ev.y, 88, RARITY_META[def.rarity].hex, 360);
          this.fx.spawnText(ev.x, ev.y - 54, def.name[this.lang], RARITY_META[def.rarity].color, 18);
          this.pushLootToast({ gearId: def.id, rarity: def.rarity, label: def.name, isNew: true });
        } else {
          // Auto-dismantle duplicate gear into a celebratory Solar Shard burst!
          const dismantleShards = 20 * (this.heroic ? 2 : 1);
          totalShards += dismantleShards;
          this.fx.spawnRing(ev.x, ev.y, 98, 0x38bdf8, 380);
          this.fx.spawnSparks(ev.x, ev.y - 10, 0x7dd3fc, 14, 185);
          this.fx.spawnText(
            ev.x,
            ev.y - 56,
            this.lang === 'pt' ? `DUPLICADO → +${dismantleShards} Frag.!` : `DUPLICATE → +${dismantleShards} Shards!`,
            '#7dd3fc',
            17,
            -44,
            1050,
          );
          this.pushLootToast({
            gearId: def.id,
            rarity: def.rarity,
            label: {
              pt: `${def.name.pt} → Desmontado`,
              en: `${def.name.en} → Dismantled`,
            },
            isNew: false,
            shards: dismantleShards,
          });
        }
      }
    } else {
      this.fx.spawnText(ev.x, ev.y - 38, `+${totalShards}`, '#38bdf8', 16);
    }
    this.shardsEarned += totalShards;
    gameBus.emit('exp:loot_picked', { gearId: ev.gearId, shards: totalShards, gratitude: ev.gratitude });
    this.emitHud();
  }

  override update(_time: number, delta: number): void {
    if (this.running && this.paused && !this.defeated && !this.completed) {
      this.inputCtrl?.pollPauseOnly();
    }
    if (!this.running || this.paused || this.defeated) {
      crashRunEnded();
      return;
    }
    crashHeartbeat({
      mode: 'expedition',
      map: this.expDef.mapId,
      t: Math.round(this.timeSec),
      fps: Math.round(this.game.loop.actualFps),
      enemies: this.encounters.enemies.length,
      objects: this.children.list.length,
    });
    const rawDtMs = Math.min(50, delta);

    if (this.hitStopMs > 0) {
      this.hitStopMs = Math.max(0, this.hitStopMs - rawDtMs);
      return;
    }

    let scale = 1;
    if (this.slowMoMs > 0) {
      this.slowMoMs = Math.max(0, this.slowMoMs - rawDtMs);
      scale = 0.42;
    }

    const dtMs = rawDtMs * scale;
    const dtSec = dtMs / 1000;
    this.simNowMs += dtMs;
    if (!this.completed) this.timeSec += dtSec;

    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - dtMs);
    if (this.dazzleMs > 0) this.dazzleMs = Math.max(0, this.dazzleMs - dtMs);
    if (this.dashCdMs > 0) this.dashCdMs = Math.max(0, this.dashCdMs - dtMs);
    if (this.flaskCdMs > 0) this.flaskCdMs = Math.max(0, this.flaskCdMs - dtMs);
    if (this.castPoseMs > 0) this.castPoseMs = Math.max(0, this.castPoseMs - dtMs);
    if (this.skillRecoveryMs > 0) this.skillRecoveryMs = Math.max(0, this.skillRecoveryMs - dtMs);
    if (this.overdriveMs > 0) {
      this.overdriveMs = Math.max(0, this.overdriveMs - dtMs);
      if (this.overdriveMs <= 0) this.recomputeStats();
    }
    this.combat.tickCooldowns(dtMs);
    if (this.bannerMs > 0) {
      this.bannerMs = Math.max(0, this.bannerMs - rawDtMs);
      if (this.bannerMs <= 0) this.bannerText = null;
    }
    for (let i = this.lootToasts.length - 1; i >= 0; i--) {
      this.lootToasts[i].ms -= rawDtMs;
      if (this.lootToasts[i].ms <= 0) this.lootToasts.splice(i, 1);
    }

    // 1. Unified InputIntent + 130 ms ActionBuffer consumption (dash-cancel & skill queuing)
    const intent = this.inputCtrl.readIntent(this.px, this.py);
    const move = intent.move;
    const moveMag = move.mag;
    this.lastIntentAim = intent.aim;
    if (moveMag > 0.08) {
      this.lastAimX = move.x / moveMag;
      this.lastAimY = move.y / moveMag;
    }
    this.drainBufferedActions();

    const use4FrameWalk = this.playerTexture === TEXTURE_KEYS.player && this.anims.exists('gabriel_walk_side');

    let speedMag = 0;
    if (this.ladders.climb.active) {
      const climbRes = this.ladders.update(dtSec);
      if (climbRes) {
        this.px = climbRes.x;
        this.py = climbRes.y;
        this.vx = 0;
        this.vy = -180;
        speedMag = 180;
        this.playHeroAnim(use4FrameWalk ? 'gabriel_walk_up' : this.playerAnim('gabriel_run_up'));
        if (climbRes.finishedTier !== null) {
          this.currentTier = climbRes.finishedTier;
          if (this.currentTier > this.checkpointTier) {
            this.checkpointTier = this.currentTier;
            this.terrain.activateCamp(this.checkpointTier);
            const healAmt = Math.round(this.maxHp * 0.45);
            this.hp = Math.min(this.maxHp, this.hp + healAmt);
            this.flaskCharges = this.maxFlaskCharges;
            this.flaskCdMs = 0;
            this.fx.spawnRing(this.px, this.py, 96, 0x34d399, 380);
            this.fx.spawnText(
              this.px,
              this.py - 84,
              this.lang === 'pt'
                ? `ACAMPAMENTO • FRASCO ${this.maxFlaskCharges}/${this.maxFlaskCharges}`
                : `CAMP • FLASK ${this.maxFlaskCharges}/${this.maxFlaskCharges}`,
              '#4ade80',
              17,
            );
            const tierDef = this.expDef.tiers[this.currentTier - 1];
            this.showBanner(`${tierDef.name[this.lang]} — ${tierDef.storyBeat[this.lang]}`);
            soundEngine.playGratitudeBurst();
            void publishWorldPresence({
              mapId: this.expDef.mapId,
              playerKey: this.playerKey,
              nicknameSeed: this.nicknameSeed,
              tier: this.currentTier,
              gearRarity: this.stats.highestRarity,
              cosmetic: this.cosmetic,
              emoteId: this.currentTier - 1,
              x: this.px,
              y: this.py,
            });
            if (this.activeBlessings.has('solar_vanguard')) {
              this.civicShieldReady = true;
            }
            if (
              (this.currentTier === 2 || this.currentTier === 4 || this.currentTier === 5) &&
              !this.offeredBlessingTiers.has(this.currentTier)
            ) {
              this.offeredBlessingTiers.add(this.currentTier);
              const options = pickRandomBlessings(this.activeBlessings, 3);
              if (options.length > 0) {
                this.paused = true;
                this.inputCtrl.reset();
                this.actionBuffer.clear();
                gameBus.emit('exp:modal_blessing', { tierIndex: this.currentTier, options });
              }
            }
          }
          this.emitHud();
        }
      }
    } else {
      this.ladders.update(dtSec);

      // Check ladder entry if pushing into it
      if (!this.completed && this.ladders.tryStartClimb(this.px, this.py, this.currentTier, move.y)) {
        soundEngine.playFootstep('ladder');
        this.motorBody.vx = 0;
        this.motorBody.vy = 0;
        this.motorBody.kx = 0;
        this.motorBody.ky = 0;
      } else {
        const dazzleMult = this.dazzleMs > 0 ? 0.7 : 1;
        const hazardSpeedMult = this.hazards.getSpeedMult(this.px, this.py, this.currentTier, true);
        const baseSpeed = 230 * (1 + this.stats.speedPct / 100) * dazzleMult * hazardSpeedMult;

        // Sync motor body from scene coords (supports external teleports / debug probes cleanly)
        this.motorBody.x = this.px;
        this.motorBody.y = this.py;

        const isDashing = this.dashTimerMs > 0;
        if (isDashing) {
          this.dashTimerMs = Math.max(0, this.dashTimerMs - dtMs);
          this.motorBody.vx = this.dashDirX * 620;
          this.motorBody.vy = this.dashDirY * 620;
          this.playHeroAnim(this.playerAnim('gabriel_dash'));
          if (Math.abs(this.dashDirX) > 0.15) this.player.setFlipX(this.dashDirX < 0);

          this.dashGhostTimerMs -= dtMs;
          if (this.dashGhostTimerMs <= 0) {
            this.dashGhostTimerMs = 45;
            const cos = COSMETICS_BY_ID[this.cosmetic];
            this.fx.spawnDashGhost(
              this.px,
              this.py,
              this.playerTexture,
              6,
              this.player.scaleX,
              this.player.scaleY,
              this.player.flipX,
              cos?.trailColor ?? 0x34d399,
              this.player.depth - 0.1,
            );
          }
        }

        // Smash destructible Act I barricades on Dash + river_flow tidal dash surge damage!
        if (isDashing) {
          this.smashBarricadesNear(this.motorBody.x, this.motorBody.y, this.motorBody.r + 20);
          if (this.activeBlessings.has('river_flow')) {
            for (const e of [...this.encounters.enemies]) {
              if (e.tierIndex !== this.currentTier || e.hp <= 0 || this.dashSurgeHitIds.has(e.id)) continue;
              if (Math.hypot(this.motorBody.x - e.x, this.motorBody.y - e.y) <= this.motorBody.r + e.radius + 42) {
                this.dashSurgeHitIds.add(e.id);
                const dealt = this.encounters.damageEnemy(
                  e,
                  Math.round(this.stats.atk * 1.15),
                  { knockX: this.dashDirX * 180, knockY: this.dashDirY * 180, stagger: 16 },
                  this.encounterCallbacks,
                );
                if (dealt > 0) {
                  this.fx.spawnText(e.x, e.y - 36, `${dealt}`, '#38bdf8', 17);
                  this.fx.spawnSparks(e.x, e.y, 0x38bdf8, 6, 150);
                }
              }
            }
          }
        }

        // Combined solid colliders (terrain landmarks + unbroken barricades + ungathered resource nodes)
        const solidColliders: CircleCollider[] = [
          ...this.terrain.getCollidersForTier(this.currentTier),
          ...this.gathering.colliders,
        ];

        stepMotor(this.motorBody, move.x, move.y, baseSpeed, dtSec, solidColliders, DEFAULT_MOTOR_TUNING, {
          overrideVelocity: isDashing,
          aimX: intent.aim?.x,
          aimY: intent.aim?.y,
        });

        // Soft separation against enemies when not dashing
        if (!isDashing) {
          for (const e of this.encounters.enemies) {
            if (e.tierIndex !== this.currentTier || e.hp <= 0) continue;
            const dx = this.motorBody.x - e.x;
            const dy = this.motorBody.y - e.y;
            const d = Math.hypot(dx, dy);
            const minD = this.motorBody.r + e.radius * 0.82;
            if (d > 0.01 && d < minD) {
              const push = (minD - d) * 0.72;
              this.motorBody.x += (dx / d) * push;
              this.motorBody.y += (dy / d) * push;
            }
          }
        }

        const tierDef = this.expDef.tiers[this.currentTier - 1];
        const es = this.expDef.exitSanctuary;
        const onFinalTier = this.currentTier === this.expDef.tiers.length;
        if (
          this.exitSanctuaryOpen &&
          onFinalTier &&
          es &&
          this.motorBody.y < tierDef.yMin + 28 &&
          (Math.abs(this.motorBody.x - es.gateX) <= es.gateHalfW - 14 || this.motorBody.y < tierDef.yMin + 10)
        ) {
          // Inside the newly opened Northern Exit Sanctuary alcove!
          clampBodyToBounds(
            this.motorBody,
            es.gateX - es.gateHalfW - 44,
            es.gateX + es.gateHalfW + 44,
            es.alcoveTopY + 24,
            tierDef.yMax - 14,
          );
        } else {
          clampBodyToBounds(this.motorBody, 108, this.expDef.worldWidth - 108, tierDef.yMin + 14, tierDef.yMax - 14);
        }
        this.px = this.motorBody.x;
        this.py = this.motorBody.y;
        this.vx = this.motorBody.vx;
        this.vy = this.motorBody.vy;
        speedMag = Math.hypot(this.vx, this.vy);

        if (!isDashing) {
          const runningNorth = speedMag > 26 && this.vy < -32 && Math.abs(this.vy) > Math.abs(this.vx) * 0.72;
          const runningSouth = speedMag > 26 && this.vy > 32 && Math.abs(this.vy) > Math.abs(this.vx) * 0.72;

          if (this.castPoseMs > 0 && speedMag < 75) {
            this.playHeroAnim(this.playerAnim('gabriel_cast'));
          } else if (speedMag > 24) {
            if (use4FrameWalk) {
              const walkAnim = runningNorth
                ? 'gabriel_walk_up'
                : runningSouth
                  ? 'gabriel_walk_down'
                  : 'gabriel_walk_side';
              this.playHeroAnim(walkAnim);
            } else {
              this.playHeroAnim(this.playerAnim(runningNorth ? 'gabriel_run_up' : 'gabriel_run_side'));
            }
            if (!runningNorth && !runningSouth && Math.abs(this.vx) > 16) {
              this.player.setFlipX(this.vx < 0);
            }
          } else if (this.castPoseMs > 0) {
            this.playHeroAnim(this.playerAnim('gabriel_cast'));
          } else {
            this.playHeroAnim(this.playerAnim('gabriel_idle'));
          }
        }
      }
    }

    // Stride squash/stretch, subtle tilt & footstep dust (eliminates sliding!)
    if (speedMag > 24 && this.dashTimerMs <= 0) {
      this.stridePhase += dtSec * 15;
      this.footstepDustMs -= dtMs;
      if (this.footstepDustMs <= 0 && !this.ladders.climb.active) {
        this.footstepDustMs = 175;
        this.fx.spawnSparks(this.px + randFloat(-5, 5), this.py + 22, 0xd1fae5, 2, 42);
        const surf =
          this.expDef.mapId === 'river'
            ? 'wood'
            : this.expDef.mapId === 'fire'
              ? 'ash'
              : this.expDef.mapId === 'congress'
                ? 'marble'
                : 'stone';
        soundEngine.playFootstep(surf);
      }
    }
    // Natural run: cadence follows ground speed, body bounces on footfalls, leans into side runs.
    const onFoot = speedMag > 24 && this.dashTimerMs <= 0 && !this.ladders.climb.active;
    const curAnim = this.player.anims.currentAnim?.key ?? '';
    const pose = updateHeroRunPose(this.player, speedMag, onFoot, /(run|walk)_side/.test(curAnim), this.timeSec);
    this.heroLiftPx = pose.liftPx;
    this.player.scaleX = Phaser.Math.Linear(this.player.scaleX, this.playerBaseScale * pose.scaleX, 0.35);
    this.player.scaleY = Phaser.Math.Linear(this.player.scaleY, this.playerBaseScale * pose.scaleY, 0.35);
    this.player.setRotation(Phaser.Math.Linear(this.player.rotation, pose.rotation, 0.2));

    // Sync hero rig, boots shadow & overhead nameplate cleanly ABOVE Gabriel's hair!
    const playerDepth = 10 + this.py / 400;
    this.player.setPosition(this.px, this.py - pose.liftPx).setDepth(playerDepth);
    this.player.setAlpha(this.invulnMs > 0 && Math.floor(this.invulnMs / 65) % 2 === 0 ? 0.55 : 1);
    this.playerShadow
      .setPosition(this.px, this.py + 26 * HERO_K)
      .setScale(1.15 - pose.liftPx * 0.02, 0.85 - pose.liftPx * 0.015);
    this.playerLabel.setPosition(this.px, this.py - 88 * HERO_K);
    this.drawInGameGearRig(playerDepth, speedMag);

    const rMeta = RARITY_META[this.stats.highestRarity];
    const windBoost = this.hazards.hasWindBoost();
    const dazzled = this.dazzleMs > 0;
    const auraColor = dazzled ? 0xe879f9 : windBoost ? 0x34d399 : rMeta.hex;
    const auraAlpha = dazzled || windBoost ? 0.85 : 0.52;
    const hasTarget = this.combat.hasTargetInRange(this.currentTier, this.px, this.py, this.encounters);
    const auraKey = `${auraColor}|${auraAlpha}|${this.civicShieldReady}|${hasTarget}`;
    if (auraKey !== this.playerAuraKey) {
      this.playerAuraKey = auraKey;
      this.playerAura.clear();
      this.playerAura.lineStyle(2.5, auraColor, auraAlpha);
      this.playerAura.strokeEllipse(0, 20, 52, 24);
      if (this.civicShieldReady) {
        this.playerAura.lineStyle(2.5, 0x38bdf8, 0.75);
        this.playerAura.strokeCircle(0, -10, 40);
      }
      if (hasTarget) {
        this.playerAura.lineStyle(1.5, 0x34d399, 0.22);
        this.playerAura.strokeCircle(0, 0, 158);
      }
    }
    this.playerAura.setPosition(this.px, this.py);

    // Gentle HP regen + Solar Flask refill when standing by an activated Camp Checkpoint
    if (this.terrain.isNearActiveCamp(this.px, this.py)) {
      if (this.campFlaskRefillArmed && this.flaskCharges < this.maxFlaskCharges) {
        this.flaskCharges = this.maxFlaskCharges;
        this.fx.spawnRing(this.px, this.py, 72, 0x4ade80, 320);
        this.fx.spawnText(
          this.px,
          this.py - 68,
          this.lang === 'pt'
            ? `FRASCO ${this.maxFlaskCharges}/${this.maxFlaskCharges}!`
            : `FLASK ${this.maxFlaskCharges}/${this.maxFlaskCharges}!`,
          '#4ade80',
          16,
        );
        soundEngine.playGratitudeBurst();
      }
      if (this.hp < this.maxHp) {
        this.campHealAccSec += dtSec;
        if (this.campHealAccSec >= 0.45) {
          this.campHealAccSec = 0;
          const heal = Math.max(4, Math.round(this.maxHp * 0.04));
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.fx.spawnText(this.px, this.py - 40, `+${heal}`, '#4ade80', 13, -32, 520);
        }
      }
    } else if (!this.campFlaskRefillArmed) {
      this.campFlaskRefillArmed = true;
    }

    // 2. Update Expedition Systems
    const remainingChests = Math.max(0, this.gathering.chestCounts.total - this.gathering.chestCounts.opened);
    this.terrain.update(dtSec, remainingChests);
    this.updateRelaysAndShrines();
    this.syncMusicEscalation();

    // Check if Gabriel walked into the opened Northern Exit Portal after collecting treasures!
    if (this.exitSanctuaryOpen && !this.exitPortalEntered && !this.completed && this.expDef.exitSanctuary) {
      const es = this.expDef.exitSanctuary;
      if (
        this.currentTier === this.expDef.tiers.length &&
        Math.hypot(this.px - es.portalX, this.py - es.portalY) <= 68
      ) {
        this.exitPortalEntered = true;
        this.completed = true;
        this.victoryLootStage = 'wait_vacuum';
        this.victoryStageMs = 260;
        this.showBanner(
          this.lang === 'pt'
            ? 'EXPEDIÇÃO CONCLUÍDA! Recolhendo espólios finais...'
            : 'EXPEDITION COMPLETE! Collecting final spoils...',
        );
        this.fx.spawnRing(es.portalX, es.portalY, 175, 0xfacc15, 480);
        soundEngine.playLawPassed();
        haptics.trigger('law');
      }
    }

    if (!this.ladders.climb.active && !this.completed) {
      const callbacks = this.encounterCallbacks;
      this.combat.updateAutoBasic(
        dtMs,
        this.currentTier,
        this.px,
        this.py,
        this.stats,
        this.encounters,
        this.fx,
        callbacks,
        this.onAutoBasicCast,
        this.talentBonuses,
        this.activeBlessings,
        (amt) => this.addUltimateCharge(amt),
      );
      if (!this.exitSanctuaryOpen) {
        this.hazards.update(
          dtSec,
          dtMs,
          this.currentTier,
          this.px,
          this.py,
          this.dashTimerMs > 0,
          this.encounters.enemies,
          this.hazardCallbacks,
        );
      }
      this.encounters.update(
        dtSec,
        dtMs,
        this.currentTier,
        this.expDef,
        this.px,
        this.py,
        this.dashTimerMs > 0,
        callbacks,
        this.terrain.getCollidersForTier(this.currentTier),
        this.getEnemySpeedMult,
      );
      this.gathering.update(dtSec, this.px, this.py, this.stats.gatherPct, this.lang, this.onGatherComplete);
    }

    this.loot.update(dtSec, this.px, this.py, this.onLootCollected);

    this.fx.update(dtSec, dtMs);

    // Dramatic post-boss Loot Vacuum state machine: guarantees every dropped chest/pillar flies into Gabriel BEFORE Victory modal opens!
    if (this.victoryLootStage !== 'none') {
      this.victoryStageMs -= rawDtMs;
      if (this.victoryLootStage === 'wait_vacuum' && this.victoryStageMs <= 0) {
        this.loot.startVacuumAll();
        this.fx.spawnRing(this.px, this.py, 150, 0xfacc15, 380);
        this.victoryLootStage = 'vacuuming';
        this.victoryStageMs = 2400;
      } else if (this.victoryLootStage === 'vacuuming' && (this.loot.pendingCount === 0 || this.victoryStageMs <= 0)) {
        this.player.play(this.playerAnim('gabriel_victory'), true);
        this.fx.spawnRing(this.px, this.py, 130, 0x34d399, 460);
        this.fx.spawnSparks(this.px, this.py - 12, 0xfde047, 18, 200);
        this.fx.spawnText(
          this.px,
          this.py - 72,
          this.lang === 'pt' ? 'TESOUROS COLETADOS!' : 'SPOILS COLLECTED!',
          '#fde047',
          20,
          -34,
          950,
        );
        soundEngine.playGratitudeBurst();
        this.victoryLootStage = 'celebrate';
        this.victoryStageMs = 950;
      } else if (this.victoryLootStage === 'celebrate' && this.victoryStageMs <= 0) {
        this.victoryLootStage = 'none';
        this.finishExpedition(true);
        return;
      }
    }

    // Throttled HUD broadcast (~10 Hz)
    this.hudTimerMs += rawDtMs;
    if (this.hudTimerMs >= 100) {
      this.hudTimerMs = 0;
      this.emitHud();
    }
  }

  /** Which way Gabriel's face points on the current frame (drives visor/cape placement). */
  private heroView(): 'side' | 'front' | 'back' {
    const f = Number(this.player.frame.name);
    if (this.player.texture.key === TEXTURE_KEYS.playerWalk) return f >= 8 ? 'front' : f >= 4 ? 'back' : 'side';
    if (f === 4 || f === 5) return 'back';
    if (f === 0 || f === 7) return 'front';
    return 'side';
  }

  /** Renders live equipped Mantle cape, glass Visor, Solar Gauntlet glow, and orbiting Emblem right onto Gabriel. */
  private drawInGameGearRig(playerDepth: number, speedMag: number): void {
    const rig = this.equippedVisualRig;
    const facing = this.player.flipX ? -1 : 1;
    const K = HERO_K;
    const view = this.heroView();
    const x = this.px;
    const y = this.py - this.heroLiftPx;

    // Illustrated flowing cape sprite (replaces flat polygon) with biome tint + dynamic run sway.
    // Outfits that already wear a cape in their art skip the overlay.
    if (rig.mantle && this.cosmetic !== 'ipe_cape' && this.textures.exists(EXP_TEX.gearCape)) {
      if (this.playerCapeSprite.texture.key !== EXP_TEX.gearCape) {
        this.playerCapeSprite.setTexture(EXP_TEX.gearCape);
      }
      const running = speedMag > 20;
      const flutter = Math.sin(this.timeSec * (running ? 11 : 3.2));
      const backOffsetX = view === 'side' ? -facing * (running ? 8 : 4) * K : 0;
      const capeScaleY = 0.145 * K;
      const capeScaleX = (view === 'side' ? 0.115 : 0.145) * K * (1 + flutter * (running ? 0.06 : 0.025));
      this.playerCapeSprite
        .setVisible(true)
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
    this.playerGearGfx.setDepth(playerDepth + 0.08);

    // 1. Equipped VISOR — slim tinted glass lens that wraps the eyes (skipped for the visor outfit,
    //    which already has one in its art). Seen from behind only the strap shows.
    if (rig.visor && this.cosmetic !== 'cerrado_visor') {
      const g = this.playerGearGfx;
      const tint = rig.visor.primaryHex;
      // eyes sit ~52 px down the 256 px frame; origin is 0.72 (184 px) → (52 - 184) = -132 px
      const ey = y - 132 * HERO_SCALE;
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
        const glint = ((this.timeSec * 0.45) % 1) * 26 - 13;
        g.lineStyle(1.1, 0xffffff, 0.7);
        g.lineBetween(cx + glint - 1.5, ey - 1, cx + glint + 1.5, ey - 1);
      } else {
        // Side profile: wraparound lens on the face front, thin strap back to the ear.
        const fx = x + 13 * facing;
        g.lineStyle(1.1, rim, 0.75);
        g.lineBetween(x - 3 * facing, ey - 0.5, fx - 5 * facing, ey - 0.5);
        const pts = [
          new Phaser.Geom.Point(fx - 5.5 * facing, ey - 2.5),
          new Phaser.Geom.Point(fx + 4 * facing, ey - 2),
          new Phaser.Geom.Point(fx + 5 * facing, ey + 1.5),
          new Phaser.Geom.Point(fx - 5.5 * facing, ey + 2.5),
        ];
        g.fillStyle(tint, 0.38);
        g.fillPoints(pts, true);
        g.lineStyle(1.2, rim, 0.9);
        g.strokePoints(pts, true);
        g.lineStyle(1, 0xffffff, 0.75 * (0.5 + 0.5 * Math.sin(this.timeSec * 3)));
        g.lineBetween(fx - 2 * facing, ey - 1.2, fx + 3 * facing, ey - 0.8);
      }
    }

    // 2. Equipped TOOL — pulsing Solar Gauntlet energy halo on Gabriel's weapon hand
    if (rig.tool) {
      const gx = x + facing * 17 * K;
      const gy = y - 22 * K;
      const pulse = 0.72 + 0.28 * Math.sin(this.timeSec * 6.5);
      this.playerGearGfx.fillStyle(rig.tool.primaryHex, 0.32 * pulse);
      this.playerGearGfx.fillCircle(gx, gy, rig.toolTier >= 3 ? 11 : 8);
      this.playerGearGfx.lineStyle(2.2, rig.tool.secondaryHex, 0.95);
      this.playerGearGfx.strokeCircle(gx, gy, rig.toolTier >= 3 ? 7 : 5.5);
      this.playerGearGfx.fillStyle(0xffffff, 0.9);
      this.playerGearGfx.fillCircle(gx, gy, 2.5);
    }

    // 3. Equipped EMBLEM — orbiting holographic diamond crest circling Gabriel's shoulders
    if (rig.emblem) {
      const ang = this.timeSec * 2.4;
      const ex = x + Math.cos(ang) * 27 * K;
      const ey = y - 42 * K + Math.sin(ang) * 7;
      this.playerGearGfx.fillStyle(rig.emblem.primaryHex, 0.95);
      this.playerGearGfx.lineStyle(1.6, 0x061511, 0.9);
      this.playerGearGfx.fillPoints(
        [
          new Phaser.Geom.Point(ex, ey - 6),
          new Phaser.Geom.Point(ex + 5, ey),
          new Phaser.Geom.Point(ex, ey + 6),
          new Phaser.Geom.Point(ex - 5, ey),
        ],
        true,
      );
      this.playerGearGfx.strokePoints(
        [
          new Phaser.Geom.Point(ex, ey - 6),
          new Phaser.Geom.Point(ex + 5, ey),
          new Phaser.Geom.Point(ex, ey + 6),
          new Phaser.Geom.Point(ex - 5, ey),
        ],
        true,
      );
    }

    // 4. Full 4-Piece Set Bonus radiant ring around boots
    if (rig.setActive) {
      const pulse = 0.55 + 0.45 * Math.sin(this.timeSec * 4.5);
      this.playerGearGfx.lineStyle(2.4, rig.accentHex, 0.55 + pulse * 0.35);
      this.playerGearGfx.strokeEllipse(x, this.py + 20 * K, (62 + pulse * 6) * K, (28 + pulse * 3) * K);
    }
  }

  private emitHud(): void {
    const tierDef = this.expDef.tiers[this.currentTier - 1];
    const lt = this.encounters.getActiveLieutenant(this.currentTier);
    const hasteMult = 1 / (1 + Math.max(0, this.stats.hastePct) / 100);
    const dashMax = Math.round(EXP_DASH_CD_MS * hasteMult);

    const w = this.expDef.worldWidth;
    const h = this.expDef.worldHeight;
    const radarPoints: ExpeditionRadarPoint[] = [];

    // Current terrace camp
    radarPoints.push({
      nx: tierDef.campPos.x / w,
      ny: tierDef.campPos.y / h,
      kind: 'camp',
    });
    // Current terrace ladders (supports multiple branching ladders!)
    for (const curLad of this.ladders.getLaddersForTier(this.currentTier)) {
      radarPoints.push({
        nx: curLad.x / w,
        ny: curLad.y / h,
        kind: 'ladder',
      });
    }
    // Active Relay & Shrine markers on current tier
    for (const r of this.relays) {
      if (r.tierIndex === this.currentTier && r.state !== 'cleared') {
        radarPoints.push({ nx: r.def.x / w, ny: r.def.y / h, kind: 'relay' });
      }
    }
    for (const s of this.shrines) {
      if (s.tierIndex === this.currentTier && s.state !== 'cleared') {
        radarPoints.push({ nx: s.def.x / w, ny: s.def.y / h, kind: 'shrine' });
      }
    }
    // When Exit Sanctuary is open, show ALL uncollected chests/nodes across EVERY tier so backtracking is effortless!
    const remainingNodes = this.exitSanctuaryOpen
      ? this.gathering.getAllRemainingForRadar()
      : this.gathering.getRemainingForRadar(this.currentTier);
    for (const rn of remainingNodes) {
      radarPoints.push({
        nx: rn.x / w,
        ny: rn.y / h,
        kind: rn.isChest ? 'chest' : 'node',
      });
    }
    if (this.exitSanctuaryOpen && this.expDef.exitSanctuary) {
      radarPoints.push({
        nx: this.expDef.exitSanctuary.portalX / w,
        ny: this.expDef.exitSanctuary.portalY / h,
        kind: 'exit',
      });
    }
    // Current terrace living enemies, Elites & Summit Boss
    for (const e of this.encounters.enemies) {
      if (e.tierIndex !== this.currentTier || e.hp <= 0) continue;
      radarPoints.push({
        nx: e.x / w,
        ny: e.y / h,
        kind: e.isLieutenant ? 'boss' : e.isElite ? 'elite' : 'enemy',
      });
    }

    const snap: ExpeditionHudSnapshot = {
      mapId: this.expDef.mapId,
      chapterNum: this.expDef.chapterNum,
      title: this.expDef.title,
      tierIndex: this.currentTier,
      totalTiers: this.expDef.tiers.length,
      tierName: tierDef.name,
      storyBeat: tierDef.storyBeat,
      hp: Math.round(this.hp),
      maxHp: Math.round(this.maxHp),
      level: this.heroLevel,
      xp: this.heroXp,
      xpToNext: this.xpForNextLevel(this.heroLevel),
      powerScore: this.stats.powerScore,
      timeSec: Math.round(this.timeSec),
      shardsEarned: this.shardsEarned,
      gratitudeEarned: this.gratitudeEarned,
      mobsLeftInTier: this.encounters.countAliveInTier(this.currentTier),
      mobsTotalInTier: this.tierTotalMobs[this.currentTier],
      nodesGathered: this.gathering.counts.gathered,
      nodesTotal: this.gathering.counts.total,
      chestsOpened: this.gathering.chestCounts.opened,
      chestsTotal: this.gathering.chestCounts.total,
      ladderReady: this.ladders.isLadderReady(this.currentTier),
      climbing: this.ladders.climb.active,
      dashCooldownRatio: Math.max(0, Math.min(1, this.dashCdMs / Math.max(1, dashMax))),
      flask: {
        charges: this.flaskCharges,
        maxCharges: this.maxFlaskCharges,
        cooldownRatio: Math.max(0, Math.min(1, this.flaskCdMs / EXP_FLASK_CD_MS)),
        healUseful: this.hp < this.maxHp,
      },
      skills: this.combat.getSkillHud(this.stats.hastePct, this.activeBlessings),
      ultimate: {
        charge: Math.round(this.ultimateCharge),
        ready: this.ultimateCharge >= 100,
        overdriveSecLeft: Math.ceil(this.overdriveMs / 1000),
      },
      exitSanctuaryOpen: this.exitSanctuaryOpen,
      unspentTalentPoints: getUnspentTalentPoints(this.heroLevel, this.allocatedTalents),
      lieutenant:
        lt && lt.lieutenantDef
          ? {
              name: lt.lieutenantDef.name,
              subtitle: lt.lieutenantDef.subtitle,
              hp: Math.round(lt.hp),
              maxHp: Math.round(lt.maxHp),
              phase2: lt.phase2,
            }
          : null,
      bannerText: this.bannerText,
      lootToasts: this.lootToasts.map(({ ms: _ms, ...rest }) => rest),
      community: this.communityState,
      checkpointTier: this.checkpointTier,
      heroic: this.heroic,
      blessingsCount: this.activeBlessings.size,
      windBoostActive: this.hazards.hasWindBoost(),
      radar: {
        playerNx: Math.max(0, Math.min(1, this.px / w)),
        playerNy: Math.max(0, Math.min(1, this.py / h)),
        points: radarPoints,
        tiers: this.expDef.tiers.map((t) => {
          const left = this.encounters.countAliveInTier(t.index);
          return {
            index: t.index,
            name: t.name,
            cleared: left === 0,
            active: t.index === this.currentTier,
            mobsLeft: left,
            mobsTotal: this.tierTotalMobs[t.index],
          };
        }),
      },
    };
    gameBus.emit('exp:hud', snap);
  }

  private onShutdown(): void {
    this.running = false;
    this.assetQueue?.clear();
    this.actionBuffer.clear();
    this.victoryDelayTimer?.remove(false);
    soundEngine.setBossActive(false, true);
    soundEngine.stopMusic();
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    if (this.pointerMoveHandler) {
      this.input.off('pointermove', this.pointerMoveHandler);
      this.pointerMoveHandler = undefined;
    }
    this.hazards?.destroy();
    if (this.resizeHandler) this.scale.off('resize', this.resizeHandler);
    this.inputCtrl?.destroy();
    this.destroyRelaysAndShrines();
    this.terrain?.destroy();
    this.ladders?.destroy();
    this.encounters?.destroy();
    this.gathering?.destroy();
    this.loot?.destroy();
    this.fx?.destroy();
  }
}
