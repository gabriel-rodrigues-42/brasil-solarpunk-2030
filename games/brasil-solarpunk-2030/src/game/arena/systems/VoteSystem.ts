import Phaser from 'phaser';
import { randFloat, randInt } from '../../../services/seed';
import { soundEngine } from '../../../services/audio';
import { track } from '../../../services/analytics';
import type { VoteDeedEffect } from '../../../data/civicProblems';
import type { DistrictId } from '../../types';
import { WORLD_SIZE, HALF_WORLD, type EnemyEntity } from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

/**
 * Map 4 (Brasília): the floor vote. The run's main meter (`solarpunkPct`) is "Votos no plenário".
 *
 * - 8 caucus zones (bancadas), 2 per district. Standing in one for CAPTURE_SEC wins it for you.
 * - Held zones raise the vote every second; zones the lobby holds lower it (tug-of-war).
 * - Lobistas de mala walk to your zones. One left alone in a zone flips it to the lobby after FLIP_SEC.
 * - The first capture of each zone counts as a deed for its district.
 * - Votes start at 30% + 5% per earlier map cleared. At 0% the reform is shelved (run lost).
 * - Bosses: the Relator hides jabuti traps (slow) and fades out; the Centrão flips 2 zones at once
 *   and buys henchmen; the Dono do Lobby summons shadows and throws a cash storm.
 */
const ZONE_R = 120;
const ZONES_PER_DISTRICT = 2;
const CAPTURE_SEC = 3;
const FLIP_SEC = 4;
/** Vote % per second for each zone you hold (the Rodoviária's count double). */
const OURS_RATE = 0.04; // v5.9: ×2 so the tug-of-war reads (audit item 7)
/** Vote % per second lost for each zone the lobby holds. */
const LOBBY_RATE = 0.1;
const DOUBLE_DISTRICT: DistrictId = 'sw';
const START_BASE = 30;
const START_PER_MAP = 5;
const LOW_VOTES_PCT = 15;
const FLIPPER_FIRST_SEC = 25;
const FLIPPER_GAP_SEC = [14, 10, 8];
const MAX_FLIPPERS = 3;
/** Lobbyists per wave by phase (they come in pairs later on). */
const FLIPPER_WAVE = [1, 2, 2];
const FLIPPER_SPAWN_DIST = 380;
const FLIPPER_HP_MULT = 2.6;
// Bosses
const RELATOR_CYCLE_SEC = 9;
const RELATOR_FADE_SEC = 2.5;
const TRAP_R = 90;
const TRAP_SEC = 7;
const TRAP_SLOW = 0.55;
const CENTRAO_FLIP_SEC = 13;
const CENTRAO_BAG_SEC = 10;
const LOBBY_STORM_SEC = 11;

const ZONE_KEYS = {
  neutral: 'congress_zone_neutral',
  ours: 'congress_zone_ours',
  lobby: 'congress_zone_lobby',
} as const;
const ZONE_COLORS = { neutral: 0xe2e8f0, ours: 0x34d399, lobby: 0x8b5cf6 } as const;
const LOBISTA_KEY = 'congress_enemy_lobista';
const LOBISTA_ANIM = 'congress_enemy_lobista:walk';
const JABUTI_KEY = 'congress_jabuti';

type ZoneState = keyof typeof ZONE_KEYS;

interface Zone {
  districtId: DistrictId;
  x: number;
  y: number;
  state: ZoneState;
  /** 0..1 toward your capture. */
  capture: number;
  /** 0..1 toward a lobby flip. */
  flip: number;
  everOurs: boolean;
  img: Phaser.GameObjects.Image | null;
}

interface Trap {
  x: number;
  y: number;
  leftSec: number;
  img: Phaser.GameObjects.Image | null;
}

export class VoteSystem {
  private zones: Zone[] = [];
  private traps: Trap[] = [];
  private flippers = new Set<number>();
  private readonly aliveIds = new Set<number>();
  private gfxDirty = false;
  private props: Phaser.GameObjects.GameObject[] = [];
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private nextFlipperAtSec = FLIPPER_FIRST_SEC;
  private secAcc = 0;
  private warnedLow = false;
  private warnedContested = false;
  private bossTimers = {
    relator: 0,
    fadeLeft: 0,
    centraoFlip: 0,
    centraoBag: 0,
    storm: 0,
    shadowsAt50: false,
    shadowsHalf: false,
  };

  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  get active() {
    return this.s.mapDef.hazard === 'vote';
  }

