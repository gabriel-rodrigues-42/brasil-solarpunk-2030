import Phaser from 'phaser';
import { createSeededRng } from '../../../data/dailyCities';
import { soundEngine } from '../../../services/audio';
import { track } from '../../../services/analytics';
import { WORLD_SIZE, HALF_WORLD } from '../shared';
import type { ArenaScene } from '../../scenes/ArenaScene';

/**
 * Map hazards. Only Map 2's flood tide exists for now; maps without a hazard pay nothing.
 *
 * Flood tide (Map 2): every FLOOD_PERIOD_SEC the water rises in the low cells of a grid, after a
 * FLOOD_WARN_SEC telegraph. While it's up, anyone standing in a flooded cell is slowed. The plaza
 * and a few walkway cells always stay dry, and every drainage-garden fix permanently dries the
 * cells around it, so fixing the map's deeds literally shrinks the hazard.
 */
const CELL = 180;
const GRID = Math.ceil(WORLD_SIZE / CELL);
const FLOOD_FIRST_SEC = 45;
const FLOOD_PERIOD_SEC = 60;
const FLOOD_WARN_SEC = 4;
const FLOOD_UP_SEC = 15;
const FLOOD_RISE_SEC = 1.2;
const WET_SHARE = 0.42;
const PLAYER_SLOW = 0.62;
const ENEMY_SLOW = 0.7;
const DRAIN_RADIUS_CELLS = 1;
const WATER_KEY = 'river_flood_water';
const WALKWAY_KEY = 'river_walkway';
/** City blocks are centred on 180 + 360k, so roads run along multiples of 360: one each side of the plaza. */
const WALK_X = HALF_WORLD - 180;
const WALK_Y = HALF_WORLD + 180;
const DRAIN_FIXED_KEY = 'river_drain_fixed';

type Phase = 'dry' | 'warn' | 'up';

interface ShoreEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Outward unit normal pointing from dry land into the flooded cell (for lapping foam motion). */
  nx: number;
  ny: number;
  phase: number;
}

export class HazardSystem {
  private wet: boolean[] = [];
  private shoreEdges: ShoreEdge[] = [];
  private phase: Phase = 'dry';
  private nextAtSec = FLOOD_FIRST_SEC;
  private phaseLeftSec = 0;
  /** 0..1 water level (eases in and out). */
  private level = 0;
  private gfx: Phaser.GameObjects.Graphics | null = null;
  private foamGfx: Phaser.GameObjects.Graphics | null = null;
  private foamDrawn = false;
  private waterTiles: Phaser.GameObjects.Image[] = [];
  private waterShown = false;
  /** Walkways and fixed drain gardens: map dressing that lives for the run. */
  private props: Phaser.GameObjects.Image[] = [];

  readonly s: ArenaScene;

  constructor(s: ArenaScene) {
    this.s = s;
  }

  get active() {
    return this.s.mapDef.hazard === 'flood';
  }

  /** Called at run start, after the city layout is built. */
  reset(seed: number) {
    this.clear();
    this.phase = 'dry';
    this.nextAtSec = FLOOD_FIRST_SEC / this.s.hazardSpeedPactMult;
    this.level = 0;
    if (!this.active) return;

    const rng = createSeededRng(seed ^ 0x5eed);
    this.wet = [];
    for (let gy = 0; gy < GRID; gy++) {
      for (let gx = 0; gx < GRID; gx++) {
        const cx = (gx + 0.5) * CELL;
        const cy = (gy + 0.5) * CELL;
        const nearPlaza = Math.hypot(cx - HALF_WORLD, cy - HALF_WORLD) < CELL * 2.2;
        // Stilt walkways: the two roads beside the plaza stay dry.
        const walkway = Math.abs(cx - WALK_X) < CELL || Math.abs(cy - WALK_Y) < CELL;
        this.wet.push(!nearPlaza && !walkway && rng() < WET_SHARE);
      }
    }
    this.gfx = this.s.add.graphics().setDepth(3);
    this.foamGfx = this.s.add.graphics().setDepth(3.15);
    this.foamDrawn = false;
    this.rebuildShoreEdges();
    this.placeWalkways();
    if (this.s.textures.exists(WATER_KEY)) {
      for (let i = 0; i < this.wet.length; i++) {
        if (!this.wet[i]) continue;
        const gx = i % GRID;
        const gy = Math.floor(i / GRID);
        this.waterTiles.push(
          this.s.add
            .image((gx + 0.5) * CELL, (gy + 0.5) * CELL, WATER_KEY)
            .setDisplaySize(CELL, CELL)
            .setDepth(3)
            .setAlpha(0)
            .setVisible(false)
            .setData('cell', i),
        );
      }
    }
    this.waterShown = false;
  }

