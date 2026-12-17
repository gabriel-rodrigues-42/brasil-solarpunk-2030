import Phaser from 'phaser';
import { TEXTURE_KEYS } from '../../assetManifest';
import { gameBus } from '../../eventBus';
import type { ActiveEventHudState, PopUpEventKind, RelicChoiceOption } from '../../types';
import { RELICS, RELICS_BY_ID, getRelicCost, type RelicId } from '../../../data/relics';
import type { EnemyKind } from '../../../data/enemies';
import { rand, randFloat, randInt } from '../../../services/seed';
import { soundEngine } from '../../../services/audio';
import { haptics } from '../../../services/haptics';
import { track } from '../../../services/analytics';
import { WORLD_SIZE, HALF_WORLD, BLOCK_SIZE } from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

const MAX_EVENTS_PER_RUN = 2;
const FIRST_EVENT_MIN_SEC = 100;
const FIRST_EVENT_MAX_SEC = 128;
const NEXT_EVENT_MIN_GAP_SEC = 110;
const NEXT_EVENT_MAX_GAP_SEC = 135;
const BOSS_BREATHER_SEC = 6;

const FEIRA_DURATION_SEC = 30;
const FEIRA_TRIGGER_R = 68;

const ESCOLTA_DURATION_SEC = 60;
const ESCOLTA_RADIUS = 160;
const ESCOLTA_SPEED = 84;
const ESCOLTA_ARRIVE_R = 92;
const ESCOLTA_CART_R = 30;
const ESCOLTA_HIT_CD_MS = 900;

const FAKE_NEWS_DURATION_SEC = 20;
const FAKE_NEWS_WAVE_MS = 2400;
const FAKE_NEWS_MULT = 1.5;

const ROAD_COORDS = Array.from(
  { length: Math.max(2, Math.floor(WORLD_SIZE / BLOCK_SIZE) - 1) },
  (_, i) => (i + 1) * BLOCK_SIZE,
);
const SPAWN_ROAD_COORDS = ROAD_COORDS.slice(1, -1);
const ALL_EVENT_KINDS: PopUpEventKind[] = ['feira', 'escolta', 'fake_news'];

interface FeiraState {
  kind: 'feira';
  x: number;
  y: number;
  secLeft: number;
  lastShownSec: number;
  reopenCdMs: number;
  pulsePhase: number;
  offers: RelicChoiceOption[];
  sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;
  shadow: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

interface EscoltaState {
  kind: 'escolta';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  secLeft: number;
  lastShownSec: number;
  waypoints: { x: number; y: number }[];
  wpIdx: number;
  totalDist: number;
  traveledDist: number;
  escorting: boolean;
  flashMs: number;
  bobPhase: number;
  hitCooldowns: Map<number, number>;
  sprite: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle;
  shadow: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  hpGfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

interface FakeNewsState {
  kind: 'fake_news';
  secLeft: number;
  spawnTimerMs: number;
}

type ActiveEvent = FeiraState | EscoltaState | FakeNewsState;

/**
 * Mid-run pop-up events (v6.5 Item 5):
 * 1–2 optional events per run between boss fights (~2 min cadence, seeded via seed.ts):
 * - Feira Livre: 30 s travelling vendor stall with a 3-relic picker (costs ✦, run-long perks).
 * - Escolta do Baú: slow supply cart escorted to the central plaza for a bonus Mandate Chest.
 * - Onda de Fake News: 20 s surge of fast weak enemies with +50% XP & ✦ while active.
 */
export class EventSystem {
  private active: ActiveEvent | null = null;
  private eventsTriggered = 0;
  private usedKinds = new Set<PopUpEventKind>();
  private nextEventAtSec = FIRST_EVENT_MIN_SEC;
  private bossClearDeferUntil = 0;
  relicModalOpen = false;

  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  reset() {
    this.clearActive();
    this.eventsTriggered = 0;
    this.usedKinds.clear();
    const doubleEvents = this.s.hasDailyTwist('double_events');
    this.nextEventAtSec = doubleEvents ? randFloat(45, 60) : randFloat(FIRST_EVENT_MIN_SEC, FIRST_EVENT_MAX_SEC);
    this.bossClearDeferUntil = 0;
    this.relicModalOpen = false;
  }