  /** Called at run start, after the city layout is built. */
  reset() {
    this.clear();
    if (!this.active) return;
    const earlier = (['goiania', 'river', 'fire'] as const).filter((m) => this.s.clearedMaps.includes(m)).length;
    this.s.solarpunkPct = START_BASE + START_PER_MAP * earlier;
    this.s.world.updateAtmosphere(this.s.solarpunkPct);
    this.gfx = this.s.add.graphics().setDepth(6);
    this.nextFlipperAtSec = FLIPPER_FIRST_SEC / this.s.hazardSpeedPactMult;
    if (this.s.textures.exists(LOBISTA_KEY) && !this.s.anims.exists(LOBISTA_ANIM)) {
      this.s.anims.create({ key: LOBISTA_ANIM, frames: [{ key: LOBISTA_KEY, frame: 0 }], frameRate: 1, repeat: -1 });
    }

    // The Rodoviária do Povo is a landmark in its district.
    const rd = this.s.mapDef.districtsById[DOUBLE_DISTRICT];
    if (rd && this.s.textures.exists('congress_rodoviaria')) {
      const rx = ((rd.minNx + rd.maxNx) / 2) * WORLD_SIZE;
      const ry = ((rd.minNy + rd.maxNy) / 2) * WORLD_SIZE;
      this.props.push(
        this.s.add
          .image(rx, ry, 'congress_rodoviaria')
          .setOrigin(0.5, 0.75)
          .setScale(1.1)
          .setDepth(9 + ry / 400),
      );
    }

    for (const d of this.s.mapDef.districts) {
      for (let k = 0; k < ZONES_PER_DISTRICT; k++) {
        let x = 0;
        let y = 0;
        for (let attempt = 0; attempt < 60; attempt++) {
          x = randInt(Math.round(d.minNx * WORLD_SIZE) + 150, Math.round(d.maxNx * WORLD_SIZE) - 150);
          y = randInt(Math.round(d.minNy * WORLD_SIZE) + 150, Math.round(d.maxNy * WORLD_SIZE) - 150);
          const farFromPlaza = Math.hypot(x - HALF_WORLD, y - HALF_WORLD) > 420;
          const clearOfBuildings = !this.s.buildings.some((b) => Math.hypot(b.x - x, b.y - y) < 150);
          const apart = !this.zones.some((z) => Math.hypot(z.x - x, z.y - y) < 420);
          const clearOfProps = !this.props.some(
            (p) => Math.hypot((p as Phaser.GameObjects.Image).x - x, (p as Phaser.GameObjects.Image).y - y) < 220,
          );
          if (farFromPlaza && clearOfBuildings && apart && clearOfProps) break;
        }
        const img = this.s.textures.exists(ZONE_KEYS.neutral)
          ? this.s.add
              .image(x, y, ZONE_KEYS.neutral)
              .setDisplaySize(ZONE_R * 2.15, ZONE_R * 2.15)
              .setDepth(2.9)
              .setAlpha(0.95)
          : null;
        this.zones.push({ districtId: d.id, x, y, state: 'neutral', capture: 0, flip: 0, everOurs: false, img });
      }
    }
  }

  clear() {
    this.zones.forEach((z) => z.img?.destroy());
    this.zones = [];
    this.traps.forEach((t) => t.img?.destroy());
    this.traps = [];
    this.props.forEach((p) => p.destroy());
    this.props = [];
    this.flippers.clear();
    this.gfx?.destroy();
    this.gfx = null;
    this.secAcc = 0;
    this.warnedLow = false;
    this.warnedContested = false;
    this.bossTimers = {
      relator: 0,
      fadeLeft: 0,
      centraoFlip: 0,
      centraoBag: 0,
      storm: 0,
      shadowsAt50: false,
      shadowsHalf: false,
    };
  }

  /** Is (x, y) too close to a caucus zone for a deed to spawn there? */
  nearZone(x: number, y: number, r = ZONE_R + 90) {
    return this.active && this.zones.some((z) => Math.hypot(z.x - x, z.y - y) < r);
  }

  /** Movement multiplier from the Relator's jabuti traps (1 = no slow). */
  slowMult(x: number, y: number, isPlayer: boolean) {
    if (!isPlayer || this.traps.length === 0) return 1;
    return this.traps.some((t) => Math.hypot(t.x - x, t.y - y) < TRAP_R) ? TRAP_SLOW : 1;
  }