  clear() {
    this.gfx?.destroy();
    this.gfx = null;
    this.foamGfx?.destroy();
    this.foamGfx = null;
    this.foamDrawn = false;
    this.waterTiles.forEach((t) => t.destroy());
    this.waterTiles = [];
    this.waterShown = false;
    this.props.forEach((p) => p.destroy());
    this.props = [];
    this.wet = [];
    this.shoreEdges = [];
  }

  /** Precomputes water-to-dry cell boundaries for cheap, view-culled shoreline foam animation. */
  private rebuildShoreEdges() {
    this.shoreEdges = [];
    const isWet = (gx: number, gy: number) =>
      gx >= 0 && gy >= 0 && gx < GRID && gy < GRID && this.wet[gy * GRID + gx] === true;
    for (let gy = 0; gy < GRID; gy++) {
      for (let gx = 0; gx < GRID; gx++) {
        if (!isWet(gx, gy)) continue;
        const x0 = gx * CELL;
        const y0 = gy * CELL;
        const x1 = x0 + CELL;
        const y1 = y0 + CELL;
        const seed = (gx * 17 + gy * 31) * 0.7;
        if (!isWet(gx, gy - 1)) this.shoreEdges.push({ x1: x0, y1: y0, x2: x1, y2: y0, nx: 0, ny: 1, phase: seed });
        if (!isWet(gx, gy + 1))
          this.shoreEdges.push({ x1: x0, y1: y1, x2: x1, y2: y1, nx: 0, ny: -1, phase: seed + 1.4 });
        if (!isWet(gx - 1, gy))
          this.shoreEdges.push({ x1: x0, y1: y0, x2: x0, y2: y1, nx: 1, ny: 0, phase: seed + 2.8 });
        if (!isWet(gx + 1, gy))
          this.shoreEdges.push({ x1: x1, y1: y0, x2: x1, y2: y1, nx: -1, ny: 0, phase: seed + 4.1 });
      }
    }
  }

  /** Called when a Map 2 flood law passes so active timers reflect the new cadence immediately. */
  onFloodLawChanged() {
    if (!this.active) return;
    const maxUp = FLOOD_UP_SEC * this.s.floodDurationMult;
    if (this.phase === 'up' && this.phaseLeftSec > maxUp) {
      this.phaseLeftSec = maxUp;
    } else if (this.phase === 'dry') {
      const rem = this.nextAtSec - this.s.timeSurvivedSec;
      if (rem > FLOOD_WARN_SEC) {
        this.nextAtSec =
          this.s.timeSurvivedSec +
          Math.min(
            rem * this.s.floodPeriodMult,
            (FLOOD_PERIOD_SEC * this.s.floodPeriodMult) / this.s.hazardSpeedPactMult,
          );
      }
    }
  }

  /** Dev/test helper: immediately brings the flood tide up for deterministic verification & screenshots. */
  forceTideUp() {
    if (!this.active) return;
    this.phase = 'up';
    this.phaseLeftSec = FLOOD_UP_SEC * this.s.floodDurationMult;
    this.level = 1;
    this.draw();
  }

  private cellAt(x: number, y: number) {
    const gx = Phaser.Math.Clamp(Math.floor(x / CELL), 0, GRID - 1);
    const gy = Phaser.Math.Clamp(Math.floor(y / CELL), 0, GRID - 1);
    return gy * GRID + gx;
  }

  /** True while the tide is up (Boto Guardião's power window). */
  get tideUp() {
    return this.active && this.level > 0.5;
  }

  isFlooded(x: number, y: number) {
    return this.active && this.level > 0.5 && this.wet[this.cellAt(x, y)] === true;
  }

  /** Movement multiplier at a spot (1 = unaffected). */
  speedMult(x: number, y: number, isPlayer: boolean) {
    const trap = this.s.vote.slowMult(x, y, isPlayer) * (isPlayer ? this.s.bossSig.playerSlow : 1);
    if (!this.isFlooded(x, y)) return trap;
    const playerSlow = PLAYER_SLOW + (1 - PLAYER_SLOW) * this.s.floodSlowResist;
    return trap * (isPlayer ? playerSlow : ENEMY_SLOW);
  }