  clearActive() {
    const ev = this.active;
    if (!ev) return;
    if (ev.kind === 'feira') {
      ev.sprite.destroy();
      ev.shadow.destroy();
      ev.ring.destroy();
      ev.label.destroy();
    } else if (ev.kind === 'escolta') {
      ev.sprite.destroy();
      ev.shadow.destroy();
      ev.ring.destroy();
      ev.hpGfx.destroy();
      ev.label.destroy();
    }
    if (this.relicModalOpen) {
      this.relicModalOpen = false;
      gameBus.emit('modal:relic', null);
    }
    this.active = null;
  }

  /** XP multiplier while Onda de Fake News is live (1.5×, else 1×). */
  get xpMult(): number {
    return this.active?.kind === 'fake_news' ? FAKE_NEWS_MULT : 1;
  }

  /** Gratitude multiplier while Onda de Fake News is live (1.5×, else 1×). */
  get gratitudeMult(): number {
    return this.active?.kind === 'fake_news' ? FAKE_NEWS_MULT : 1;
  }

  /** Active world target for the gold edge arrow & minimap radar dot. */
  getWorldTarget(): { x: number; y: number; kind: 'feira' | 'escolta' } | null {
    if (!this.active) return null;
    if (this.active.kind === 'feira') return { x: this.active.x, y: this.active.y, kind: 'feira' };
    if (this.active.kind === 'escolta') return { x: this.active.x, y: this.active.y, kind: 'escolta' };
    return null;
  }

  /** Active supply cart hitbox for enemy targeting (null when escort is inactive). */
  getEscortTarget(): { x: number; y: number; radius: number } | null {
    if (this.active?.kind !== 'escolta') return null;
    return { x: this.active.x, y: this.active.y, radius: ESCOLTA_CART_R };
  }

  /** HUD snapshot state for active mid-run event chip/bar. */
  getHudState(): ActiveEventHudState | null {
    const ev = this.active;
    if (!ev) return null;
    if (ev.kind === 'fake_news') {
      return { kind: 'fake_news', secLeft: Math.max(0, Math.ceil(ev.secLeft)) };
    }
    if (ev.kind === 'feira') {
      return { kind: 'feira', secLeft: Math.max(0, Math.ceil(ev.secLeft)) };
    }
    return {
      kind: 'escolta',
      secLeft: Math.max(0, Math.ceil(ev.secLeft)),
      hp: Math.ceil(ev.hp),
      maxHp: ev.maxHp,
      progress: Math.min(1, ev.traveledDist / Math.max(1, ev.totalDist)),
      escorting: ev.escorting,
    };
  }

  /** Called by EnemySystem when a nearby enemy bumps the supply cart. */
  damageCart(amount: number, enemyId: number) {
    if (this.active?.kind !== 'escolta') return;
    const ev = this.active;
    if ((ev.hitCooldowns.get(enemyId) ?? 0) > 0) return;
    ev.hitCooldowns.set(enemyId, ESCOLTA_HIT_CD_MS);
    const dmg = Math.max(2, Math.round(amount * 0.85));
    ev.hp = Math.max(0, ev.hp - dmg);
    ev.flashMs = 110;
    if ('setTintFill' in ev.sprite) ev.sprite.setTintFill(0xffffff);
    soundEngine.playHit();
    this.s.fx.spawnFloatingText(ev.x, ev.y - 36, `-${dmg}`, '#f87171', 14);
    if (ev.hp <= 0) {
      this.failEscoltaQuietly();
    }
  }

  /** Force-start a specific event (used for dev testing & verification). */
  forceStartEvent(kind: PopUpEventKind) {
    if (!this.s.running) return;
    this.clearActive();
    this.startEvent(kind, true);
  }