  /** Radar dots for the minimap. */
  radarPoints() {
    return this.zones.map((z) => ({
      nx: z.x / WORLD_SIZE,
      ny: z.y / WORLD_SIZE,
      kind: (z.state === 'ours' ? 'zone_ours' : z.state === 'lobby' ? 'zone_lobby' : 'zone') as
        'zone' | 'zone_ours' | 'zone_lobby',
    }));
  }

  /** Zones you hold, for the HUD and telemetry. */
  get heldCount() {
    return this.zones.filter((z) => z.state === 'ours').length;
  }

  // ---- Per-frame update ---------------------------------------------------------------------

  update(dtSec: number) {
    if (!this.active) return;
    if (this.s.timeSurvivedSec > 4) this.s.fx.showHintOnce('caucus');
    this.updateZones(dtSec);
    this.updateMeter(dtSec);
    if (!this.s.running) return;
    this.updateFlippers();
    this.updateTraps(dtSec);
    this.updateBosses(dtSec);
    this.draw();
  }

  private setZoneState(z: Zone, next: ZoneState) {
    z.state = next;
    z.capture = 0;
    z.flip = 0;
    if (z.img && this.s.textures.exists(ZONE_KEYS[next]))
      z.img.setTexture(ZONE_KEYS[next]).setDisplaySize(ZONE_R * 2.15, ZONE_R * 2.15);
    this.s.fx.spawnRing(z.x, z.y, ZONE_R + 20, ZONE_COLORS[next], 420);
  }

  private flippersIn(z: Zone) {
    let n = 0;
    for (const e of this.s.enemies) {
      if (this.flippers.has(e.id) && Math.hypot(e.sprite.x - z.x, e.sprite.y - z.y) < ZONE_R) n++;
    }
    return n;
  }

  private updateZones(dtSec: number) {
    const px = this.s.player.x;
    const py = this.s.player.y;
    for (const z of this.zones) {
      const playerIn = Math.hypot(px - z.x, py - z.y) < ZONE_R;
      const lobbyIn = this.flippersIn(z);

      // Your capture: stand in it, uncontested.
      if (z.state !== 'ours' && playerIn) {
        if (lobbyIn > 0) {
          if (!this.warnedContested) {
            this.warnedContested = true;
            this.s.fx.spawnFloatingText(
              z.x,
              z.y - ZONE_R - 10,
              this.s.lang === 'pt' ? 'DISPUTADA! Tire o lobista daqui!' : 'CONTESTED! Get the lobbyist out!',
              '#c4b5fd',
              15,
            );
          }
        } else {
          z.capture += (dtSec * this.s.zoneCaptureMult) / CAPTURE_SEC;
          if (z.capture >= 1) this.captureZone(z);
        }
      } else if (z.state !== 'ours') {
        z.capture = Math.max(0, z.capture - dtSec * 0.5);
      }

      // The lobby's flip: a lobbyist alone in a zone that isn't theirs.
      if (z.state !== 'lobby' && lobbyIn > 0 && !playerIn) {
        z.flip += ((dtSec * this.s.hazardSpeedPactMult * this.s.zoneFlipSlowMult) / FLIP_SEC) * Math.min(2, lobbyIn);
        if (z.flip >= 1) this.flipZone(z);
      } else if (z.state !== 'lobby') {
        z.flip = Math.max(0, z.flip - dtSec * 0.4);
      }
    }
  }

  private captureZone(z: Zone) {
    this.setZoneState(z, 'ours');
    this.s.stepComboUp();
    this.s.addScore(150);
    soundEngine.playGratitudeBurst();
    this.s.fx.spawnFloatingText(
      z.x,
      z.y - ZONE_R,
      this.s.lang === 'pt' ? 'BANCADA CONQUISTADA!' : 'CAUCUS WON!',
      '#86efac',
      17,
    );
    track('zone_won', { district: z.districtId, t: Math.round(this.s.timeSurvivedSec), held: this.heldCount });
    if (!z.everOurs) {
      z.everOurs = true;
      this.s.lastFixAtSec = this.s.timeSurvivedSec;
      this.s.mandate.addSolarpunkProgress(0.5, z.x, z.y, 260, false);
      this.s.mandate.creditDistrictFix(z.districtId, z.x, z.y);
    }
  }

