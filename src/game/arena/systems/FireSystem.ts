import Phaser from 'phaser';
import { rand, randFloat, randInt } from '../../../services/seed';
import { soundEngine } from '../../../services/audio';
import { track } from '../../../services/analytics';
import { getDistrictIdForPos } from '../../../data/districts';
import { BRIGADISTA } from '../../../data/allies';
import type { FireDeedEffect } from '../../../data/civicProblems';
import type { DistrictId } from '../../types';
import { WORLD_SIZE, HALF_WORLD, type HotspotEntity } from '../shared';
import { TEXTURE_KEYS } from '../../assetManifest';
import type { ArenaScene } from '../../scenes/ArenaScene';

/**
 * Map 3 (Serra do Fogo): the spreading wildfire, the mining camps that start it, smuggler-plane
 * fly-overs and the "Floresta em pé" meter (which reuses the run's main meter, `solarpunkPct`).
 *
 * - The world is a coarse grid of CELL px cells: forest → burning → ash (→ forest when replanted).
 * - Each live camp lights a nearby cell every CAMP_IGNITE_* seconds. Burning cells spread to their
 *   neighbours with a small, wind-biased chance and burn out to ash after ~BURN_SEC.
 * - Every burning cell drains the meter (Terra Indígena twice as fast); at 0% the run is lost.
 * - Destroying a camp stops its fires, frees its workers (a Brigadista joins) and counts as a deed.
 * - Fire can't spread above MAX_BURN_SHARE of the map, and never into an open deed (a firebreak),
 *   so the map is never unwinnable.
 */
const CELL = 96;
const GRID = Math.ceil(WORLD_SIZE / CELL);
const FOREST = 0;
const BURNING = 1;
const ASH = 2;
const SAFE = 3;
const TICK_SEC = 0.5;
const BURN_SEC = 20;
const SPREAD_P = 0.012;
const SOFT_BURN_SHARE = 0.2;
const MAX_BURN_SHARE = 0.32;
const CAMP_IGNITE_MIN_SEC = 7;
const CAMP_IGNITE_MAX_SEC = 11;
const CAMP_GUARD_RANGE = 430;
const CAMP_GUARD_CD_SEC = 35;
/** No camp guards in the opening minute (bots died to them at 0:45–0:58). */
const CAMP_GUARDS_FROM_SEC = 60;
/** Meter % lost per second for each burning cell. */
const DRAIN_PER_CELL = 0.005;
/** Below this the drain halves: losing the forest should be rare, and readable well before 0. */
const LOW_METER_PCT = 15;
const SACRED_DISTRICT: DistrictId = 'se';
const PLAYER_BURN_DPS = 6;
const PLAZA_SAFE_R = 230;
const FIREBREAK_R = 100;
const PLANE_FIRST_SEC = 95;
const PLANE_GAP_MIN_SEC = 38;
const PLANE_GAP_MAX_SEC = 52;
/** While the Barão do Mercúrio is up he keeps calling the planes in. */
const PLANE_GAP_BARAO_SEC = 14;
const PLANE_WARN_MS = 1600;
const PLANE_FLY_MS = 1300;
const PLANE_HIT = 18;
const WIND_PERIOD_SEC = 60;
/** Patrão do Fogo drops flames where he walks. */
const PATRAO_IGNITE_SEC = 0.45;
/** Workers freed from camps and pens join as Brigadistas this many times per run; after that they leave gratitude. */
const MAX_FREED_BRIGADISTAS = 2;

const FIRE_KEY = 'fire_cell';
const ASH_KEY = 'fire_ash';
const CAMP_RUIN_KEY = 'fire_camp_destroyed';
const WORKER_KEY = 'fire_worker_freed';
const PLANE_KEY = 'fire_plane';
const SAPLING_KEY = 'fire_tree_alive';
const POOL_DIRTY_KEY = 'fire_river_mercury';
const POOL_CLEAN_KEY = 'fire_river_clean';

const WINDS: { x: number; y: number; pt: string; en: string }[] = [
  { x: 1, y: 0, pt: 'LESTE', en: 'EAST' },
  { x: -1, y: 0, pt: 'OESTE', en: 'WEST' },
  { x: 0, y: 1, pt: 'SUL', en: 'SOUTH' },
  { x: 0, y: -1, pt: 'NORTE', en: 'NORTH' },
];

interface Camp {
  districtId: DistrictId;
  x: number;
  y: number;
  enemyId: number;
  alive: boolean;
  igniteInSec: number;
  guardCdSec: number;
}

const MAX_EMBERS = 22;
const REDUCE_SHAKE_EMBERS = 8;

interface WindEmber {
  x: number;
  y: number;
  speed: number;
  size: number;
  phase: number;
  sprite: Phaser.GameObjects.Image;
}

interface Pool {
  hotspotId: number;
  tile: Phaser.GameObjects.TileSprite;
  maskGfx: Phaser.GameObjects.Graphics;
}