  update(dtMs: number, dtSec: number, bossActive = false) {
    const bossBusy = bossActive || Boolean(this.s.pendingBoss) || Boolean(this.s.bossArenaLock);
    if (bossBusy) {
      this.bossClearDeferUntil = Math.max(this.bossClearDeferUntil, this.s.timeSurvivedSec + BOSS_BREATHER_SEC);
    }

    if (!this.active) {
      const doubleEvents = this.s.hasDailyTwist('double_events');
      const maxEvents = doubleEvents ? MAX_EVENTS_PER_RUN * 2 : MAX_EVENTS_PER_RUN;
      if (
        this.eventsTriggered < maxEvents &&
        !bossBusy &&
        !this.s.reachedSolarpunk100 &&
        !this.s.activeChoiceKind &&
        this.s.timeSurvivedSec >= this.nextEventAtSec &&
        this.s.timeSurvivedSec >= this.bossClearDeferUntil
      ) {
        let pool = ALL_EVENT_KINDS.filter((k) => !this.usedKinds.has(k));
        if (pool.length === 0) {
          this.usedKinds.clear();
          pool = [...ALL_EVENT_KINDS];
        }
        const pick = pool[Math.floor(rand() * pool.length)] ?? 'feira';
        this.startEvent(pick, false);
      }
      return;
    }

    if (this.active.kind === 'feira') {
      this.updateFeira(this.active, dtMs, dtSec);
    } else if (this.active.kind === 'escolta') {
      this.updateEscolta(this.active, dtMs, dtSec);
    } else {
      this.updateFakeNews(this.active, dtMs, dtSec);
    }
  }

  private scheduleNextEvent() {
    const doubleEvents = this.s.hasDailyTwist('double_events');
    this.nextEventAtSec =
      this.s.timeSurvivedSec +
      (doubleEvents ? randFloat(50, 65) : randFloat(NEXT_EVENT_MIN_GAP_SEC, NEXT_EVENT_MAX_GAP_SEC));
  }

  private startEvent(kind: PopUpEventKind, forced: boolean) {
    if (!forced) {
      this.eventsTriggered++;
      this.usedKinds.add(kind);
    }
    track('event_started', {
      type: kind,
      map: this.s.mapDef.order,
      t: Math.round(this.s.timeSurvivedSec),
    });

    if (kind === 'feira') {
      this.startFeira();
    } else if (kind === 'escolta') {
      this.startEscolta();
    } else {
      this.startFakeNews();
    }
    this.s.hud.emitHud();
  }

  // ---- 1. Feira Livre ------------------------------------------------------------------------

  private startFeira() {
    // Pick a spot near the player, clear of buildings and the central plaza.
    let sx = Phaser.Math.Clamp(this.s.player.x + 240, 180, WORLD_SIZE - 180);
    let sy = Phaser.Math.Clamp(this.s.player.y, 180, WORLD_SIZE - 180);
    for (let attempt = 0; attempt < 36; attempt++) {
      const ang = randFloat(0, Math.PI * 2);
      const dist = randFloat(220, 310);
      const cx = Phaser.Math.Clamp(this.s.player.x + Math.cos(ang) * dist, 180, WORLD_SIZE - 180);
      const cy = Phaser.Math.Clamp(this.s.player.y + Math.sin(ang) * dist, 180, WORLD_SIZE - 180);
      const clearBld = !this.s.buildings.some((b) => Math.hypot(b.x - cx, b.y - cy) < 120);
      const clearPlaza = Math.hypot(cx - HALF_WORLD, cy - HALF_WORLD) > 165;
      const clearHs = !this.s.hotspots.some((h) => Math.hypot(h.x - cx, h.y - cy) < 130);
      if (clearBld && clearPlaza && clearHs) {
        sx = cx;
        sy = cy;
        break;
      }
    }

    const available = RELICS.filter((r) => !this.s.ownedRelics.includes(r.id));
    const shuffled = [...available];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const offers: RelicChoiceOption[] = shuffled.slice(0, 3).map((r) => ({
      relicId: r.id,
      cost: getRelicCost(r, this.s.timeSurvivedSec),
    }));

    const shadow = this.s.add
      .image(sx, sy + 24, TEXTURE_KEYS.shadowOval)
      .setScale(1.85, 1.3)
      .setDepth(4.5);
    const hasArt = this.s.textures.exists('event_vendor_stall');
    const sprite = hasArt
      ? this.s.add
          .image(sx, sy, 'event_vendor_stall')
          .setScale(0.62)
          .setOrigin(0.5, 0.72)
          .setDepth(10 + sy / 400)
      : this.s.add
          .rectangle(sx, sy, 86, 72, 0xfacc15)
          .setStrokeStyle(4, 0x0d261e)
          .setDepth(10 + sy / 400);
    const ring = this.s.add.graphics().setDepth(6.5);
    const label = this.s.add
      .text(sx, sy - 76, this.feiraLabelText(FEIRA_DURATION_SEC), {
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#0d261e',
        backgroundColor: '#fef08a',
        padding: { x: 8, y: 4 },
      })
      .setResolution(2)
      .setOrigin(0.5)
      .setDepth(66);

    this.active = {
      kind: 'feira',
      x: sx,
      y: sy,
      secLeft: FEIRA_DURATION_SEC,
      lastShownSec: FEIRA_DURATION_SEC,
      reopenCdMs: 0,
      pulsePhase: 0,
      offers,
      sprite,
      shadow,
      ring,
      label,
    };

    this.s.fx.spawnRing(sx, sy, 140, 0xfacc15, 500);
    this.s.fx.spawnDebrisBurst(sx, sy, 0xfde047, 10, 170);
    soundEngine.playGratitudeBurst();
    this.s.fx.showBanner(
      this.s.lang === 'pt'
        ? 'FEIRA LIVRE! Visite a barraca para comprar uma relíquia (30 s)!'
        : 'STREET FAIR! Walk to the stall to pick a relic (30 s)!',
      '🎪',
    );
  }