  private flipZone(z: Zone) {
    const wasOurs = z.state === 'ours';
    this.setZoneState(z, 'lobby');
    soundEngine.playAlert('flip');
    this.s.fx.spawnFloatingText(
      z.x,
      z.y - ZONE_R,
      this.s.lang === 'pt' ? 'BANCADA COMPRADA!' : 'CAUCUS BOUGHT!',
      '#c4b5fd',
      17,
    );
    if (wasOurs) {
      const d = this.s.mapDef.districtsById[z.districtId];
      this.s.fx.showBanner(
        this.s.lang === 'pt'
          ? `O LOBBY VIROU UMA BANCADA: ${d.shortName.pt.toUpperCase()}! Volte e retome!`
          : `THE LOBBY FLIPPED A CAUCUS: ${d.shortName.en.toUpperCase()}! Go take it back!`,
        '💼',
      );
    }
    track('zone_flipped', { district: z.districtId, t: Math.round(this.s.timeSurvivedSec) });
    // Its lobbyists move on to the next zone that isn't the lobby's.
    for (const e of this.s.enemies) {
      // Everyone on their way to (or standing in) this zone moves on.
      const t = e.zoneTarget;
      const headed = t && Math.hypot(t.x - z.x, t.y - z.y) < ZONE_R + 40;
      if (this.flippers.has(e.id) && (headed || Math.hypot(e.sprite.x - z.x, e.sprite.y - z.y) < ZONE_R + 40))
        e.zoneTarget = this.pickTarget(e.sprite.x, e.sprite.y);
    }
  }

  /** Neutralizes up to `count` lobby-held zones nearest the player (used on Civic Revive rescue). */
  reclaimLobbyZones(count: number) {
    const lobbyZones = this.zones
      .filter((z) => z.state === 'lobby')
      .sort(
        (a, b) =>
          Math.hypot(a.x - this.s.player.x, a.y - this.s.player.y) -
          Math.hypot(b.x - this.s.player.x, b.y - this.s.player.y),
      );
    for (const z of lobbyZones.slice(0, count)) {
      z.state = 'neutral';
      z.flip = 0;
      z.capture = 0;
      z.img?.setTexture(ZONE_KEYS.neutral);
    }
    if (lobbyZones.length > 0) this.gfxDirty = true;
  }

  private updateMeter(dtSec: number) {
    this.secAcc += dtSec;
    if (this.secAcc < 1) return;
    const sec = this.secAcc;
    this.secAcc = 0;
    let gain = 0;
    let loss = 0;
    let gainZone: Zone | null = null;
    for (const z of this.zones) {
      if (z.state === 'ours') {
        gain += OURS_RATE * this.s.zoneVoteGainMult * (z.districtId === DOUBLE_DISTRICT ? 2 : 1);
        gainZone = z;
      } else if (z.state === 'lobby') {
        loss += LOBBY_RATE;
      }
    }
    const net = (gain - loss) * sec;
    if (net > 0 && gainZone) {
      this.s.mandate.addSolarpunkProgress(net, gainZone.x, gainZone.y, 0, false, true);
    } else if (net < 0 && !this.s.reachedSolarpunk100 && !this.s.isBossActive()) {
      const low = this.s.solarpunkPct < LOW_VOTES_PCT;
      this.s.solarpunkPct = Math.max(0, this.s.solarpunkPct + net * (low ? 0.6 : 1));
      this.s.world.updateAtmosphere(this.s.solarpunkPct);
      if (low && !this.warnedLow) {
        this.warnedLow = true;
        this.s.fx.showBanner(
          this.s.lang === 'pt'
            ? 'A REFORMA ESTÁ EM RISCO! Retome as bancadas!'
            : 'THE REFORM IS AT RISK! Take the caucuses back!',
          '🗳️',
        );
        soundEngine.playBossWarning();
      }
      if (this.s.solarpunkPct <= 0) {
        this.s.lastDamageSourcePt = 'A reforma foi engavetada (Votos 0%)';
        this.s.lastDamageSourceEn = 'The reform was shelved (Votes 0%)';
        if (this.s.reviveToken === 'ready' && !this.s.noRevivePact) {
          this.warnedLow = false;
          this.s.openRevivePrompt({
            cause: 'votes',
            titlePt: 'VOTOS ZERARAM!',
            titleEn: 'VOTES HIT 0%!',
            reasonPt: 'A reforma foi engavetada — use seu Reviver para virar o jogo!',
            reasonEn: 'The reform was shelved — spend your Revive to rally back!',
            revivesLeft: 1,
          });
          return;
        }
        track('reform_shelved', { t: Math.round(this.s.timeSurvivedSec) });
        this.s.beginDefeatSequence(
          {
            titlePt: 'REFORMA ENGAVETADA!',
            titleEn: 'REFORM SHELVED!',
            reasonPt: 'Os votos no plenário chegaram a 0%',
            reasonEn: 'Floor votes dropped to 0%',
          },
          this.s.isDaily ? false : this.s.endlessMode,
          false,
        );
      }
    }
  }