export class FireSystem {
  private state = new Uint8Array(0);
  private burnLeft = new Float32Array(0);
  private burning = new Set<number>();
  private burnable = 1;
  private fireImgs = new Map<number, Phaser.GameObjects.Image>();
  private ashImgs = new Map<number, Phaser.GameObjects.Image>();
  private firePool: Phaser.GameObjects.Image[] = [];
  private ashPool: Phaser.GameObjects.Image[] = [];
  private camps: Camp[] = [];
  private pools: Pool[] = [];
  /** Ruins, saplings and other dressing that lives for the run. */
  private props: Phaser.GameObjects.GameObject[] = [];
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private embers: WindEmber[] = [];
  private embersScattered = false;
  private tickAcc = 0;
  private flickerMs = 0;
  private flickerFrame = 0;
  private burnAcc = 0;
  private atmosAcc = 0;
  private wind = WINDS[0];
  private nextWindAtSec = WIND_PERIOD_SEC;
  private nextPlaneAtSec = PLANE_FIRST_SEC;
  private planeBusy = false;
  /** The in-flight smuggler plane's timers and objects (cancelled on reset). */
  private planeParts: { events: Phaser.Time.TimerEvent[]; objs: Phaser.GameObjects.GameObject[] } = {
    events: [],
    objs: [],
  };
  private patraoAcc = 0;
  private warnedBurn = false;
  private warnedLow = false;
  private freedBrigadistas = 0;
  /** Peak share of the map on fire this run (telemetry + the exit check). */
  peakBurnShare = 0;

  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  get active() {
    return this.s.mapDef.hazard === 'fire';
  }

  /** Called at run start, after the city layout is built. */
  reset() {
    this.clear();
    // Map 3 replaces Cerrado ipê petals with wind-blown wildfire embers.
    for (const p of this.s.petals) p.sprite.setVisible(!this.active);
    if (!this.active) return;
    const n = GRID * GRID;
    this.state = new Uint8Array(n);
    this.burnLeft = new Float32Array(n);
    this.burnable = 0;
    for (let i = 0; i < n; i++) {
      const [cx, cy] = this.center(i);
      if (Math.hypot(cx - HALF_WORLD, cy - HALF_WORLD) < PLAZA_SAFE_R) this.state[i] = SAFE;
      else this.burnable++;
    }
    this.gfx = this.s.add.graphics().setDepth(66);
    this.embers = [];
    this.embersScattered = false;
    const emberPalette = [0xf97316, 0xfb923c, 0xfde047];
    for (let k = 0; k < MAX_EMBERS; k++) {
      const size = k % 3 === 0 ? 1.15 : 0.85;
      const sprite = this.s.add
        .image(0, 0, TEXTURE_KEYS.particleSoft)
        .setDepth(84.5)
        .setTint(emberPalette[k % emberPalette.length])
        .setScale(size * 1.45, size * 0.78)
        .setVisible(false);
      this.embers.push({
        x: 0,
        y: 0,
        speed: randFloat(58, 125),
        size,
        phase: randFloat(0, Math.PI * 2),
        sprite,
      });
    }
    this.wind = WINDS[randInt(0, WINDS.length - 1)];
    this.nextWindAtSec = WIND_PERIOD_SEC;
    this.nextPlaneAtSec = PLANE_FIRST_SEC;
    this.peakBurnShare = 0;

    // One mining camp per district, away from the plaza and the trees.
    for (const d of this.s.mapDef.districts) {
      let x = 0;
      let y = 0;
      for (let attempt = 0; attempt < 40; attempt++) {
        x = randInt(Math.round(d.minNx * WORLD_SIZE) + 120, Math.round(d.maxNx * WORLD_SIZE) - 120);
        y = randInt(Math.round(d.minNy * WORLD_SIZE) + 120, Math.round(d.maxNy * WORLD_SIZE) - 120);
        const farFromPlaza = Math.hypot(x - HALF_WORLD, y - HALF_WORLD) > 560;
        const clearOfTrees = !this.s.buildings.some((b) => Math.hypot(b.x - x, b.y - y) < 150);
        if (farFromPlaza && clearOfTrees) break;
      }
      const enemyId = this.s.enemySys.spawnCamp(x, y);
      this.camps.push({ districtId: d.id, x, y, enemyId, alive: true, igniteInSec: randFloat(12, 18), guardCdSec: 0 });
      this.igniteNear(x, y, 2, 3);
    }
  }