  private feiraLabelText(sec: number): string {
    return this.s.lang === 'pt' ? `🎪 FEIRA LIVRE • ${sec}s` : `🎪 STREET FAIR • ${sec}s`;
  }

  private updateFeira(ev: FeiraState, dtMs: number, dtSec: number) {
    ev.secLeft -= dtSec;
    ev.pulsePhase += dtSec * 4;
    if (ev.reopenCdMs > 0) ev.reopenCdMs = Math.max(0, ev.reopenCdMs - dtMs);

    const shown = Math.max(0, Math.ceil(ev.secLeft));
    if (shown !== ev.lastShownSec) {
      ev.lastShownSec = shown;
      ev.label.setText(this.feiraLabelText(shown));
    }

    const pulse = Math.sin(ev.pulsePhase) * 4;
    ev.ring.clear();
    ev.ring.fillStyle(0xfacc15, 0.16);
    ev.ring.fillCircle(ev.x, ev.y + 4, FEIRA_TRIGGER_R + pulse);
    ev.ring.lineStyle(3.5, 0xfacc15, 0.92);
    ev.ring.strokeCircle(ev.x, ev.y + 4, FEIRA_TRIGGER_R + pulse);

    if (ev.secLeft <= 0) {
      this.s.fx.spawnFloatingText(
        ev.x,
        ev.y - 40,
        this.s.lang === 'pt' ? 'Feira encerrada' : 'Fair packed up',
        '#fef08a',
        14,
      );
      this.clearActive();
      this.scheduleNextEvent();
      this.s.hud.emitHud();
      return;
    }

    if (
      ev.reopenCdMs <= 0 &&
      !this.relicModalOpen &&
      !this.s.activeChoiceKind &&
      !this.s.victoryPending &&
      !this.s.victoryHold &&
      ev.offers.length > 0
    ) {
      const dist = Math.hypot(this.s.player.x - ev.x, this.s.player.y - ev.y);
      if (dist <= FEIRA_TRIGGER_R) {
        this.relicModalOpen = true;
        this.s.paused = true;
        haptics.trigger('tap');
        soundEngine.playUiClick();
        gameBus.emit('modal:relic', { options: ev.offers, gratitude: this.s.gratitude });
      }
    }
  }