  /** A drainage fix at (x, y): dry the surrounding cells for the rest of the run. */
  drainAround(x: number, y: number, showGarden = false) {
    if (!this.active) return;
    if (showGarden && this.s.textures.exists(DRAIN_FIXED_KEY)) {
      this.props.push(
        this.s.add
          .image(x, y + 10, DRAIN_FIXED_KEY)
          .setDepth(3.5)
          .setScale(0.9),
      );
    }
    const c = this.cellAt(x, y);
    const gx = c % GRID;
    const gy = Math.floor(c / GRID);
    const radius = DRAIN_RADIUS_CELLS + this.s.floodDrainRadiusBonus;
    let dried = 0;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx < 0 || ny < 0 || nx >= GRID || ny >= GRID) continue;
        const i = ny * GRID + nx;
        if (this.wet[i]) {
          this.wet[i] = false;
          dried++;
        }
      }
    }
    this.waterTiles = this.waterTiles.filter((t) => {
      if (this.wet[t.getData('cell') as number]) return true;
      t.destroy();
      return false;
    });
    if (dried > 0) {
      this.rebuildShoreEdges();
      this.s.fx.spawnFloatingText(
        x,
        y - 60,
        this.s.lang === 'pt' ? 'MARÉ CONTIDA AQUI!' : 'FLOOD HELD BACK HERE!',
        '#7dd3fc',
        15,
      );
    }
  }

  /** Stilt walkways along the two dry avenues (they stay above the tide). */
  private placeWalkways() {
    if (!this.s.textures.exists(WALKWAY_KEY)) return;
    const STEP = 200;
    const clearOfPlaza = (x: number, y: number) => Math.hypot(x - HALF_WORLD, y - HALF_WORLD) > 300;
    for (let p = STEP / 2; p < WORLD_SIZE; p += STEP) {
      if (clearOfPlaza(p, WALK_Y)) {
        this.props.push(this.s.add.image(p, WALK_Y, WALKWAY_KEY).setDepth(2.6).setScale(0.95));
      }
      if (clearOfPlaza(WALK_X, p)) {
        // A real vertical walkway when its art is loaded (the rotated one looked sideways).
        this.props.push(
          this.s.textures.exists('river_walkway_v')
            ? this.s.add.image(WALK_X, p, 'river_walkway_v').setDepth(2.6).setScale(0.95)
            : this.s.add.image(WALK_X, p, WALKWAY_KEY).setDepth(2.6).setScale(0.95).setAngle(90),
        );
      }
    }
  }

  update(dtSec: number) {
    if (!this.active) return;
    const t = this.s.timeSurvivedSec;
    if (this.phase === 'dry' && t >= this.nextAtSec - FLOOD_WARN_SEC) {
      this.phase = 'warn';
      this.phaseLeftSec = FLOOD_WARN_SEC;
      this.s.fx.showBanner(
        this.s.lang === 'pt' ? 'A MARÉ ESTÁ SUBINDO! Suba nas passarelas!' : 'THE TIDE IS RISING! Get on the walkways!',
        '🌊',
      );
      soundEngine.playAlert('tide');
    } else if (this.phase === 'warn') {
      this.phaseLeftSec -= dtSec;
      if (this.phaseLeftSec <= 0) {
        this.phase = 'up';
        this.phaseLeftSec = FLOOD_UP_SEC * this.s.floodDurationMult;
        track('flood', { t: Math.round(t), wet: this.wet.filter(Boolean).length });
      }
    } else if (this.phase === 'up') {
      this.phaseLeftSec -= dtSec;
      if (this.phaseLeftSec <= 0) {
        this.phase = 'dry';
        const dryGap = Math.max(
          15,
          FLOOD_PERIOD_SEC * this.s.floodPeriodMult - FLOOD_UP_SEC * this.s.floodDurationMult,
        );
        this.nextAtSec = t + dryGap / this.s.hazardSpeedPactMult;
      }
    }
    const target = this.phase === 'up' ? 1 : 0;
    const step = (dtSec * this.s.hazardSpeedPactMult) / FLOOD_RISE_SEC;
    this.level = target > this.level ? Math.min(target, this.level + step) : Math.max(target, this.level - step);
    this.draw();
  }

  private draw() {
    if (!this.gfx) return;
    const warnPulse = this.phase === 'warn' ? 0.18 + Math.sin(this.s.timeSurvivedSec * 10) * 0.1 : 0;
    if (this.level <= 0 && warnPulse <= 0) {
      if (this.waterShown) {
        this.gfx.clear();
        for (const w of this.waterTiles) w.setAlpha(0).setVisible(false);
        this.waterShown = false;
      }
      if (this.foamDrawn && this.foamGfx) {
        this.foamGfx.clear();
        this.foamDrawn = false;
      }
      return;
    }
    this.waterShown = true;
    const view = this.s.cameras.main.worldView;
    const minX = view.x - CELL;
    const maxX = view.right + CELL;
    const minY = view.y - CELL;
    const maxY = view.bottom + CELL;
    if (this.waterTiles.length > 0) {
      const shimmer = Math.sin(this.s.timeSurvivedSec * 2.4) * 0.04;
      const alpha = Phaser.Math.Clamp(Math.max(this.level * 0.95 + shimmer, warnPulse), 0, 1);
      for (const w of this.waterTiles) {
        const vis = w.x >= minX && w.x <= maxX && w.y >= minY && w.y <= maxY;
        if (w.visible !== vis) w.setVisible(vis);
        if (vis) w.setAlpha(alpha);
      }
      this.drawShorelineFoam(view, alpha);
      return;
    }
    this.gfx.clear();
    // No water art yet: a translucent river-teal fill with a ripple line on each flooded cell.
    for (let i = 0; i < this.wet.length; i++) {
      if (!this.wet[i]) continue;
      const x = (i % GRID) * CELL;
      const y = Math.floor(i / GRID) * CELL;
      if (this.level > 0) {
        this.gfx.fillStyle(0x2c8a8a, 0.42 * this.level);
        this.gfx.fillRect(x, y, CELL, CELL);
      }
      this.gfx.lineStyle(3, 0x7dd3fc, Math.max(0.5 * this.level, warnPulse * 2));
      const ry = y + CELL * 0.5 + Math.sin(this.s.timeSurvivedSec * 2 + i) * 18;
      this.gfx.lineBetween(x + 16, ry, x + CELL - 16, ry);
    }
    this.drawShorelineFoam(view, Math.max(this.level, warnPulse * 1.4));
  }

  /** Biome polish (Map 2): animated lapping foam along visible wet-to-dry water edges (single Graphics, view-culled). */
  private drawShorelineFoam(view: Phaser.Geom.Rectangle, intensity: number) {
    const fg = this.foamGfx;
    if (!fg || this.shoreEdges.length === 0) return;
    fg.clear();
    this.foamDrawn = true;
    const t = this.s.timeSurvivedSec;
    const amp = this.s.reduceShake ? 2 : 5;
    const speed = this.s.reduceShake ? 1.8 : 3.2;
    const pad = 40;
    const vx0 = view.x - pad;
    const vx1 = view.right + pad;
    const vy0 = view.y - pad;
    const vy1 = view.bottom + pad;
    const outerAlpha = Math.min(0.62, intensity * 0.6);
    const innerAlpha = Math.min(0.88, intensity * 0.85);

    for (let i = 0; i < this.shoreEdges.length; i++) {
      const e = this.shoreEdges[i];
      if (
        (e.x1 < vx0 && e.x2 < vx0) ||
        (e.x1 > vx1 && e.x2 > vx1) ||
        (e.y1 < vy0 && e.y2 < vy0) ||
        (e.y1 > vy1 && e.y2 > vy1)
      ) {
        continue;
      }
      const wave = Math.sin(t * speed + e.phase) * amp;
      const ox = e.nx * (6 + wave);
      const oy = e.ny * (6 + wave);
      // Soft turquoise surf band
      fg.lineStyle(7, 0x7dd3fc, outerAlpha);
      fg.lineBetween(e.x1 + ox, e.y1 + oy, e.x2 + ox, e.y2 + oy);
      // Crisp white foamy crest broken into 3 scalloped streaks per cell edge
      fg.lineStyle(3.2, 0xf0f9ff, innerAlpha);
      const mx1 = e.x1 + (e.x2 - e.x1) * 0.28;
      const my1 = e.y1 + (e.y2 - e.y1) * 0.28;
      const mx2 = e.x1 + (e.x2 - e.x1) * 0.42;
      const my2 = e.y1 + (e.y2 - e.y1) * 0.42;
      const mx3 = e.x1 + (e.x2 - e.x1) * 0.68;
      const my3 = e.y1 + (e.y2 - e.y1) * 0.68;
      const mx4 = e.x1 + (e.x2 - e.x1) * 0.82;
      const my4 = e.y1 + (e.y2 - e.y1) * 0.82;
      const ox2 = e.nx * (4 + wave * 1.15);
      const oy2 = e.ny * (4 + wave * 1.15);
      fg.lineBetween(e.x1 + (e.x2 - e.x1) * 0.06 + ox2, e.y1 + (e.y2 - e.y1) * 0.06 + oy2, mx1 + ox2, my1 + oy2);
      fg.lineBetween(mx2 + ox2, my2 + oy2, mx3 + ox2, my3 + oy2);
      fg.lineBetween(mx4 + ox2, my4 + oy2, e.x1 + (e.x2 - e.x1) * 0.95 + ox2, e.y1 + (e.y2 - e.y1) * 0.95 + oy2);
    }
  }
}