  clear() {
    this.fireImgs.forEach((img) => img.destroy());
    this.ashImgs.forEach((img) => img.destroy());
    this.fireImgs.clear();
    this.ashImgs.clear();
    this.firePool.forEach((img) => img.destroy());
    this.ashPool.forEach((img) => img.destroy());
    this.firePool = [];
    this.ashPool = [];
    this.pools.forEach((p) => {
      p.tile.destroy();
      p.maskGfx.destroy();
    });
    this.pools = [];
    this.props.forEach((p) => p.destroy());
    this.props = [];
    this.gfx?.destroy();
    this.gfx = null;
    for (const e of this.embers) e.sprite.destroy();
    this.embers = [];
    this.embersScattered = false;
    this.camps = [];
    this.burning.clear();
    this.state = new Uint8Array(0);
    this.burnLeft = new Float32Array(0);
    this.tickAcc = 0;
    this.burnAcc = 0;
    this.atmosAcc = 0;
    this.patraoAcc = 0;
    this.planeParts.events.forEach((e) => e.remove(false));
    this.planeParts.objs.forEach((o) => o.destroy());
    this.planeParts = { events: [], objs: [] };
    this.planeBusy = false;
    this.warnedBurn = false;
    this.warnedLow = false;
    this.freedBrigadistas = 0;
  }

  // ---- Grid helpers -------------------------------------------------------------------------

  private center(i: number): [number, number] {
    return [((i % GRID) + 0.5) * CELL, (Math.floor(i / GRID) + 0.5) * CELL];
  }

  private cellAt(x: number, y: number) {
    const gx = Phaser.Math.Clamp(Math.floor(x / CELL), 0, GRID - 1);
    const gy = Phaser.Math.Clamp(Math.floor(y / CELL), 0, GRID - 1);
    return gy * GRID + gx;
  }