  // ---- Lobistas de mala ---------------------------------------------------------------------

  /** Nearest zone that isn't the lobby's (yours first), or null if the lobby holds them all. */
  private pickTarget(x: number, y: number): { x: number; y: number } | null {
    let best: Zone | null = null;
    let bestScore = Infinity;
    for (const z of this.zones) {
      if (z.state === 'lobby') continue;
      const score = Math.hypot(z.x - x, z.y - y) * (z.state === 'ours' ? 0.6 : 1);
      if (score < bestScore) {
        bestScore = score;
        best = z;
      }
    }
    return best ? { x: best.x + randInt(-30, 30), y: best.y + randInt(-30, 30) } : null;
  }

  private updateFlippers() {
    // Forget the dead (reuses persistent Set, zero per-frame allocations).
    if (this.flippers.size > 0) {
      const alive = this.aliveIds;
      alive.clear();
      for (const e of this.s.enemies) alive.add(e.id);
      for (const id of this.flippers) if (!alive.has(id)) this.flippers.delete(id);
    }
    const t = this.s.timeSurvivedSec;
    if (t < this.nextFlipperAtSec || this.s.reachedSolarpunk100) return;
    const phase = this.s.mandate.currentPhase();
    this.nextFlipperAtSec = t + (FLIPPER_GAP_SEC[phase - 1] * this.s.flipperGapMult) / this.s.hazardSpeedPactMult;
    for (let k = 0; k < FLIPPER_WAVE[phase - 1]; k++) {
      if (this.flippers.size >= MAX_FLIPPERS + 2 * (phase - 1)) return;
      const target = this.pickTarget(this.s.player.x + randInt(-600, 600), this.s.player.y + randInt(-600, 600));
      if (!target) return;
      this.spawnFlipper(target);
    }
  }

  private spawnFlipper(target: { x: number; y: number }, near?: { x: number; y: number }) {
    const ang = randFloat(0, Math.PI * 2);
    const from = near ?? {
      x: target.x + Math.cos(ang) * FLIPPER_SPAWN_DIST,
      y: target.y + Math.sin(ang) * FLIPPER_SPAWN_DIST,
    };
    this.s.enemySys.spawnEnemy('lobbyist', false, from);
    const e = this.s.enemies[this.s.enemies.length - 1];
    if (!e) return;
    e.maxHp = Math.round(e.maxHp * FLIPPER_HP_MULT);
    e.hp = e.maxHp;
    e.speed *= 0.85;
    e.zoneTarget = target;
    if (this.s.textures.exists(LOBISTA_KEY) && this.s.anims.exists(LOBISTA_ANIM)) {
      e.sprite.setTexture(LOBISTA_KEY, 0).play(LOBISTA_ANIM).clearTint();
      e.baseTint = null;
    } else {
      e.sprite.setTint(0xa78bfa);
      e.baseTint = 0xa78bfa;
    }
    this.flippers.add(e.id);
  }

  /** A Lobista de mala went down: the cash spills out as gratitude. */
  onEnemyKilled(e: EnemyEntity) {
    if (!this.flippers.delete(e.id)) return;
    this.s.addScore(120);
    for (let k = 0; k < 2; k++)
      this.s.pickupSys.spawnPickup(e.sprite.x + (k ? 18 : -18), e.sprite.y + 12, 'gratitude', 4);
  }

  // ---- Deeds --------------------------------------------------------------------------------