  buyRelic(relicId: RelicId) {
    if (this.active?.kind !== 'feira') {
      this.closeRelicModal();
      return;
    }
    const offer = this.active.offers.find((o) => o.relicId === relicId);
    if (!offer || this.s.ownedRelics.includes(relicId) || this.s.gratitude < offer.cost) {
      return;
    }
    this.s.gratitude -= offer.cost;
    this.s.ownedRelics.push(relicId);

    const def = RELICS_BY_ID[relicId];
    const eff = def.effects;
    if (eff.magnetBonus) this.s.magnetMult += eff.magnetBonus;
    if (eff.armorBonus) this.s.armor += eff.armorBonus;
    if (eff.maxHpBonus) {
      this.s.maxHp += eff.maxHpBonus;
      this.s.hp = Math.min(this.s.maxHp, this.s.hp + eff.maxHpBonus);
    }
    if (eff.fireRateMult) this.s.fireRateMult *= eff.fireRateMult;
    if (eff.fixGratitudeMult) this.s.fixGratitudeMult *= eff.fixGratitudeMult;
    if (eff.enemyGratDropChance) this.s.enemyGratDropChance += eff.enemyGratDropChance;
    if (eff.moveSpeedMult) this.s.moveSpeedMult *= eff.moveSpeedMult;
    if (eff.dashCooldownMult) {
      this.s.dashCooldownMaxMs = Math.max(800, Math.round(this.s.dashCooldownMaxMs * eff.dashCooldownMult));
    }
    if (eff.fixSpeedMult) this.s.fixSpeedMult *= eff.fixSpeedMult;
    if (eff.xpMult) this.s.xpMult *= eff.xpMult;
    if (eff.damageMult) this.s.damageMult *= eff.damageMult;
    if (eff.areaBonus) this.s.areaMult += eff.areaBonus;
    if (eff.hpRegenPerSec) this.s.hpRegenPerSec += eff.hpRegenPerSec;
    if (eff.allyDamageMult) this.s.allyDamageMult *= eff.allyDamageMult;
    if (this.s.ownedRelics.length >= 3) this.s.checkMedal('relics_3');

    const sx = this.active.x;
    const sy = this.active.y;
    this.relicModalOpen = false;
    gameBus.emit('modal:relic', null);
    this.clearActive();
    this.scheduleNextEvent();

    soundEngine.playLawPassed();
    haptics.trigger('law');
    this.s.fx.spawnRing(sx, sy, 160, 0xfacc15, 450);
    this.s.fx.spawnDebrisBurst(sx, sy, 0xfde047, 12, 200);
    this.s.fx.spawnFloatingText(
      this.s.player.x,
      this.s.player.y - 44,
      `${def.icon} ${def.name[this.s.lang]}!`,
      '#fde047',
      17,
    );
    this.s.fx.showBanner(this.s.lang === 'pt' ? `RELÍQUIA: ${def.name.pt}!` : `RELIC: ${def.name.en}!`, def.icon);
    track('event_completed', { type: 'feira', map: this.s.mapDef.order, relic: relicId });
    this.s.resumeUnlessHeld();
    this.s.hud.emitHud();
  }

  closeRelicModal() {
    this.relicModalOpen = false;
    gameBus.emit('modal:relic', null);
    if (this.active?.kind === 'feira') {
      this.active.reopenCdMs = 3500;
    }
    this.s.resumeUnlessHeld();
    this.s.hud.emitHud();
  }

  // ---- 2. Escolta do Baú ---------------------------------------------------------------------

