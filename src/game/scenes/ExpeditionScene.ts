import Phaser from 'phaser';
import { getExpedition, type ExpeditionDef } from '../../data/expeditions';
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
import {
  EXPEDITION_BLESSINGS_BY_ID,
  pickRandomBlessings,
  type ExpeditionBlessingId,
} from '../../data/expeditionBlessings';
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
import { computePortraitZoom, safeCameraShake } from '../shared/camera';
import { SharedInputController } from '../shared/joystick';
import { SharedFxPool } from '../shared/fxPool';
import { SerializedAssetQueue, applyHeroCosmeticSheet } from '../shared/mapLoader';
import { EXPEDITION_SHARED_ART, ensureExpeditionFallbackTextures, getExpeditionBiomeArt } from '../expedition/expeditionAssets';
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
  private playerAuraKey = '';
  private playerLabel!: Phaser.GameObjects.Text;
  private px = 480;
  private py = 2240;
  private vx = 0;
  private vy = 0;
  private playerBaseScale = 0.41;
  private stridePhase = 0;
  private footstepDustMs = 0;
  private lastAimX = 0;
  private lastAimY = -1;
  private dashTimerMs = 0;
  private dashCdMs = 0;
  private dashDirX = 0;
  private dashDirY = -1;
  private dashOleAwarded = false;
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
  private tierTotalMobs: Record<ExpeditionTierIndex, number> = { 1: 7, 2: 8, 3: 8, 4: 4 };
  private communityState = { restorationPct: 52, activeBuilders: 18, source: 'offline' as 'live' | 'offline' };
  private victoryDelayTimer: Phaser.Time.TimerEvent | null = null;
  private victoryLootStage: 'none' | 'wait_vacuum' | 'vacuuming' | 'celebrate' = 'none';
  private victoryStageMs = 0;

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

    this.inputCtrl = new SharedInputController(this, () => this.running && !this.paused && !this.completed && !this.defeated);

    // Hero visual rig
    this.playerShadow = this.add.image(480, 2260, TEXTURE_KEYS.shadowOval).setScale(1.15, 0.85).setDepth(9);
    this.playerAura = this.add.graphics().setDepth(9);
    this.player = this.add
      .sprite(480, 2240, TEXTURE_KEYS.player, 0)
      .setScale(0.41)
      .setOrigin(0.5, 0.72)
      .setDepth(20);
    this.playerLabel = this.add
      .text(480, 2185, 'Gabriel • Lv.1', {
        fontFamily: 'Fredoka, system-ui, sans-serif',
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

  private updateZoom(): void {
    if (!this.cameras?.main) return;
    const baseZoom = computePortraitZoom(this.scale.width, this.scale.height, 780, 460);
    // On wide desktop monitors, gently zoom to fill worldWidth (up to 1.45x) and center any ultrawide margin symmetrically
    const fillZoom = Math.min(1.45, this.scale.width / Math.max(1, this.expDef.worldWidth));
    const zoom = Math.max(baseZoom, fillZoom);
    this.cameras.main.setZoom(zoom);

    const visibleW = this.scale.width / zoom;
    const padX = Math.max(0, (visibleW - this.expDef.worldWidth) / 2);
    this.cameras.main.setBounds(
      -padX,
      0,
      this.expDef.worldWidth + padX * 2,
      this.expDef.worldHeight,
    );
  }

  private setupHotkeys(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE).on('down', () => this.tryDash());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT).on('down', () => this.tryDash());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE).on('down', () => this.trySkill('solar_arc', true));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO).on('down', () => this.trySkill('transparency_lance', true));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.THREE).on('down', () => this.trySkill('civic_slam', true));
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR).on('down', () => this.tryHeal());
    kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q).on('down', () => this.tryHeal());
  }

  private bindBus(): void {
    this.unsubs.push(
      gameBus.on('exp:cmd_start', (cfg) => this.startExpedition(cfg)),
      gameBus.on('exp:cmd_pause', (p) => {
        this.paused = p;
        if (p) {
          this.inputCtrl.reset();
          soundEngine.stopMusic();
        } else if (this.running && !this.completed && !this.defeated) {
          soundEngine.startMusic();
        }
      }),
      gameBus.on('exp:cmd_dash', () => this.tryDash()),
      gameBus.on('exp:cmd_heal', () => this.tryHeal()),
      gameBus.on('exp:cmd_skill', (skillId) => this.trySkill(skillId, false)),
      gameBus.on('exp:cmd_retry_checkpoint', () => this.respawnAtCheckpoint()),
      gameBus.on('exp:cmd_abort', () => {
        if (!this.running) return;
        this.finishExpedition(false);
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
    for (const tier of this.expDef.tiers) {
      for (const mob of tier.mobs) {
        addResolved(ENEMIES[mob.kind].textureKey);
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
    this.playerKey = cfg.playerKey;
    this.nicknameSeed = cfg.nicknameSeed;
    this.heroic = Boolean(cfg.heroic);
    this.activeBlessings.clear();
    this.offeredBlessingTiers.clear();
    this.civicShieldReady = false;

    this.recomputeStats();

    // Load ONLY expedition shared UI/props + this chapter's biome floor/cliff + chapter-used scenery/enemies/lieutenant.
    const chapterFiles = [
      ...EXPEDITION_SHARED_ART,
      ...getExpeditionBiomeArt(cfg.mapId),
      ...this.collectChapterMapArt(),
    ];
    this.assetQueue.enqueue(chapterFiles, () => {
      ensureExpeditionFallbackTextures(this, cfg.mapId);
      registerLoadedBaseAnimations(this);
      registerSkinAnimations(this, this.mapDef);
      this.beginChapter();
    });
  }

  private beginChapter(): void {
    soundEngine.unlock();
    soundEngine.stopMusic();
    soundEngine.setMusicStyle(this.mapDef.music);
    soundEngine.startMusic();

    this.cameras.main.setBackgroundColor(this.expDef.palette.bgHex);
    this.updateZoom();

    this.fx.clear();
    this.combat.reset();
    this.terrain.build(this.expDef, this.mapDef);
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
    };

    const startCamp = this.expDef.tiers[0].campPos;
    this.px = startCamp.x;
    this.py = startCamp.y - 44;
    this.vx = 0;
    this.vy = 0;
    this.stridePhase = 0;
    this.footstepDustMs = 0;
    this.currentTier = 1;
    this.checkpointTier = 1;
    this.maxHp = this.stats.maxHp;
    this.hp = this.maxHp;
    this.flaskCharges = EXP_FLASK_MAX_CHARGES;
    this.flaskCdMs = 0;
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
    this.player.setPosition(this.px, this.py).setVisible(true).setAlpha(1).setScale(this.playerBaseScale).setRotation(0);
    this.playerShadow.setPosition(this.px, this.py + 26);
    this.playerAura.setPosition(this.px, this.py);
    this.playerLabel.setText(`Gabriel • Lv.${this.heroLevel}`).setPosition(this.px, this.py - 88);

    this.cameras.main.startFollow(this.player, true, 0.14, 0.14);
    this.cameras.main.centerOn(this.px, this.py);

    this.showBanner(`${this.expDef.title[this.lang]} — ${this.expDef.tiers[0].name[this.lang]}`);
    this.emitHud();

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

  private recomputeStats(): void {
    const base = computeExpeditionStats(this.equippedGear, this.ownedGear, this.heroLevel);
    const hasteBonus = this.activeBlessings.has('ember_haste') ? 22 : 0;
    const speedBonus = this.activeBlessings.has('ember_haste') ? 14 : 0;
    const critBonus = this.activeBlessings.has('prism_crit') ? 18 : 0;
    const hpBonus = this.activeBlessings.has('solar_vanguard') ? 45 : 0;
    const armorBonus = this.activeBlessings.has('solar_vanguard') ? 4 : 0;
    this.stats = {
      ...base,
      maxHp: base.maxHp + hpBonus,
      armor: base.armor + armorBonus,
      critPct: Math.min(80, base.critPct + critBonus),
      hastePct: base.hastePct + hasteBonus,
      speedPct: base.speedPct + speedBonus,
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
      this.flaskCharges = Math.min(EXP_FLASK_MAX_CHARGES, this.flaskCharges + 1);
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
    this.xpEarned += amount;
    this.heroXp += amount;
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
      this.fx.spawnText(this.px, this.py - 68, `LEVEL UP! Lv.${this.heroLevel}`, '#fde047', 24, -42, 1250);
      soundEngine.playLawPassed();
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

  private tryDash(): void {
    if (!this.running || this.paused || this.completed || this.defeated || this.ladders.climb.active) return;
    if (this.dashCdMs > 0 || this.dashTimerMs > 0) return;

    const hasteMult = 1 / (1 + Math.max(0, this.stats.hastePct) / 100);
    this.dashTimerMs = EXP_DASH_DUR_MS;
    this.dashCdMs = Math.round(EXP_DASH_CD_MS * hasteMult);
    this.invulnMs = Math.max(this.invulnMs, EXP_DASH_DUR_MS + 140);
    this.dashDirX = this.lastAimX;
    this.dashDirY = this.lastAimY;
    this.dashOleAwarded = false;

    soundEngine.playDash();
    haptics.trigger('dash');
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
  }

  private triggerOle(): void {
    if (this.dashOleAwarded) return;
    this.dashOleAwarded = true;
    const hasOleMaster = this.activeBlessings.has('ole_master');
    this.slowMoMs = 140;
    this.combat.refundCooldowns(hasOleMaster ? 0.45 : 0.25);
    this.hp = Math.min(this.maxHp, this.hp + Math.round(this.maxHp * (hasOleMaster ? 0.12 : 0.06)));
    this.fx.spawnRing(this.px, this.py, hasOleMaster ? 128 : 72, 0xfde047, 290);
    this.fx.spawnSparks(this.px, this.py, 0xfde047, hasOleMaster ? 16 : 10, 175);
    this.fx.spawnText(
      this.px,
      this.py - 56,
      hasOleMaster ? 'OLÉ! -45% CD' : 'OLÉ! -25% CD',
      '#fde047',
      22,
      -52,
      950,
    );
    if (hasOleMaster) {
      for (const e of [...this.encounters.enemies]) {
        if (e.tierIndex !== this.currentTier || e.hp <= 0) continue;
        if (Math.hypot(e.x - this.px, e.y - this.py) <= 190 + e.radius) {
          const dealt = this.encounters.damageEnemy(
            e,
            Math.round(this.stats.atk * 1.25),
            { knockX: (e.x - this.px) * 1.4, knockY: (e.y - this.py) * 1.4 },
            this.encounterCallbacks,
          );
          if (dealt > 0) this.fx.spawnText(e.x, e.y - 34, `${dealt}!`, '#fde047', 19);
        }
      }
    }
    soundEngine.playRicochet();
    soundEngine.playGratitudeBurst();
    haptics.trigger('crit');
  }

  private tryHeal(): void {
    if (!this.running || this.paused || this.completed || this.defeated || this.ladders.climb.active) return;
    if (this.flaskCharges <= 0 || this.flaskCdMs > 0) return;
    if (this.hp >= this.maxHp) return;

    const healAmt = Math.max(50, Math.round(this.maxHp * 0.4));
    this.hp = Math.min(this.maxHp, this.hp + healAmt);
    this.flaskCharges -= 1;
    this.flaskCdMs = EXP_FLASK_CD_MS;
    soundEngine.playBuyHeal();
    haptics.trigger('gratitude');
    this.fx.spawnRing(this.px, this.py, 82, 0x4ade80, 340);
    this.fx.spawnSparks(this.px, this.py - 8, 0x86efac, 12, 165);
    this.fx.spawnText(this.px, this.py - 56, `+${healAmt} HP`, '#4ade80', 22, -46, 950);
    this.emitHud();
  }

  private getDesktopPointerAim(): { x: number; y: number } | null {
    if (!this.hasRecentMouseMove || this.time.now - this.lastMouseMoveMs > 4500) return null;
    const ptr = this.input.activePointer;
    if (!ptr || !this.cameras?.main) return null;
    const wp = this.cameras.main.getWorldPoint(ptr.x, ptr.y);
    return Number.isFinite(wp.x) && Number.isFinite(wp.y) ? { x: wp.x, y: wp.y } : null;
  }

  private trySkill(skillId: ExpeditionSkillId, usePointerAim = false): void {
    if (!this.running || this.paused || this.completed || this.defeated || this.ladders.climb.active) return;
    const pointerAim = usePointerAim ? this.getDesktopPointerAim() : null;
    const fired = this.combat.triggerSkill(
      skillId,
      this.currentTier,
      this.px,
      this.py,
      this.lastAimX,
      this.lastAimY,
      this.stats,
      this.encounters,
      this.fx,
      this.encounterCallbacks,
      ({ healPct, hitStopMs, shake, flipLeft, grantFlaskCharge }) => {
        this.castPoseMs = 260;
        this.player.setFlipX(flipLeft);
        if (healPct) {
          const healed = Math.max(8, Math.round(this.maxHp * healPct));
          this.hp = Math.min(this.maxHp, this.hp + healed);
          this.fx.spawnText(this.px, this.py - 46, `+${healed} HP`, '#4ade80', 17);
        }
        if (grantFlaskCharge && this.flaskCharges < EXP_FLASK_MAX_CHARGES) {
          this.flaskCharges = Math.min(EXP_FLASK_MAX_CHARGES, this.flaskCharges + 1);
          this.fx.spawnText(
            this.px,
            this.py - 68,
            this.lang === 'pt' ? '+1 FRASCO!' : '+1 FLASK!',
            '#4ade80',
            16,
          );
        }
        if (hitStopMs && !this.reduceShake) this.hitStopMs = Math.max(this.hitStopMs, hitStopMs);
        if (shake) safeCameraShake(this, 130, shake, this.reduceShake);
      },
      this.activeBlessings,
      pointerAim,
    );
    if (fired) this.emitHud();
  }

  private makeEncounterCallbacks(): EncounterCallbacks {
    return {
      onPlayerHit: (rawDmg, _srcPt, _srcEn, dazzleMs) => {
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
          soundEngine.playRicochet();
          haptics.trigger('dash');
          return;
        }
        const dmg = Math.max(1, rawDmg - this.stats.armor);
        this.hp = Math.max(0, this.hp - dmg);
        this.invulnMs = 620;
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

        if (this.hp <= 0) {
          this.defeated = true;
          this.inputCtrl.reset();
          soundEngine.stopMusic();
          this.emitHud();
          gameBus.emit('exp:defeat', this.buildSummary(false));
        }
      },
      onPlayerOle: () => this.triggerOle(),
      onTelegraphBurst: (x, y, radius, color) => {
        this.fx.spawnRing(x, y, radius, color, 260);
      },
      onBossPhase2: (enemy) => {
        safeCameraShake(this, 240, 0.012, this.reduceShake);
        soundEngine.playLawPassed();
        this.showBanner(
          this.lang === 'pt'
            ? `${enemy.namePt} entrou em FASE 2! Cuidado com a rajada!`
            : `${enemy.nameEn} entered PHASE 2! Watch the barrage!`,
        );
        this.emitHud();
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

        this.awardXp(enemy.isLieutenant ? 180 : enemy.isElite ? 68 : 26);

        // Mutirão Impact blessing: felling Elites emits a radial shockwave + heals +15% HP
        if (enemy.isElite && this.activeBlessings.has('civic_flask')) {
          const eliteHeal = Math.round(this.maxHp * 0.15);
          this.hp = Math.min(this.maxHp, this.hp + eliteHeal);
          this.fx.spawnRing(enemy.x, enemy.y, 175, 0x4ade80, 340);
          this.fx.spawnText(this.px, this.py - 52, `+${eliteHeal} HP`, '#4ade80', 17);
          for (const other of [...this.encounters.enemies]) {
            if (other === enemy || other.tierIndex !== enemy.tierIndex || other.hp <= 0) continue;
            if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 185 + other.radius) {
              this.encounters.damageEnemy(other, Math.round(this.stats.atk * 1.4), { stunMs: 700 }, this.encounterCallbacks);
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
          const unowned = pool.filter((g) => !this.ownedGear.some((o) => o.id === g.id) && !this.lootedGearIds.includes(g.id));
          const dropChance = enemy.isElite ? (this.heroic ? 0.85 : 0.65) : (this.heroic ? 0.34 : 0.22);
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
        const left = this.encounters.countAliveInTier(enemy.tierIndex);
        if (left === 0) {
          if (enemy.tierIndex < 4) {
            const unlocked = this.ladders.unlockLadderFrom(enemy.tierIndex, this.lang);
            if (unlocked) {
              this.showBanner(
                this.lang === 'pt'
                  ? `Terraço ${enemy.tierIndex} limpo! Suba a escada dourada!`
                  : `Terrace ${enemy.tierIndex} cleared! Climb the golden ladder!`,
              );
              soundEngine.playLawPassed();
            }
          } else {
            // Tier 4 Summit & Lieutenant cleared -> Dramatic Boss Loot Vacuum before Victory modal!
            this.completed = true;
            this.slowMoMs = 260;
            this.victoryLootStage = 'wait_vacuum';
            this.victoryStageMs = 450;
            this.showBanner(
              this.lang === 'pt'
                ? 'EXPEDIÇÃO CONCLUÍDA! Recolhendo espólios...'
                : 'EXPEDITION COMPLETE! Collecting spoils...',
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
    this.hp = this.maxHp;
    this.flaskCharges = EXP_FLASK_MAX_CHARGES;
    this.flaskCdMs = 0;
    this.dazzleMs = 0;
    this.invulnMs = 1500;
    this.civicShieldReady = this.activeBlessings.has('solar_vanguard');
    this.player.setPosition(this.px, this.py);
    this.fx.spawnRing(this.px, this.py, 110, 0x34d399, 450);
    this.fx.spawnText(
      this.px,
      this.py - 52,
      this.lang === 'pt' ? 'DE VOLTA AO ACAMPAMENTO!' : 'BACK AT CAMP!',
      '#4ade80',
      18,
    );
    soundEngine.startMusic();
    this.emitHud();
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
        tier: 4,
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
    const shardGain = ev.node.shards * (this.heroic ? 2 : 1);
    this.shardsEarned += shardGain;
    this.gratitudeEarned += ev.node.gratitude;
    this.awardXp(ev.node.xp);
    const isChest = Boolean(ev.node.isChest);
    this.fx.spawnRing(ev.x, ev.y, isChest ? 96 : 74, isChest ? 0xfacc15 : 0x4ade80, 360);
    this.fx.spawnSparks(ev.x, ev.y, 0xfde047, isChest ? 18 : 12, isChest ? 210 : 175);
    this.fx.spawnText(ev.x, ev.y - 46, `+${shardGain}  +${ev.node.gratitude}`, isChest ? '#fde047' : '#4ade80', 17);
    soundEngine.playGratitudeBurst();
    haptics.trigger(isChest ? 'law' : 'gratitude');

    // Hidden Solar Chests guarantee a bonus Gear pillar!
    if (isChest) {
      const pool = getLootPoolForMap(this.expDef.mapId);
      const unowned = pool.filter((g) => !this.ownedGear.some((o) => o.id === g.id) && !this.lootedGearIds.includes(g.id));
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
            this.lang === 'pt'
              ? `DUPLICADO → +${dismantleShards} Frag.!`
              : `DUPLICATE → +${dismantleShards} Shards!`,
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

  update(_time: number, delta: number): void {
    if (!this.running || this.paused || this.defeated) return;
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
    if (!this.completed) this.timeSec += dtSec;

    if (this.invulnMs > 0) this.invulnMs = Math.max(0, this.invulnMs - dtMs);
    if (this.dazzleMs > 0) this.dazzleMs = Math.max(0, this.dazzleMs - dtMs);
    if (this.dashCdMs > 0) this.dashCdMs = Math.max(0, this.dashCdMs - dtMs);
    if (this.flaskCdMs > 0) this.flaskCdMs = Math.max(0, this.flaskCdMs - dtMs);
    if (this.castPoseMs > 0) this.castPoseMs = Math.max(0, this.castPoseMs - dtMs);
    if (this.bannerMs > 0) {
      this.bannerMs = Math.max(0, this.bannerMs - rawDtMs);
      if (this.bannerMs <= 0) this.bannerText = null;
    }
    for (let i = this.lootToasts.length - 1; i >= 0; i--) {
      this.lootToasts[i].ms -= rawDtMs;
      if (this.lootToasts[i].ms <= 0) this.lootToasts.splice(i, 1);
    }

    // 1. Movement or Ladder Climbing
    const move = this.inputCtrl.getVector();
    const moveMag = Math.hypot(move.x, move.y);
    if (moveMag > 0.08) {
      this.lastAimX = move.x / moveMag;
      this.lastAimY = move.y / moveMag;
    }

    const use4FrameWalk =
      this.playerTexture === TEXTURE_KEYS.player && this.anims.exists('gabriel_walk_side');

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
            this.flaskCharges = EXP_FLASK_MAX_CHARGES;
            this.flaskCdMs = 0;
            this.fx.spawnRing(this.px, this.py, 96, 0x34d399, 380);
            this.fx.spawnText(
              this.px,
              this.py - 84,
              this.lang === 'pt' ? `ACAMPAMENTO • FRASCO 3/3` : `CAMP • FLASK 3/3`,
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
            if ((this.currentTier === 2 || this.currentTier === 3) && !this.offeredBlessingTiers.has(this.currentTier)) {
              this.offeredBlessingTiers.add(this.currentTier);
              const options = pickRandomBlessings(this.activeBlessings, 3);
              if (options.length > 0) {
                this.paused = true;
                this.inputCtrl.reset();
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
        soundEngine.playDash();
      } else {
        const dazzleMult = this.dazzleMs > 0 ? 0.7 : 1;
        const hazardSpeedMult = this.hazards.getSpeedMult(this.px, this.py, this.currentTier, true);
        const baseSpeed = 230 * (1 + this.stats.speedPct / 100) * dazzleMult * hazardSpeedMult;
        if (this.dashTimerMs > 0) {
          this.dashTimerMs = Math.max(0, this.dashTimerMs - dtMs);
          this.vx = this.dashDirX * 560;
          this.vy = this.dashDirY * 560;
          this.px += this.vx * dtSec;
          this.py += this.vy * dtSec;
          this.playHeroAnim(this.playerAnim('gabriel_dash'));
          if (Math.abs(this.dashDirX) > 0.15) this.player.setFlipX(this.dashDirX < 0);
        } else {
          // Smooth acceleration/deceleration so movement has weight instead of stiff sliding
          const targetVx = move.x * baseSpeed;
          const targetVy = move.y * baseSpeed;
          const blend = 1 - Math.exp(-(moveMag > 0.05 ? 16 : 13) * dtSec);
          this.vx = Phaser.Math.Linear(this.vx, targetVx, blend);
          this.vy = Phaser.Math.Linear(this.vy, targetVy, blend);
          this.px += this.vx * dtSec;
          this.py += this.vy * dtSec;
          speedMag = Math.hypot(this.vx, this.vy);

          const runningNorth = speedMag > 26 && this.vy < -32 && Math.abs(this.vy) > Math.abs(this.vx) * 0.72;
          const runningSouth = speedMag > 26 && this.vy > 32 && Math.abs(this.vy) > Math.abs(this.vx) * 0.72;

          if (this.castPoseMs > 0 && speedMag < 75) {
            this.playHeroAnim(this.playerAnim('gabriel_cast'));
          } else if (speedMag > 24) {
            if (use4FrameWalk) {
              const walkAnim = runningNorth ? 'gabriel_walk_up' : runningSouth ? 'gabriel_walk_down' : 'gabriel_walk_side';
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

        // Physical circle collision pushout against props, camp pedestals, crystal nodes & enemies!
        const playerRadius = 20;
        for (const col of this.terrain.colliders) {
          const dx = this.px - col.x;
          const dy = this.py - col.y;
          const d = Math.hypot(dx, dy);
          const minD = playerRadius + col.r;
          if (d > 0.01 && d < minD) {
            this.px += (dx / d) * (minD - d);
            this.py += (dy / d) * (minD - d);
          }
        }
        for (const col of this.gathering.colliders) {
          const dx = this.px - col.x;
          const dy = this.py - col.y;
          const d = Math.hypot(dx, dy);
          const minD = playerRadius + col.r;
          if (d > 0.01 && d < minD) {
            this.px += (dx / d) * (minD - d);
            this.py += (dy / d) * (minD - d);
          }
        }
        if (this.dashTimerMs <= 0) {
          for (const e of this.encounters.enemies) {
            if (e.tierIndex !== this.currentTier || e.hp <= 0) continue;
            const dx = this.px - e.x;
            const dy = this.py - e.y;
            const d = Math.hypot(dx, dy);
            const minD = playerRadius + e.radius * 0.82;
            if (d > 0.01 && d < minD) {
              const push = (minD - d) * 0.72;
              this.px += (dx / d) * push;
              this.py += (dy / d) * push;
            }
          }
        }

        const clamped = this.terrain.clampToTier(this.px, this.py, this.currentTier, this.expDef);
        this.px = clamped.x;
        this.py = clamped.y;
      }
    }

    // Stride squash/stretch, subtle tilt & footstep dust (eliminates sliding!)
    if (speedMag > 24 && this.dashTimerMs <= 0) {
      this.stridePhase += dtSec * 15;
      this.footstepDustMs -= dtMs;
      if (this.footstepDustMs <= 0 && !this.ladders.climb.active) {
        this.footstepDustMs = 155;
        this.fx.spawnSparks(this.px + randFloat(-5, 5), this.py + 22, 0xd1fae5, 2, 42);
      }
    }
    const strideBob = speedMag > 24 ? Math.sin(this.stridePhase) * 0.036 : Math.sin(this.timeSec * 3.4) * 0.014;
    this.player.scaleX = Phaser.Math.Linear(this.player.scaleX, this.playerBaseScale * (1 - strideBob), 0.24);
    this.player.scaleY = Phaser.Math.Linear(this.player.scaleY, this.playerBaseScale * (1 + strideBob), 0.24);
    this.player.setRotation(speedMag > 24 && this.dashTimerMs <= 0 ? Math.sin(this.stridePhase) * 0.035 : 0);

    // Sync hero rig, boots shadow & overhead nameplate cleanly ABOVE Gabriel's hair!
    this.player.setPosition(this.px, this.py).setDepth(10 + this.py / 400);
    this.player.setAlpha(this.invulnMs > 0 && Math.floor(this.invulnMs / 65) % 2 === 0 ? 0.55 : 1);
    this.playerShadow.setPosition(this.px, this.py + 26);
    this.playerLabel.setPosition(this.px, this.py - 88);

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
      if (this.flaskCharges < EXP_FLASK_MAX_CHARGES) {
        this.flaskCharges = EXP_FLASK_MAX_CHARGES;
        this.fx.spawnRing(this.px, this.py, 72, 0x4ade80, 320);
        this.fx.spawnText(
          this.px,
          this.py - 68,
          this.lang === 'pt' ? 'FRASCO 3/3!' : 'FLASK 3/3!',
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
    }

    // 2. Update Expedition Systems
    this.terrain.update(dtSec);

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
      );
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
      this.encounters.update(
        dtSec,
        dtMs,
        this.currentTier,
        this.expDef,
        this.px,
        this.py,
        this.dashTimerMs > 0,
        callbacks,
        this.terrain.colliders,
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
      } else if (
        this.victoryLootStage === 'vacuuming' &&
        (this.loot.pendingCount === 0 || this.victoryStageMs <= 0)
      ) {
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
    // Current terrace ladder
    const curLad = this.ladders.getLadderForTier(this.currentTier);
    if (curLad) {
      radarPoints.push({
        nx: curLad.x / w,
        ny: curLad.y / h,
        kind: 'ladder',
      });
    }
    // Current terrace remaining nodes & Solar Chests
    for (const rn of this.gathering.getRemainingForRadar(this.currentTier)) {
      radarPoints.push({
        nx: rn.x / w,
        ny: rn.y / h,
        kind: rn.isChest ? 'chest' : 'node',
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
        maxCharges: EXP_FLASK_MAX_CHARGES,
        cooldownRatio: Math.max(0, Math.min(1, this.flaskCdMs / EXP_FLASK_CD_MS)),
        healUseful: this.hp < this.maxHp,
      },
      skills: this.combat.getSkillHud(this.stats.hastePct, this.activeBlessings),
      lieutenant: lt && lt.lieutenantDef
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
    this.victoryDelayTimer?.remove(false);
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
    this.terrain?.destroy();
    this.ladders?.destroy();
    this.encounters?.destroy();
    this.gathering?.destroy();
    this.loot?.destroy();
    this.fx?.destroy();
  }
}