  onDeedDone(effect: VoteDeedEffect, h: { x: number; y: number; def: { doneKey?: string } }) {
    if (!this.active) return;
    const { x, y } = h;
    if (h.def.doneKey && this.s.textures.exists(h.def.doneKey)) {
      this.props.push(
        this.s.add
          .image(x, y + 10, h.def.doneKey)
          .setDepth(3.5)
          .setScale(0.9),
      );
    }
    switch (effect) {
      case 'hearing':
        this.s.mandate.addSolarpunkProgress(2.5, x, y, 300, false);
        this.s.fx.spawnFloatingText(
          x,
          y - 70,
          this.s.lang === 'pt' ? '+VOTOS: O POVO FALOU!' : '+VOTES: THE PEOPLE SPOKE!',
          '#86efac',
          16,
        );
        break;
      case 'jabuti':
        this.traps.forEach((t) => t.img?.destroy());
        this.traps = [];
        this.s.mandate.addSolarpunkProgress(2, x, y, 260, false);
        break;
      case 'budget':
        // Transparency: every lobbyist on the map is exposed.
        for (const e of this.s.enemies) if (this.flippers.has(e.id)) e.exposedSec = Math.max(e.exposedSec, 8);
        this.s.mandate.addSolarpunkProgress(2, x, y, 260, false);
        this.s.fx.spawnFloatingText(
          x,
          y - 70,
          this.s.lang === 'pt' ? 'LOBISTAS EXPOSTOS!' : 'LOBBYISTS EXPOSED!',
          '#fde047',
          16,
        );
        break;
      case 'caravan':
        if (this.s.allies.length < this.s.maxAllies) {
          const pool = this.s.allyPool;
          this.s.progression.spawnAlly(pool[this.s.allies.length % pool.length], x, y);
        } else {
          for (let k = 0; k < 3; k++) this.s.pickupSys.spawnPickup(x + (k - 1) * 24, y + 20, 'gratitude', 5);
        }
        this.s.mandate.addSolarpunkProgress(2, x, y, 260, false);
        break;
      default:
        break;
    }
  }

  /** Final boss down: every caucus votes with the people. */
  celebrate() {
    if (!this.active) return;
    for (const z of this.zones) if (z.state !== 'ours') this.setZoneState(z, 'ours');
    this.traps.forEach((t) => t.img?.destroy());
    this.traps = [];
  }

  // ---- Bosses -------------------------------------------------------------------------------

  private updateTraps(dtSec: number) {
    if (this.traps.length === 0) return;
    for (const t of this.traps) t.leftSec -= dtSec;
    const gone = this.traps.filter((t) => t.leftSec <= 0);
    gone.forEach((t) => t.img?.destroy());
    if (gone.length) this.traps = this.traps.filter((t) => t.leftSec > 0);
  }

  private dropTrap(x: number, y: number) {
    const img = this.s.textures.exists(JABUTI_KEY)
      ? this.s.add.image(x, y, JABUTI_KEY).setScale(0.6).setDepth(3.6)
      : null;
    this.traps.push({ x, y, leftSec: TRAP_SEC, img });
    this.s.fx.spawnRing(x, y, TRAP_R, 0xfb923c, 500);
  }