  private buildEscortRoute(): { x: number; y: number }[] {
    // Choose a road intersection (multiples of BLOCK_SIZE = 360) reasonably near the player & 450..850 px from plaza.
    const candidates: { x: number; y: number; score: number }[] = [];
    for (const rx of SPAWN_ROAD_COORDS) {
      for (const ry of SPAWN_ROAD_COORDS) {
        const dPlaza = Math.hypot(rx - HALF_WORLD, ry - HALF_WORLD);
        if (dPlaza < 420 || dPlaza > 920) continue;
        const dPlayer = Math.hypot(rx - this.s.player.x, ry - this.s.player.y);
        // Prefer ~320 px from player so the player can reach it quickly without it spawning on top of them.
        const score = Math.abs(dPlayer - 320);
        candidates.push({ x: rx, y: ry, score });
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    const start = candidates[0] ?? { x: HALF_WORLD - BLOCK_SIZE * 2, y: HALF_WORLD - BLOCK_SIZE };
    const cornerX = start.x < HALF_WORLD ? HALF_WORLD - BLOCK_SIZE : HALF_WORLD + BLOCK_SIZE;
    const cornerY = start.y < HALF_WORLD ? HALF_WORLD - BLOCK_SIZE : HALF_WORLD + BLOCK_SIZE;

    const wps: { x: number; y: number }[] = [{ x: start.x, y: start.y }];
    // Follow orthogonal roads (multiples of BLOCK_SIZE) cleanly around building blocks to the plaza corner.
    if (start.x !== cornerX) wps.push({ x: cornerX, y: start.y });
    if (start.y !== cornerY) wps.push({ x: cornerX, y: cornerY });
    wps.push({ x: HALF_WORLD, y: HALF_WORLD });
    return wps;
  }

  private startEscolta() {
    const waypoints = this.buildEscortRoute();
    const start = waypoints[0];
    let totalDist = 0;
    for (let i = 1; i < waypoints.length; i++) {
      totalDist += Math.hypot(waypoints[i].x - waypoints[i - 1].x, waypoints[i].y - waypoints[i - 1].y);
    }

    const maxHp = 220 + Math.round(this.s.threatSec * 1.2);
    const shadow = this.s.add
      .image(start.x, start.y + 22, TEXTURE_KEYS.shadowOval)
      .setScale(1.75, 1.15)
      .setDepth(4.5);
    const hasArt = this.s.textures.exists('event_supply_cart');
    const sprite = hasArt
      ? this.s.add
          .image(start.x, start.y, 'event_supply_cart')
          .setScale(0.56)
          .setOrigin(0.5, 0.72)
          .setDepth(10 + start.y / 400)
      : this.s.add
          .rectangle(start.x, start.y, 76, 48, 0xf59e0b)
          .setStrokeStyle(4, 0x0d261e)
          .setDepth(10 + start.y / 400);
    const ring = this.s.add.graphics().setDepth(6.5);
    const hpGfx = this.s.add.graphics().setDepth(66);
    const label = this.s.add
      .text(start.x, start.y - 68, this.escoltaLabelText(ESCOLTA_DURATION_SEC, false), {
        fontFamily: 'Plus Jakarta Sans, system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#0d261e',
        backgroundColor: '#fef08a',
        padding: { x: 8, y: 4 },
      })
      .setResolution(2)
      .setOrigin(0.5)
      .setDepth(66);

    this.active = {
      kind: 'escolta',
      x: start.x,
      y: start.y,
      hp: maxHp,
      maxHp,
      secLeft: ESCOLTA_DURATION_SEC,
      lastShownSec: ESCOLTA_DURATION_SEC,
      waypoints,
      wpIdx: 1,
      totalDist: Math.max(1, totalDist),
      traveledDist: 0,
      escorting: false,
      flashMs: 0,
      bobPhase: 0,
      hitCooldowns: new Map(),
      sprite,
      shadow,
      ring,
      hpGfx,
      label,
    };

    this.s.fx.spawnRing(start.x, start.y, 150, 0xfacc15, 500);
    soundEngine.playGratitudeBurst();
    this.s.fx.showBanner(
      this.s.lang === 'pt'
        ? 'ESCOLTA DO BAÚ! Fique perto do carrinho até a praça central!'
        : 'CHEST ESCORT! Stay close to the cart until it reaches the plaza!',
      '🛒',
    );
  }

  private escoltaLabelText(sec: number, escorting: boolean): string {
    if (this.s.lang === 'pt') {
      return escorting ? `🛒 ESCOLTANDO • ${sec}s` : `🛒 ESCOLTA DO BAÚ • ${sec}s`;
    }
    return escorting ? `🛒 ESCORTING • ${sec}s` : `🛒 CHEST ESCORT • ${sec}s`;
  }

  private updateEscolta(ev: EscoltaState, dtMs: number, dtSec: number) {
    ev.secLeft -= dtSec;
    if (ev.secLeft <= 0) {
      this.failEscoltaQuietly();
      return;
    }

    for (const [eid, cd] of ev.hitCooldowns.entries()) {
      if (cd - dtMs <= 0) ev.hitCooldowns.delete(eid);
      else ev.hitCooldowns.set(eid, cd - dtMs);
    }

    if (ev.flashMs > 0) {
      ev.flashMs -= dtMs;
      if (ev.flashMs <= 0 && 'clearTint' in ev.sprite) ev.sprite.clearTint();
    }

    const playerDist = Math.hypot(this.s.player.x - ev.x, this.s.player.y - ev.y);
    const prevEscorting = ev.escorting;
    ev.escorting = playerDist <= ESCOLTA_RADIUS;

    if (ev.escorting && ev.wpIdx < ev.waypoints.length) {
      const target = ev.waypoints[ev.wpIdx];
      const dx = target.x - ev.x;
      const dy = target.y - ev.y;
      const dist = Math.hypot(dx, dy);
      const step = ESCOLTA_SPEED * dtSec;
      if (dist <= step) {
        ev.x = target.x;
        ev.y = target.y;
        ev.traveledDist += dist;
        ev.wpIdx++;
      } else {
        ev.x += (dx / dist) * step;
        ev.y += (dy / dist) * step;
        ev.traveledDist += step;
        if ('setFlipX' in ev.sprite && Math.abs(dx) > 4) {
          ev.sprite.setFlipX(dx < 0);
        }
      }
      ev.bobPhase += dtSec * 12;
    }

    const bobY = ev.escorting ? Math.sin(ev.bobPhase) * 2.2 : 0;
    ev.sprite.setPosition(ev.x, ev.y + bobY).setDepth(10 + ev.y / 400);
    ev.shadow.setPosition(ev.x, ev.y + 22);
    ev.label.setPosition(ev.x, ev.y - 68);

    const shown = Math.max(0, Math.ceil(ev.secLeft));
    if (shown !== ev.lastShownSec || prevEscorting !== ev.escorting) {
      ev.lastShownSec = shown;
      ev.label.setText(this.escoltaLabelText(shown, ev.escorting));
      ev.label.setBackgroundColor(ev.escorting ? '#bbf7d0' : '#fef08a');
    }

    // Draw escort radius ring + faint road guide line to the plaza.
    ev.ring.clear();
    ev.ring.fillStyle(ev.escorting ? 0x34d399 : 0xfacc15, ev.escorting ? 0.16 : 0.09);
    ev.ring.fillCircle(ev.x, ev.y, ESCOLTA_RADIUS);
    ev.ring.lineStyle(3.5, ev.escorting ? 0x34d399 : 0xfacc15, ev.escorting ? 0.92 : 0.65);
    ev.ring.strokeCircle(ev.x, ev.y, ESCOLTA_RADIUS);

    // Subtle route guide toward the plaza
    ev.ring.lineStyle(3, 0xfde047, 0.45);
    ev.ring.beginPath();
    ev.ring.moveTo(ev.x, ev.y);
    for (let i = ev.wpIdx; i < ev.waypoints.length; i++) {
      ev.ring.lineTo(ev.waypoints[i].x, ev.waypoints[i].y);
    }
    ev.ring.strokePath();

    // Cart HP bar above cart
    ev.hpGfx.clear();
    const w = 74;
    const ratio = Math.max(0, ev.hp / ev.maxHp);
    ev.hpGfx.fillStyle(0x0d261e, 0.88);
    ev.hpGfx.fillRoundedRect(ev.x - w / 2 - 2, ev.y - 54, w + 4, 10, 4);
    ev.hpGfx.fillStyle(ratio > 0.4 ? 0x34d399 : ratio > 0.2 ? 0xfacc15 : 0xef4444, 1);
    ev.hpGfx.fillRoundedRect(ev.x - w / 2, ev.y - 52, w * ratio, 6, 3);

    // Arrived at the central plaza!
    if (ev.wpIdx >= ev.waypoints.length || Math.hypot(ev.x - HALF_WORLD, ev.y - HALF_WORLD) <= ESCOLTA_ARRIVE_R) {
      const cx = ev.x;
      const cy = ev.y;
      this.clearActive();
      this.scheduleNextEvent();
      this.s.pickupSys.spawnPickup(cx, cy, 'chest', 3);
      this.s.addScore(500);
      this.s.stepComboUp();
      soundEngine.playLawPassed();
      haptics.trigger('law');
      this.s.fx.spawnRing(cx, cy, 200, 0xfacc15, 520);
      this.s.fx.spawnDebrisBurst(cx, cy, 0xfde047, 14, 220);
      this.s.fx.showBanner(
        this.s.lang === 'pt'
          ? 'ESCOLTA CONCLUÍDA! Baú do Mandato entregue!'
          : 'ESCORT COMPLETE! Bonus Mandate Chest delivered!',
        '🎁',
      );
      track('event_completed', { type: 'escolta', map: this.s.mapDef.order });
      this.s.hud.emitHud();
    }
  }

  private failEscoltaQuietly() {
    if (this.active?.kind !== 'escolta') return;
    const { x, y } = this.active;
    this.s.fx.spawnDebrisBurst(x, y, 0xd6d3d1, 8, 130);
    this.s.fx.spawnFloatingText(x, y - 34, this.s.lang === 'pt' ? 'Carrinho recuou' : 'Cart withdrew', '#e2e8f0', 14);
    this.clearActive();
    this.scheduleNextEvent();
    this.s.hud.emitHud();
  }

  // ---- 3. Onda de Fake News ------------------------------------------------------------------

  private startFakeNews() {
    this.active = {
      kind: 'fake_news',
      secLeft: FAKE_NEWS_DURATION_SEC,
      spawnTimerMs: 600,
    };
    soundEngine.playAlert('flip');
    this.s.fx.showBanner(
      this.s.lang === 'pt'
        ? 'ONDA DE FAKE NEWS! 20 s — +50% XP e Gratidão!'
        : 'FAKE NEWS SURGE! 20 s — +50% XP & Gratitude!',
      '📰',
    );
    this.spawnFakeNewsBurst(6);
  }

  private spawnFakeNewsBurst(count: number) {
    const cap = 88;
    for (let k = 0; k < count; k++) {
      if (this.s.enemies.length >= cap) break;
      const kind: EnemyKind = k % 2 === 0 ? 'disinfo_bot' : 'lobbyist';
      this.s.enemySys.spawnEnemy(kind, false);
      const e = this.s.enemies[this.s.enemies.length - 1];
      if (!e) continue;
      e.maxHp = Math.max(10, Math.round(e.maxHp * 0.36));
      e.hp = e.maxHp;
      e.speed *= 1.35;
      e.damage = Math.max(3, Math.round(e.damage * 0.65));
      e.baseScale *= 0.86;
      e.sprite.setScale(e.baseScale);
      e.baseTint = 0xf472b6;
      e.sprite.setTint(0xf472b6);
      e.isFakeNews = true;
      if (k === 0) {
        this.s.fx.spawnFloatingText(e.sprite.x, e.sprite.y - 26, 'FAKE!', '#f472b6', 13);
      }
    }
  }

  private updateFakeNews(ev: FakeNewsState, dtMs: number, dtSec: number) {
    ev.secLeft -= dtSec;
    ev.spawnTimerMs -= dtMs;
    if (ev.spawnTimerMs <= 0 && ev.secLeft > 1.5) {
      ev.spawnTimerMs = FAKE_NEWS_WAVE_MS;
      this.spawnFakeNewsBurst(randInt(3, 4));
    }
    if (ev.secLeft <= 0) {
      this.clearActive();
      this.scheduleNextEvent();
      this.s.fx.showBanner(this.s.lang === 'pt' ? 'ONDA DE FAKE NEWS CONTIDA!' : 'FAKE NEWS SURGE CLEARED!', '✅');
      track('event_completed', { type: 'fake_news', map: this.s.mapDef.order });
      this.s.hud.emitHud();
    }
  }

  /** Exported only to keep ROAD_COORDS / BLOCK_SIZE aligned if needed. */
  static readonly ROAD_STEP = BLOCK_SIZE;
  static readonly ROADS = ROAD_COORDS;
}