  private forEachCellWithin(x: number, y: number, r: number, fn: (i: number) => void) {
    const gx0 = Math.max(0, Math.floor((x - r) / CELL));
    const gx1 = Math.min(GRID - 1, Math.floor((x + r) / CELL));
    const gy0 = Math.max(0, Math.floor((y - r) / CELL));
    const gy1 = Math.min(GRID - 1, Math.floor((y + r) / CELL));
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const i = gy * GRID + gx;
        const [cx, cy] = this.center(i);
        if (Math.hypot(cx - x, cy - y) <= r) fn(i);
      }
    }
  }

  isBurning(x: number, y: number) {
    return this.active && this.state[this.cellAt(x, y)] === BURNING;
  }

  get burnShare() {
    return this.burning.size / Math.max(1, this.burnable);
  }

  private setState(i: number, next: number) {
    const prev = this.state[i];
    if (prev === next) return;
    this.state[i] = next;
    if (prev === BURNING) {
      this.burning.delete(i);
      const img = this.fireImgs.get(i);
      if (img) {
        img.setVisible(false);
        this.firePool.push(img);
        this.fireImgs.delete(i);
      }
    }
    if (prev === ASH) {
      const img = this.ashImgs.get(i);
      if (img) {
        img.setVisible(false);
        this.ashPool.push(img);
        this.ashImgs.delete(i);
      }
    }
    const [cx, cy] = this.center(i);
    if (next === BURNING) {
      this.burning.add(i);
      if (this.s.textures.exists(FIRE_KEY)) {
        const img =
          this.firePool.pop() ??
          this.s.add
            .image(0, 0, FIRE_KEY, 0)
            .setScale((CELL * 1.08) / 256)
            .setDepth(4.2);
        img
          .setPosition(cx + randInt(-8, 8), cy - 14)
          .setFrame(this.flickerFrame)
          .setVisible(true);
        this.fireImgs.set(i, img);
      }
    } else if (next === ASH) {
      if (this.s.textures.exists(ASH_KEY)) {
        const img =
          this.ashPool.pop() ??
          this.s.add
            .image(0, 0, ASH_KEY)
            .setScale((CELL * 1.15) / 128)
            .setDepth(2.7)
            .setAlpha(0.92);
        img.setPosition(cx, cy).setVisible(true);
        this.ashImgs.set(i, img);
      }
    }
  }

  /** Lights a forest cell (not near an open deed, not past the map-wide ceiling). */
  private ignite(i: number) {
    if (this.state[i] !== FOREST) return false;
    if (this.burnShare >= MAX_BURN_SHARE) return false;
    const [cx, cy] = this.center(i);
    for (const h of this.s.hotspots) {
      if (Math.hypot(h.x - cx, h.y - cy) < FIREBREAK_R) return false;
    }
    this.burnLeft[i] = BURN_SEC * randFloat(0.85, 1.15);
    this.setState(i, BURNING);
    return true;
  }

  /** Lights 1..count forest cells within `rCells` cells of a spot. */
  private igniteNear(x: number, y: number, rCells: number, count = 1) {
    let lit = 0;
    for (let attempt = 0; attempt < count * 6 && lit < count; attempt++) {
      const ang = randFloat(0, Math.PI * 2);
      const d = randFloat(0.6, rCells) * CELL;
      if (this.ignite(this.cellAt(x + Math.cos(ang) * d, y + Math.sin(ang) * d))) lit++;
    }
    return lit;
  }

  igniteAt(x: number, y: number) {
    if (!this.active) return false;
    return this.ignite(this.cellAt(x, y));
  }

  /** Puts out every fire within r (scaled by Map 3 Brigadas Florestais law). Returns how many cells were put out. */
  extinguishAround(x: number, y: number, r: number, quiet = false) {
    if (!this.active) return 0;
    const effR = r * this.s.fireExtinguishMult;
    let n = 0;
    this.forEachCellWithin(x, y, effR, (i) => {
      if (this.state[i] === BURNING) {
        this.setState(i, FOREST);
        n++;
      }
    });
    if (n > 0 && !quiet) {
      this.s.fx.spawnFloatingText(x, y - 60, this.s.lang === 'pt' ? 'FOGO APAGADO!' : 'FIRE OUT!', '#7dd3fc', 16);
    }
    return n;
  }

  /** Turns ash back into forest within r. Returns how many cells regrew. */
  private replantAround(x: number, y: number, r: number) {
    let n = 0;
    this.forEachCellWithin(x, y, r, (i) => {
      if (this.state[i] === ASH) {
        this.setState(i, FOREST);
        n++;
      }
    });
    return n;
  }

  // ---- Per-frame update ---------------------------------------------------------------------

  update(dtSec: number) {
    if (!this.active) return;
    const t = this.s.timeSurvivedSec;

    this.tickAcc += dtSec;
    while (this.tickAcc >= TICK_SEC) {
      this.tickAcc -= TICK_SEC;
      this.tick();
    }

    this.flickerMs += dtSec * 1000;
    if (this.flickerMs >= 150) {
      this.flickerMs = 0;
      this.flickerFrame = 1 - this.flickerFrame;
      // Staggered: half the cells flick on each beat, so the fire doesn't pulse in unison.
      this.fireImgs.forEach((img, i) => img.setFrame((this.flickerFrame + (i & 1)) % 2));
    }

    // Standing in fire burns (a steady trickle, no hit-stop or invulnerability).
    if (this.isBurning(this.s.player.x, this.s.player.y) && this.s.shieldSec <= 0) {
      this.burnAcc += PLAYER_BURN_DPS * dtSec;
      if (!this.warnedBurn) {
        this.warnedBurn = true;
        this.s.fx.showBanner(
          this.s.lang === 'pt'
            ? 'O FOGO QUEIMA! Saia das chamas ou apague o foco!'
            : 'FIRE BURNS! Step out or put it out!',
          '🔥',
        );
      }
      if (this.burnAcc >= 3) {
        const dmg = Math.round(this.burnAcc);
        this.burnAcc = 0;
        this.s.playerSys.burnPlayer(dmg, 'Incêndio na floresta', 'Forest fire');
        if (!this.s.running) return;
      }
    } else {
      this.burnAcc = 0;
    }

    this.updateMeter(dtSec);
    if (!this.s.running) return;
    this.updateCamps(dtSec);
    this.updateBossFire(dtSec);

    if (t >= this.nextWindAtSec) {
      this.nextWindAtSec = t + WIND_PERIOD_SEC;
      const others = WINDS.filter((w) => w !== this.wind);
      this.wind = others[randInt(0, others.length - 1)];
      this.s.fx.showBanner(
        this.s.lang === 'pt'
          ? `O VENTO VIROU: o fogo corre para o ${this.wind.pt}!`
          : `THE WIND TURNED: the fire runs ${this.wind.en}!`,
        '🌬️',
      );
    }

    const barao = this.s.enemies.some((e) => e.isBoss && e.bossDef?.isFinalBoss);
    if (!this.planeBusy && t >= this.nextPlaneAtSec && !this.s.reachedSolarpunk100) {
      this.launchSmugglerPlane();
      this.nextPlaneAtSec = t + (barao ? PLANE_GAP_BARAO_SEC : randFloat(PLANE_GAP_MIN_SEC, PLANE_GAP_MAX_SEC));
    } else if (barao) {
      this.nextPlaneAtSec = Math.min(this.nextPlaneAtSec, t + PLANE_GAP_BARAO_SEC);
    }

    this.drawCampBars();
    this.updateEmbers(dtSec);
  }

  /** Biome polish (Map 3): light wind-blown embers using pooled glow sprites, reduced under reduce-shake, culled to worldView. */
  private updateEmbers(dtSec: number) {
    if (this.embers.length === 0) return;
    if (this.s.reachedSolarpunk100) {
      for (const e of this.embers) if (e.sprite.visible) e.sprite.setVisible(false);
      return;
    }
    const view = this.s.cameras.main.worldView;
    if (view.width < 120 || view.height < 120) return;
    const pad = 48;
    const minX = view.x - pad;
    const maxX = view.right + pad;
    const minY = view.y - pad;
    const maxY = view.bottom + pad;
    const vw = maxX - minX;
    const vh = maxY - minY;
    if (!this.embersScattered) {
      this.embersScattered = true;
      for (const e of this.embers) {
        e.x = randFloat(minX, maxX);
        e.y = randFloat(minY, maxY);
      }
    }
    const count = this.s.reduceShake ? REDUCE_SHAKE_EMBERS : MAX_EMBERS;
    const speedScale = this.s.reduceShake ? 0.55 : 1;
    const wx = this.wind.x;
    const wy = this.wind.y;
    const rot = Math.atan2(wy * 85 - 22, wx * 85);
    const t = this.s.timeSurvivedSec;

    for (let i = 0; i < this.embers.length; i++) {
      const e = this.embers[i];
      if (i >= count) {
        if (e.sprite.visible) e.sprite.setVisible(false);
        continue;
      }
      const sway = Math.sin(t * 3.4 + e.phase) * 28;
      const spd = e.speed * speedScale;
      e.x += (wx * spd + (wx === 0 ? sway : 0)) * dtSec;
      e.y += (wy * spd - 22 + (wy === 0 ? sway : 0)) * dtSec;

      // Wrap strictly within the visible camera window using positive modulo so embers always span the full view.
      e.x = minX + ((((e.x - minX) % vw) + vw) % vw);
      e.y = minY + ((((e.y - minY) % vh) + vh) % vh);

      const inView = e.x >= view.x && e.x <= view.right && e.y >= view.y && e.y <= view.bottom;
      if (!inView) {
        if (e.sprite.visible) e.sprite.setVisible(false);
        continue;
      }
      const glow = 0.65 + 0.32 * Math.sin(t * 7 + e.phase);
      e.sprite.setPosition(e.x, e.y).setRotation(rot).setAlpha(glow).setVisible(true);
    }
  }

  private tick() {
    const share = this.burnShare;
    this.peakBurnShare = Math.max(this.peakBurnShare, share);
    const damp =
      share <= SOFT_BURN_SHARE ? 1 : Math.max(0, (MAX_BURN_SHARE - share) / (MAX_BURN_SHARE - SOFT_BURN_SHARE));
    const toAsh: number[] = [];
    const toLight: number[] = [];
    for (const i of this.burning) {
      this.burnLeft[i] -= TICK_SEC;
      if (this.burnLeft[i] <= 0) {
        toAsh.push(i);
        continue;
      }
      if (damp <= 0) continue;
      const gx = i % GRID;
      const gy = Math.floor(i / GRID);
      for (const w of WINDS) {
        const nx = gx + w.x;
        const ny = gy + w.y;
        if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
        const j = ny * GRID + nx;
        if (this.state[j] !== FOREST) continue;
        const windMult = 1 + 0.85 * (w.x * this.wind.x + w.y * this.wind.y);
        if (rand() < SPREAD_P * windMult * damp * this.s.hazardSpeedPactMult * this.s.fireSpreadMult) toLight.push(j);
      }
    }
    toAsh.forEach((i) => this.setState(i, ASH));
    toLight.forEach((j) => this.ignite(j));
  }

  private updateMeter(dtSec: number) {
    if (this.burning.size === 0) return;
    // Overtime (forest already saved): fires still burn, but the meter no longer drains.
    if (this.s.reachedSolarpunk100) return;
    if (this.s.isBossActive()) return;
    let weighted = 0;
    for (const i of this.burning) {
      const [cx, cy] = this.center(i);
      weighted += getDistrictIdForPos(cx, cy, HALF_WORLD) === SACRED_DISTRICT ? 2 : 1;
    }
    const low = this.s.solarpunkPct < LOW_METER_PCT;
    this.s.solarpunkPct = Math.max(
      0,
      this.s.solarpunkPct - weighted * DRAIN_PER_CELL * dtSec * (low ? 0.5 : 1) * this.s.fireDrainMult,
    );
    if (low && !this.warnedLow) {
      this.warnedLow = true;
      this.s.fx.showBanner(
        this.s.lang === 'pt'
          ? 'A FLORESTA ESTÁ CAINDO! Apague focos e desmonte os garimpos!'
          : 'THE FOREST IS FALLING! Put out fires and shut down the camps!',
        '🌲',
      );
      soundEngine.playBossWarning();
    }
    this.atmosAcc += dtSec;
    if (this.atmosAcc >= 1) {
      this.atmosAcc = 0;
      this.s.world.updateAtmosphere(this.s.solarpunkPct);
    }
    if (this.s.solarpunkPct <= 0) {
      this.s.lastDamageSourcePt = 'A floresta caiu (Floresta em pé 0%)';
      this.s.lastDamageSourceEn = 'The forest fell (Forest standing 0%)';
      if (this.s.reviveToken === 'ready' && !this.s.noRevivePact) {
        this.warnedLow = false;
        this.s.openRevivePrompt({
          cause: 'forest',
          titlePt: 'A FLORESTA CAIU!',
          titleEn: 'THE FOREST FELL!',
          reasonPt: 'Floresta em pé chegou a 0% — use seu Reviver para salvar o bioma!',
          reasonEn: 'Standing forest hit 0% — spend your Revive to save the biome!',
          revivesLeft: 1,
        });
        return;
      }
      track('forest_fell', { t: Math.round(this.s.timeSurvivedSec), peak: Math.round(this.peakBurnShare * 100) });
      this.s.beginDefeatSequence(
        {
          titlePt: 'A FLORESTA CAIU!',
          titleEn: 'THE FOREST FELL!',
          reasonPt: 'A floresta em pé chegou a 0%',
          reasonEn: 'Standing forest dropped to 0%',
        },
        this.s.isDaily ? false : this.s.endlessMode,
        false,
      );
    }
  }

  // ---- Camps --------------------------------------------------------------------------------

  private updateCamps(dtSec: number) {
    for (const c of this.camps) {
      if (!c.alive) continue;
      c.igniteInSec -= (dtSec * this.s.hazardSpeedPactMult) / this.s.campIgnitePeriodMult;
      if (c.igniteInSec <= 0) {
        c.igniteInSec = randFloat(CAMP_IGNITE_MIN_SEC, CAMP_IGNITE_MAX_SEC);
        this.igniteNear(c.x, c.y, 4);
      }
      c.guardCdSec -= dtSec;
      if (
        c.guardCdSec <= 0 &&
        this.s.timeSurvivedSec >= CAMP_GUARDS_FROM_SEC &&
        Math.hypot(this.s.player.x - c.x, this.s.player.y - c.y) < CAMP_GUARD_RANGE
      ) {
        c.guardCdSec = CAMP_GUARD_CD_SEC;
        for (let k = 0; k < 2; k++) {
          const ang = (k / 2) * Math.PI * 2;
          this.s.enemySys.spawnEnemy('mercenary', false, { x: c.x + Math.cos(ang) * 90, y: c.y + Math.sin(ang) * 90 });
        }
        this.s.fx.spawnFloatingText(
          c.x,
          c.y - 90,
          this.s.lang === 'pt' ? 'SEGURANÇAS DO GARIMPO!' : 'CAMP GUARDS!',
          '#f87171',
          15,
        );
      }
    }
  }

  private drawCampBars() {
    if (!this.gfx) return;
    this.gfx.clear();
    for (const c of this.camps) {
      if (!c.alive) continue;
      const e = this.s.enemies.find((en) => en.id === c.enemyId);
      if (!e) continue;
      const w = 96;
      const ratio = Math.max(0, e.hp / e.maxHp);
      this.gfx.fillStyle(0x0d261e, 0.85);
      this.gfx.fillRoundedRect(c.x - w / 2 - 2, c.y - 92, w + 4, 11, 4);
      this.gfx.fillStyle(0xf97316, 1);
      this.gfx.fillRoundedRect(c.x - w / 2, c.y - 90, w * ratio, 7, 3);
    }
  }

  /** The camp enemy died: no more fires from it, the workers walk free, the district gets a deed. */
  onCampDestroyed(enemyId: number, x: number, y: number) {
    const c = this.camps.find((k) => k.enemyId === enemyId);
    if (!c || !c.alive) return;
    c.alive = false;
    if (this.s.textures.exists(CAMP_RUIN_KEY)) {
      this.props.push(
        this.s.add
          .image(c.x, c.y, CAMP_RUIN_KEY)
          .setOrigin(0.5, 0.62)
          .setScale(0.78)
          .setDepth(9 + c.y / 400),
      );
    }
    this.extinguishAround(x, y, 260, true);
    this.freeWorkers(x, y);
    this.s.addScore(400);
    this.s.fx.spawnRing(x, y, 260, 0x86efac, 520);
    this.s.fx.safeShake(240, 0.01);
    soundEngine.playLawPassed();
    const d = this.s.mapDef.districtsById[c.districtId];
    const left = this.camps.filter((k) => k.alive).length;
    this.s.fx.showBanner(
      this.s.lang === 'pt'
        ? `GARIMPO DESMONTADO: ${d.name.pt.toUpperCase()}! Sem novos focos aqui (${left} restante${left === 1 ? '' : 's'})`
        : `MINING CAMP SHUT DOWN: ${d.name.en.toUpperCase()}! No new fires here (${left} left)`,
      '⛏️',
    );
    track('camp_down', { district: c.districtId, t: Math.round(this.s.timeSurvivedSec), left });
    this.s.mandate.addSolarpunkProgress(4, x, y, 360, false);
    this.s.mandate.creditDistrictFix(c.districtId, x, y);
  }

  /** Freed workers walk off waving, and one joins as a Brigadista (or leaves gratitude if the squad is full). */
  private freeWorkers(x: number, y: number) {
    if (this.s.textures.exists(WORKER_KEY)) {
      for (let k = 0; k < 3; k++) {
        const ang = -Math.PI / 2 + (k - 1) * 0.7;
        const img = this.s.add
          .image(x + (k - 1) * 30, y + 10, WORKER_KEY)
          .setScale(0.55)
          .setDepth(12 + y / 400);
        this.s.tweens.add({
          targets: img,
          x: x + Math.cos(ang) * 150,
          y: y + Math.sin(ang) * 150,
          alpha: 0,
          duration: 2200,
          delay: k * 120,
          ease: 'Sine.easeIn',
          onComplete: () => img.destroy(),
        });
      }
    }
    if (this.s.allies.length < this.s.maxAllies && this.freedBrigadistas < MAX_FREED_BRIGADISTAS) {
      this.freedBrigadistas++;
      this.s.progression.spawnAlly(BRIGADISTA, x, y);
    } else {
      for (let k = 0; k < 3; k++) this.s.pickupSys.spawnPickup(x + (k - 1) * 24, y + 20, 'gratitude', 5);
    }
  }

  // ---- Deeds --------------------------------------------------------------------------------

  /** Sets the scene for a new deed: a fire front around "apagar foco", ash under "replantar", a dirty river under the dredge. */
  onDeedSpawned(h: HotspotEntity) {
    if (!this.active || !h.def.fireEffect) return;
    switch (h.def.fireEffect) {
      case 'extinguish':
        this.forEachCellWithin(h.x, h.y, 230, (i) => {
          const [cx, cy] = this.center(i);
          if (Math.hypot(cx - h.x, cy - h.y) > 110 && this.state[i] === FOREST && rand() < 0.7) {
            this.burnLeft[i] = BURN_SEC * randFloat(0.85, 1.15);
            this.setState(i, BURNING);
          }
        });
        break;
      case 'replant':
        this.forEachCellWithin(h.x, h.y, 200, (i) => {
          if (this.state[i] === FOREST) this.setState(i, ASH);
        });
        break;
      case 'sink_dredge': {
        const W = 300;
        const H = 190;
        const maskGfx = this.s.make.graphics({}, false);
        maskGfx.fillStyle(0xffffff, 1);
        maskGfx.fillEllipse(h.x, h.y + 6, W, H);
        const key = this.s.textures.exists(POOL_DIRTY_KEY) ? POOL_DIRTY_KEY : '__WHITE';
        const tile = this.s.add.tileSprite(h.x, h.y + 6, W, H, key).setDepth(2.8);
        if (key === '__WHITE') tile.setTint(0x8a8f8c);
        tile.setMask(maskGfx.createGeometryMask());
        // Feathered bank: soft rings of mud and reeds instead of a hard ellipse edge.
        const rim = this.s.add.graphics().setDepth(2.85);
        for (let k = 0; k < 4; k++) {
          rim.lineStyle(10 - k * 2, 0x3f2d1f, 0.22 - k * 0.04);
          rim.strokeEllipse(h.x, h.y + 6, W - k * 6, H - k * 5);
        }
        this.props.push(rim);
        this.pools.push({ hotspotId: h.id, tile, maskGfx });
        // Water doesn't burn.
        this.forEachCellWithin(h.x, h.y, 120, (i) => {
          if (this.state[i] === BURNING || this.state[i] === ASH) this.setState(i, FOREST);
          if (this.state[i] === FOREST) {
            this.state[i] = SAFE;
            this.burnable--;
          }
        });
        break;
      }
      default:
        break;
    }
  }

  onDeedDone(effect: FireDeedEffect, h: { id: number; x: number; y: number }) {
    if (!this.active) return;
    const { x, y } = h;
    switch (effect) {
      case 'extinguish': {
        const n = this.extinguishAround(x, y, 300);
        if (n > 0) this.s.mandate.addSolarpunkProgress(n * 0.12, x, y, 300, false);
        break;
      }
      case 'replant': {
        const n = this.replantAround(x, y, 300);
        if (this.s.textures.exists(SAPLING_KEY)) {
          const tree = this.s.add
            .image(x, y, SAPLING_KEY)
            .setOrigin(0.5, 0.82)
            .setScale(0.05)
            .setDepth(10 + y / 400);
          this.props.push(tree);
          this.s.tweens.add({ targets: tree, scale: 0.42, duration: 520, ease: 'Back.easeOut' });
        }
        if (n > 0) this.s.mandate.addSolarpunkProgress(n * 0.15, x, y, 300, false);
        break;
      }
      case 'free_workers':
        this.freeWorkers(x, y);
        break;
      case 'sink_dredge': {
        const pool = this.pools.find((p) => p.hotspotId === h.id);
        if (pool && this.s.textures.exists(POOL_CLEAN_KEY)) pool.tile.setTexture(POOL_CLEAN_KEY);
        else pool?.tile.setTint(0x38bdf8);
        if (this.s.textures.exists('fire_dredge_raft')) {
          const raft = this.s.add
            .image(x, y + 10, 'fire_dredge_raft')
            .setScale(0.6)
            .setDepth(3.5);
          this.s.tweens.add({
            targets: raft,
            y: y + 40,
            scale: 0.4,
            alpha: 0,
            duration: 1400,
            ease: 'Sine.easeIn',
            onComplete: () => raft.destroy(),
          });
        }
        this.extinguishAround(x, y, 260, true);
        this.s.fx.spawnFloatingText(x, y - 70, this.s.lang === 'pt' ? 'RIO LIMPO!' : 'RIVER CLEAN!', '#7dd3fc', 17);
        break;
      }
      default:
        break;
    }
  }

  /** Final boss down: the task force shuts the remaining camps and the forest starts regrowing. */
  celebrate() {
    if (!this.active) return;
    for (const c of this.camps) {
      if (!c.alive) continue;
      const idx = this.s.enemies.findIndex((e) => e.id === c.enemyId);
      if (idx >= 0) {
        const e = this.s.enemies[idx];
        e.sprite.destroy();
        e.shadow.destroy();
        this.s.enemies.splice(idx, 1);
      }
      c.alive = false;
      if (this.s.textures.exists(CAMP_RUIN_KEY)) {
        this.props.push(
          this.s.add
            .image(c.x, c.y, CAMP_RUIN_KEY)
            .setOrigin(0.5, 0.62)
            .setScale(0.78)
            .setDepth(9 + c.y / 400),
        );
      }
    }
    for (let i = 0; i < this.state.length; i++) {
      if (this.state[i] === BURNING || this.state[i] === ASH) this.setState(i, FOREST);
    }
  }

  // ---- Bosses and planes --------------------------------------------------------------------

  private updateBossFire(dtSec: number) {
    const patrao = this.s.enemies.find((e) => e.isBoss && e.bossDef?.stage === 2);
    if (!patrao) return;
    this.patraoAcc += dtSec;
    if (this.patraoAcc >= PATRAO_IGNITE_SEC) {
      this.patraoAcc = 0;
      this.ignite(this.cellAt(patrao.sprite.x, patrao.sprite.y + 20));
    }
  }

  /** A smuggler plane: a telegraphed line through the player, then a fly-over that drops fire on it. */
  private launchSmugglerPlane() {
    this.planeBusy = true;
    const ang = randFloat(0, Math.PI * 2);
    const px = this.s.player.x;
    const py = this.s.player.y;
    const L = 1100;
    const x1 = px - Math.cos(ang) * L;
    const y1 = py - Math.sin(ang) * L;
    const x2 = px + Math.cos(ang) * L;
    const y2 = py + Math.sin(ang) * L;
    this.s.fx.showBanner(
      this.s.lang === 'pt' ? 'AVIÃO CONTRABANDISTA! Saia da linha vermelha!' : 'SMUGGLER PLANE! Get off the red line!',
      '✈️',
    );
    soundEngine.playAlert('plane');

    const warn = this.s.add.graphics().setDepth(64);
    let warnLeft = PLANE_WARN_MS;
    const warnEvt = this.s.time.addEvent({
      delay: 50,
      repeat: Math.ceil(PLANE_WARN_MS / 50),
      callback: () => {
        warnLeft -= 50;
        warn.clear();
        const a = 0.35 + 0.3 * Math.sin(warnLeft / 60);
        warn.lineStyle(26, 0xef4444, a * 0.35);
        warn.lineBetween(x1, y1, x2, y2);
        warn.lineStyle(3, 0xef4444, a);
        warn.lineBetween(x1, y1, x2, y2);
      },
    });

    const flyEvt = this.s.time.delayedCall(PLANE_WARN_MS, () => {
      warnEvt.remove();
      warn.destroy();
      if (!this.s.running || !this.active) {
        this.planeBusy = false;
        return;
      }
      const right = Math.cos(ang) >= 0;
      const plane: Phaser.GameObjects.Image = this.s.textures.exists(PLANE_KEY)
        ? this.s.add
            .image(x1, y1, PLANE_KEY)
            .setScale(0.9)
            .setDepth(88)
            .setFlipX(!right)
            .setRotation(right ? ang + 0.5 : ang - Math.PI - 0.5)
        : this.s.add.image(x1, y1, '__WHITE').setDisplaySize(80, 40).setTint(0xf5f5f4).setDepth(88).setRotation(ang);
      this.planeParts.objs.push(plane);
      let hit = false;
      let lastCell = -1;
      this.s.tweens.add({
        targets: plane,
        x: x2,
        y: y2,
        duration: PLANE_FLY_MS,
        ease: 'Linear',
        onUpdate: () => {
          if (!this.s.running || this.s.paused) return;
          const c = this.cellAt(plane.x, plane.y);
          if (c !== lastCell) {
            lastCell = c;
            if (rand() < 0.5) this.ignite(c);
          }
          if (!hit && Math.hypot(plane.x - this.s.player.x, plane.y - this.s.player.y) < 70) {
            hit = true;
            this.s.playerSys.damagePlayer(PLANE_HIT, 'Avião Contrabandista', 'Smuggler Plane');
          }
        },
        onComplete: () => {
          plane.destroy();
          this.planeBusy = false;
        },
      });
    });
    this.planeParts = { events: [warnEvt, flyEvt], objs: [warn] };
  }
}