  private updateBosses(dtSec: number) {
    const boss = this.s.enemies.find((e) => e.isBoss);
    const bt = this.bossTimers;
    if (!boss) {
      bt.shadowsAt50 = false;
      bt.shadowsHalf = false;
      bt.storm = 0;
      return;
    }
    const stage = boss.bossDef?.stage ?? 0;
    const { x, y } = boss.sprite;

    if (stage === 1) {
      // O Relator Fantasma: fades out, then drops a jabuti trap where you stand.
      bt.relator += dtSec;
      if (bt.fadeLeft > 0) {
        bt.fadeLeft -= dtSec;
        if (bt.fadeLeft <= 0) boss.sprite.setAlpha(1);
      }
      if (bt.relator >= RELATOR_CYCLE_SEC) {
        bt.relator = 0;
        bt.fadeLeft = RELATOR_FADE_SEC;
        boss.sprite.setAlpha(0.22);
        this.dropTrap(this.s.player.x + randInt(-40, 40), this.s.player.y + randInt(-40, 40));
        this.s.fx.spawnFloatingText(
          x,
          y - 90,
          this.s.lang === 'pt' ? 'JABUTI NO TEXTO!' : 'HIDDEN AMENDMENT!',
          '#fb923c',
          15,
        );
      }
    } else if (stage === 2) {
      // O Rei do Centrão: flips your 2 nearest zones, and buys henchmen with cash bags.
      bt.centraoFlip += dtSec;
      bt.centraoBag += dtSec;
      if (bt.centraoFlip >= CENTRAO_FLIP_SEC) {
        bt.centraoFlip = 0;
        const ours = this.zones
          .filter((z) => z.state === 'ours')
          .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
        ours.slice(0, 2).forEach((z) => this.flipZone(z));
        if (ours.length)
          this.s.fx.showBanner(
            this.s.lang === 'pt' ? 'O CENTRÃO COMPROU 2 BANCADAS!' : 'THE KINGMAKER BOUGHT 2 CAUCUSES!',
            '👑',
          );
      }
      if (bt.centraoBag >= CENTRAO_BAG_SEC) {
        bt.centraoBag = 0;
        this.s.fx.spawnRing(x, y, 140, 0xfacc15, 420);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          this.s.enemySys.spawnEnemy('lobbyist', false, { x: x + Math.cos(a) * 110, y: y + Math.sin(a) * 110 });
        }
      }
    } else if (stage === 3) {
      // O Dono do Lobby: shadows of earlier bosses at spawn and at half HP, and a cash storm.
      if (!bt.shadowsAt50) {
        bt.shadowsAt50 = true;
        this.summonShadows(x, y);
      } else if (!bt.shadowsHalf && boss.hp < boss.maxHp * 0.5) {
        bt.shadowsHalf = true;
        this.summonShadows(x, y);
      }
      bt.storm += dtSec;
      if (bt.storm >= LOBBY_STORM_SEC) {
        bt.storm = 0;
        this.cashStorm(x, y);
      }
    }
  }

  private summonShadows(x: number, y: number) {
    this.s.fx.showBanner(
      this.s.lang === 'pt' ? 'O DONO DO LOBBY CHAMOU SEUS FANTOCHES!' : 'THE LOBBY BOSS CALLED HIS PUPPETS!',
      '🎭',
    );
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + 0.5;
      this.s.enemySys.spawnEnemy('enforcer', true, { x: x + Math.cos(a) * 150, y: y + Math.sin(a) * 150 });
      const e = this.s.enemies[this.s.enemies.length - 1];
      if (e) {
        e.sprite.setTint(0x6d28d9);
        e.baseTint = 0x6d28d9;
      }
    }
  }

  private cashStorm(x: number, y: number) {
    const dmg = 9 + Math.floor(this.s.threatSec / 60);
    const n = 14;
    const off = randFloat(0, Math.PI * 2);
    for (let k = 0; k < n; k++) this.s.enemySys.fireEnemyBullet(x, y, off + (k / n) * Math.PI * 2, 230, dmg);
    this.s.fx.spawnRing(x, y, 160, 0x8b5cf6, 420);
  }

  // ---- Drawing ------------------------------------------------------------------------------

  private draw() {
    const g = this.gfx;
    if (!g) return;
    let hasWork = this.traps.length > 0;
    if (!hasWork) {
      for (const z of this.zones) {
        if (!z.img || (z.capture > 0.01 && z.state !== 'ours') || (z.flip > 0.01 && z.state !== 'lobby')) {
          hasWork = true;
          break;
        }
      }
    }
    if (!hasWork) {
      if (this.gfxDirty) {
        g.clear();
        this.gfxDirty = false;
      }
      return;
    }
    this.gfxDirty = true;
    g.clear();
    for (const z of this.zones) {
      if (!z.img) {
        g.lineStyle(4, ZONE_COLORS[z.state], 0.85);
        g.strokeCircle(z.x, z.y, ZONE_R);
      }
      if (z.capture > 0.01 && z.state !== 'ours') {
        g.lineStyle(8, 0x34d399, 0.95);
        g.beginPath();
        g.arc(z.x, z.y, ZONE_R + 8, -Math.PI / 2, -Math.PI / 2 + z.capture * Math.PI * 2);
        g.strokePath();
      }
      if (z.flip > 0.01 && z.state !== 'lobby') {
        const pulse = 0.6 + 0.4 * Math.sin(this.s.timeSurvivedSec * 10);
        g.lineStyle(8, 0x8b5cf6, pulse);
        g.beginPath();
        g.arc(z.x, z.y, ZONE_R + 18, -Math.PI / 2, -Math.PI / 2 + z.flip * Math.PI * 2);
        g.strokePath();
      }
    }
    for (const t of this.traps) {
      g.fillStyle(0xfb923c, 0.16 + 0.06 * Math.sin(this.s.timeSurvivedSec * 6));
      g.fillCircle(t.x, t.y, TRAP_R);
    }
  }
}
