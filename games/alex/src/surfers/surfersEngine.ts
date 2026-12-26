import type { SoundKind } from '../audio';
import { getSurfersMap } from './maps';
import type {
  ItemKind,
  Lane,
  SurfersCallout,
  SurfersItem,
  SurfersMapConfig,
  SurfersMapId,
  SurfersObstacle,
  SurfersParticle,
  SurfersProjectile,
  SurfersSummary,
} from './types';

export const LANE_WIDTH = 2.65;
export const GRAVITY = 40;
export const BASE_JUMP_VEL = 14.2;
export const SUPER_JUMP_VEL = 18.2;
export const TRAIN_HEIGHT = 2.45;
export const MAX_AMMO = 9;
export const PROJECTILE_SPEED = 52;

export interface SurfersCallbacks {
  sfx?: (kind: SoundKind) => void;
  vibrate?: (pattern: number | number[]) => void;
  onFinish?: (summary: SurfersSummary) => void;
}

function createRng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class SurfersRun {
  readonly map: SurfersMapConfig;
  readonly mapId: SurfersMapId;
  private rng: () => number;
  private nextId = 1;
  private cb: SurfersCallbacks;
  private prevBest: number;

  // Player state
  lane: Lane = 0;
  x = 0;
  y = 0;
  vy = 0;
  grounded = true;
  groundY = 0;
  coyoteTimer = 0;
  rollTimer = 0;
  bankAngle = 0;
  throwAnim = 0;
  hurtFlash = 0;
  invulnTimer = 0;
  cameraShake = 0;
  hitStop = 0;
  hadInput = false;

  // Stumble & 3D Boss Chaser (Subway Surfers 2-hit forgiveness!)
  chaserTimer = 4.2; // Boss visibly chases on launch, then falls back until a stumble!
  stumbled = false; // True only while boss is actively closing in from a stumble

  // Run progress & economy
  speed: number;
  distance = 0;
  score = 0;
  yarn = 0;
  ammo: number;
  smashed = 0;
  smashCombo = 0;
  smashComboTimer = 0;
  maxCombo = 0;
  goalAnnounced = false;
  time = 0;
  paused = false;
  over = false;
  summary: SurfersSummary | null = null;

  // Active track accessories
  magnetTimer = 0;
  magnetMax = 8;
  boardTimer = 0;
  boardMax = 14;
  springTimer = 0;
  springMax = 9;

  // World entities
  obstacles: SurfersObstacle[] = [];
  items: SurfersItem[] = [];
  projectiles: SurfersProjectile[] = [];
  particles: SurfersParticle[] = [];
  callout: SurfersCallout | null = null;

  // Spawner cursor (distance in -z ahead of Alex)
  // Safe 2.5s opening runway (-48m) so players feel the lanes before first obstacle!
  private nextWaveZ = -48;
  private waveCount = 0;

  // 160ms Universal Input Buffers
  private jumpBuffer = 0;
  private rollBuffer = 0;
  private laneBuffer: { dir: -1 | 1; ttl: number } | null = null;

  constructor(
    mapId: SurfersMapId,
    upgrades: readonly [number, number, number] = [0, 0, 0],
    prevBest = 0,
    cb: SurfersCallbacks = {},
    seed = Date.now(),
  ) {
    this.mapId = mapId;
    this.map = getSurfersMap(mapId);
    this.prevBest = prevBest;
    this.cb = cb;
    this.rng = createRng(seed);
    this.speed = this.map.baseSpeed;
    this.magnetMax = 8 + upgrades[0] * 3;
    this.springMax = 9 + upgrades[0] * 2;
    this.boardMax = 14 + upgrades[1] * 4;
    this.ammo = Math.min(MAX_AMMO, 3 + upgrades[2]);

    this.spawnOpeningStretch();
    while (this.nextWaveZ > -142) {
      this.spawnWave(this.nextWaveZ);
    }
  }

  get multiplier(): number {
    let m = 1;
    if (this.springTimer > 0) m += 1;
    if (this.smashCombo >= 2) m += Math.min(3, this.smashCombo - 1);
    return m;
  }

  get hasBarricadeAhead(): boolean {
    return this.obstacles.some(
      (o) =>
        !o.smashed &&
        (o.kind === 'barricade' || o.kind === 'low') &&
        o.lane === this.lane &&
        o.z < -1.5 &&
        o.z > -42,
    );
  }

  private emitCallout(text: string, color = '#ffe066', ttl = 1.45) {
    this.callout = { id: this.nextId++, text, color, ttl };
  }

  private spawnBurst(x: number, y: number, z: number, color: string, count = 10, spread = 5.5) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + this.rng() * 0.5;
      const spd = spread * (0.45 + this.rng() * 0.65);
      this.particles.push({
        id: this.nextId++,
        x,
        y,
        z,
        vx: Math.cos(a) * spd,
        vy: 2.5 + this.rng() * 5.2,
        vz: Math.sin(a) * spd + this.speed * 0.18,
        color,
        size: 0.16 + this.rng() * 0.2,
        life: 0.42 + this.rng() * 0.26,
        maxLife: 0.68,
      });
    }
    if (this.particles.length > 64) {
      this.particles.splice(0, this.particles.length - 64);
    }
  }

  private tryLaneShift(dir: -1 | 1, fromBuffer = false): boolean {
    if (this.over || this.paused) return false;
    const target = (this.lane + dir) as number;
    if (target < -1 || target > 1) return false;
    const nextLane = target as Lane;

    if (this.isSideBlocked(nextLane)) {
      if (!fromBuffer) {
        // Check if we're close to clearing the train edge -> buffer for 160ms; otherwise stumble!
        const nearEdge = this.isNearTrainEdge(nextLane);
        if (nearEdge) {
          this.laneBuffer = { dir, ttl: 0.16 };
        } else {
          this.bankAngle = dir * 0.36;
          this.triggerStumble();
        }
      }
      return false;
    }

    this.lane = nextLane;
    this.laneBuffer = null;
    this.bankAngle = dir * 0.42;
    this.cb.sfx?.('switch');
    this.cb.vibrate?.(6);
    if (this.grounded) {
      this.spawnBurst(this.x, this.y + 0.12, 0.2, '#f5e4c3', 4, 2.4);
    }
    return true;
  }

  moveLeft(): boolean {
    this.hadInput = true;
    return this.tryLaneShift(-1);
  }

  moveRight(): boolean {
    this.hadInput = true;
    return this.tryLaneShift(1);
  }

  jump(): boolean {
    this.hadInput = true;
    if (this.over || this.paused) return false;
    if (this.grounded || this.coyoteTimer > 0) {
      this.executeJump();
      return true;
    }
    this.jumpBuffer = 0.16;
    return false;
  }

  private executeJump() {
    this.rollTimer = 0;
    this.rollBuffer = 0;
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.vy = this.springTimer > 0 ? SUPER_JUMP_VEL : BASE_JUMP_VEL;
    this.cb.sfx?.('dash');
    this.cb.vibrate?.(10);
    this.spawnBurst(this.x, this.y + 0.1, 0.15, '#fff3cf', 5, 2.8);
  }

  roll(): boolean {
    this.hadInput = true;
    if (this.over || this.paused) return false;
    if (!this.grounded && this.y > this.groundY + 0.05) {
      // Snappy Subway Surfers fast-fall slam!
      this.vy = Math.min(this.vy, -26);
      this.rollBuffer = 0.16;
    }
    this.rollTimer = 0.66;
    this.cb.sfx?.('switch');
    this.cb.vibrate?.(8);
    return true;
  }

  throwItem(): boolean {
    this.hadInput = true;
    if (this.over || this.paused) return false;
    if (this.ammo <= 0) {
      this.cb.sfx?.('hazard');
      this.emitCallout('Sem carimbos! Pegue na pista!', '#ff9d76', 1.0);
      return false;
    }
    this.ammo--;
    this.throwAnim = 0.28;
    this.projectiles.push({
      id: this.nextId++,
      lane: this.lane,
      x: this.x,
      y: this.y + 0.9,
      z: -0.65,
      spin: 0,
      life: 1.5,
    });
    this.cb.sfx?.('dash');
    this.cb.vibrate?.(14);
    return true;
  }

  private isSideBlocked(targetLane: Lane): boolean {
    for (const o of this.obstacles) {
      if (o.smashed || o.kind !== 'train' || o.lane !== targetLane) continue;
      const half = o.length * 0.5;
      if (Math.abs(o.z) < half - 0.3 && this.y < o.height - 0.55) {
        return true;
      }
    }
    return false;
  }

  private isNearTrainEdge(targetLane: Lane): boolean {
    for (const o of this.obstacles) {
      if (o.smashed || o.kind !== 'train' || o.lane !== targetLane) continue;
      const half = o.length * 0.5;
      if (Math.abs(o.z) < half - 0.3 && this.y < o.height - 0.55) {
        // Near front or rear 3.2m of train -> buffer instead of punishing!
        return half - Math.abs(o.z) < 3.4;
      }
    }
    return false;
  }

  private addItem(kind: ItemKind, lane: Lane, z: number, y = 0.85) {
    this.items.push({
      id: this.nextId++,
      kind,
      lane,
      x: lane * LANE_WIDTH,
      y,
      z,
    });
  }

  private addYarnLine(lane: Lane, startZ: number, count: number, spacing = 2.4, y = 0.85, arc = false) {
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      const itemY = arc ? y + Math.sin(t * Math.PI) * 1.9 : y;
      this.addItem('yarn', lane, startZ - i * spacing, itemY);
    }
  }

  private addYarnCurve(fromLane: Lane, toLane: Lane, startZ: number, count = 5, spacing = 2.35) {
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 1;
      const x = (fromLane + (toLane - fromLane) * t) * LANE_WIDTH;
      this.items.push({
        id: this.nextId++,
        kind: 'yarn',
        lane: t < 0.5 ? fromLane : toLane,
        x,
        y: 0.85,
        z: startZ - i * spacing,
      });
    }
  }

  private spawnOpeningStretch() {
    // 2.5s safe warm-up stretch with guided yarn S-curve & ammo pickup!
    this.addYarnLine(0, -11, 4, 2.4, 0.85, false);
    this.addYarnCurve(0, 1, -22, 4, 2.3);
    this.addItem('ammo', 0, -34, 0.95);
    this.addYarnLine(0, -37, 3, 2.3, 0.85, false);
  }

  private pickLane(exclude?: Lane): Lane {
    const lanes: Lane[] = [-1, 0, 1];
    const pool = exclude === undefined ? lanes : lanes.filter((l) => l !== exclude);
    return pool[Math.floor(this.rng() * pool.length)];
  }

  private spawnWave(zStart: number) {
    this.waveCount++;
    const roll = this.rng();

    let pattern: number;
    if (this.waveCount === 1) pattern = 0; // Center barricade showcase (easy throw!)
    else if (this.waveCount === 2) pattern = 1; // Train with boarding ramp + roof yarn trail
    else if (this.waveCount === 3) pattern = 2; // Overhead arch + low jump hurdle
    else if (this.waveCount === 4) pattern = 3; // Track accessory showcase (Hoverboard / Magnet / Spring)
    else if (this.waveCount === 5) pattern = 6; // Oncoming MOVING train showcase!
    else pattern = Math.floor(roll * 7);

    let waveLen = 22;

    if (pattern === 0) {
      // Barricade Blitz: 1-2 breakable barricades + ammo right ahead!
      const bLane = this.waveCount === 1 ? (0 as Lane) : this.pickLane();
      const b2Lane = this.pickLane(bLane);
      this.obstacles.push({
        id: this.nextId++,
        kind: 'barricade',
        lane: bLane,
        z: zStart - 6,
        length: 1.4,
        height: 1.75,
        bottomY: 0,
      });
      if (this.waveCount > 1) {
        this.obstacles.push({
          id: this.nextId++,
          kind: 'barricade',
          lane: b2Lane,
          z: zStart - 6,
          length: 1.4,
          height: 1.75,
          bottomY: 0,
        });
      }
      this.addItem('ammo', bLane, zStart + 4.5, 0.95);
      const safeLane = ([-1, 0, 1] as Lane[]).find((l) => l !== bLane && l !== b2Lane) ?? this.pickLane(bLane);
      this.addYarnCurve(bLane, safeLane, zStart - 1, 4, 2.3);
      waveLen = 22;
    } else if (pattern === 1) {
      // Subway Surfers Classic: Train/Bus with boarding ramp + roof yarn trail
      const rampLane = this.pickLane();
      const otherLane = this.pickLane(rampLane);
      this.obstacles.push({
        id: this.nextId++,
        kind: 'train',
        lane: rampLane,
        z: zStart - 9,
        length: 12.5,
        height: TRAIN_HEIGHT,
        bottomY: 0,
        hasRamp: true,
        rampLength: 4.8,
        colorVariant: this.waveCount % 3,
      });
      this.addYarnLine(rampLane, zStart - 3.5, 5, 2.3, TRAIN_HEIGHT + 0.85, false);
      const isBar = this.rng() > 0.45;
      this.obstacles.push({
        id: this.nextId++,
        kind: isBar ? 'barricade' : 'train',
        lane: otherLane,
        z: zStart - 8,
        length: isBar ? 1.4 : 11,
        height: isBar ? 1.75 : TRAIN_HEIGHT,
        bottomY: 0,
        colorVariant: (this.waveCount + 1) % 3,
      });
      waveLen = 26;
    } else if (pattern === 2) {
      // Overhead roll sign + low jump hurdle + guided yarn trail
      const overLane = this.pickLane();
      const lowLane = this.pickLane(overLane);
      this.obstacles.push({
        id: this.nextId++,
        kind: 'overhead',
        lane: overLane,
        z: zStart - 5,
        length: 1.2,
        height: 3.1,
        bottomY: 1.22,
      });
      this.addYarnLine(overLane, zStart - 2, 4, 2.2, 0.65, false);
      this.obstacles.push({
        id: this.nextId++,
        kind: 'low',
        lane: lowLane,
        z: zStart - 5,
        length: 1.0,
        height: 1.05,
        bottomY: 0,
      });
      this.addYarnLine(lowLane, zStart - 1.5, 5, 1.9, 0.9, true);
      waveLen = 20;
    } else if (pattern === 3) {
      // Track Accessory Power-up Lane (Hoverboard, Magnet, or Super Spring)
      const powerKinds: ItemKind[] = ['board', 'magnet', 'spring'];
      const chosen = powerKinds[(this.waveCount + Math.floor(this.rng() * 3)) % powerKinds.length];
      const pLane = this.pickLane();
      const trainLane = this.pickLane(pLane);
      this.addItem(chosen, pLane, zStart - 4, 1.05);
      this.addYarnLine(pLane, zStart - 8, 4, 2.2, 0.85, false);
      this.obstacles.push({
        id: this.nextId++,
        kind: 'train',
        lane: trainLane,
        z: zStart - 8,
        length: 12,
        height: TRAIN_HEIGHT,
        bottomY: 0,
        hasRamp: false,
        colorVariant: this.waveCount % 3,
      });
      waveLen = 24;
    } else if (pattern === 4) {
      // Double Trains + Center Barricade Canyon
      const center: Lane = 0;
      for (const side of [-1, 1] as Lane[]) {
        this.obstacles.push({
          id: this.nextId++,
          kind: 'train',
          lane: side,
          z: zStart - 9,
          length: 12,
          height: TRAIN_HEIGHT,
          bottomY: 0,
          hasRamp: side === -1,
          rampLength: 4.6,
          colorVariant: side === -1 ? 0 : 2,
        });
      }
      this.addItem('ammo', center, zStart + 3.5, 0.95);
      this.obstacles.push({
        id: this.nextId++,
        kind: 'barricade',
        lane: center,
        z: zStart - 8,
        length: 1.4,
        height: 1.75,
        bottomY: 0,
      });
      this.addYarnLine(center, zStart - 11.5, 3, 2.2, 0.85, false);
      waveLen = 26;
    } else if (pattern === 5) {
      // Slalom Mix: staggered across 3 lanes with S-curve yarn trail
      const lanes: Lane[] = [-1, 0, 1];
      const shift = Math.floor(this.rng() * 3);
      const l0 = lanes[shift % 3];
      const l1 = lanes[(shift + 1) % 3];
      const l2 = lanes[(shift + 2) % 3];
      this.obstacles.push({
        id: this.nextId++,
        kind: 'low',
        lane: l0,
        z: zStart - 3,
        length: 1.0,
        height: 1.05,
        bottomY: 0,
      });
      this.obstacles.push({
        id: this.nextId++,
        kind: 'barricade',
        lane: l1,
        z: zStart - 9,
        length: 1.4,
        height: 1.75,
        bottomY: 0,
      });
      this.obstacles.push({
        id: this.nextId++,
        kind: 'overhead',
        lane: l2,
        z: zStart - 14,
        length: 1.2,
        height: 3.1,
        bottomY: 1.22,
      });
      this.addYarnCurve(l0, l2, zStart - 2, 5, 2.3);
      if (this.rng() > 0.4) {
        this.addItem('ammo', l1, zStart - 2, 0.95);
      }
      waveLen = 24;
    } else {
      // Pattern 6: ONCOMING MOVING EXPRESS TRAIN / BUS with blinking headlights!
      const moveLane = this.pickLane();
      const safeLane = this.pickLane(moveLane);
      const extraSpd = 9.5 + this.rng() * 4.5;
      // Spawn slightly further back so its extra speed reaches Alex at a readable distance
      this.obstacles.push({
        id: this.nextId++,
        kind: 'train',
        lane: moveLane,
        z: zStart - 22,
        length: 12.5,
        height: TRAIN_HEIGHT,
        bottomY: 0,
        movingSpeed: extraSpd,
        colorVariant: 1,
      });
      this.addYarnCurve(moveLane, safeLane, zStart - 2, 5, 2.35);
      this.addItem('ammo', safeLane, zStart - 13, 0.95);
      waveLen = 25;
    }

    const speedGap = Math.max(0, (this.speed - this.map.baseSpeed) * 0.42);
    this.nextWaveZ = zStart - waveLen - speedGap;
  }

  private computeSupportHeight(px: number): number {
    let support = 0;
    for (const o of this.obstacles) {
      if (o.smashed || o.kind !== 'train') continue;
      const ox = o.lane * LANE_WIDTH;
      if (Math.abs(px - ox) > 1.28) continue;
      const half = o.length * 0.5;
      const frontZ = o.z + half;
      const backZ = o.z - half;
      if (0 <= frontZ + 0.35 && 0 >= backZ - 0.35) {
        if (this.y >= o.height - 0.68) {
          support = Math.max(support, o.height);
        }
      } else if (o.hasRamp && o.rampLength) {
        const rampStartZ = frontZ + o.rampLength;
        if (0 <= rampStartZ + 0.35 && 0 >= frontZ - 0.35) {
          const progress = Math.max(0, Math.min(1, (rampStartZ - 0) / o.rampLength));
          support = Math.max(support, progress * o.height);
        }
      }
    }
    return support;
  }

  private triggerStumble(clippedObstacle?: SurfersObstacle) {
    if (this.invulnTimer > 0) return;

    if (this.boardTimer > 0) {
      this.handleCrash();
      return;
    }

    // Second stumble while Boss is actively breathing down Alex's neck -> Caught!
    if (this.stumbled && this.chaserTimer > 0) {
      this.handleCrash(true);
      return;
    }

    // First stumble forgiveness: Alex staggers, Boss rushes right up behind!
    this.stumbled = true;
    this.chaserTimer = 6.0;
    this.invulnTimer = 0.9;
    this.hurtFlash = 0.34;
    this.cameraShake = Math.max(this.cameraShake, 0.44);
    this.cb.sfx?.('hit');
    this.cb.vibrate?.([20, 24, 20]);
    this.emitCallout(`QUASE! ${this.map.bossName.toUpperCase()} COLOU!`, '#ff9466', 1.7);
    this.spawnBurst(this.x, this.y + 0.6, 0, '#ffaa66', 10, 5.2);

    if (clippedObstacle) {
      clippedObstacle.smashed = true;
    }
  }

  private handleCrash(caughtByBoss = false) {
    if (this.invulnTimer > 0) return;

    // Ironing-board Hoverboard absorbs 1 lethal crash!
    if (this.boardTimer > 0) {
      this.boardTimer = 0;
      this.stumbled = false;
      this.chaserTimer = 0;
      this.invulnTimer = 1.65;
      this.hurtFlash = 0.3;
      this.cameraShake = 0.62;
      this.hitStop = 0.04;
      this.cb.sfx?.('shatter');
      this.cb.vibrate?.([28, 30, 42]);
      this.emitCallout('TÁBUA SALVOU!', '#57f2ff', 1.6);
      this.spawnBurst(this.x, this.y + 0.7, 0, '#57f2ff', 16, 7.5);
      for (const o of this.obstacles) {
        if (!o.smashed && o.z < 5 && o.z > -20) {
          o.smashed = true;
          this.spawnBurst(o.lane * LANE_WIDTH, 1.1, o.z, this.map.barricadeAccent, 8, 6);
        }
      }
      return;
    }

    // Fatal crash / Caught by Boss -> Game Over
    this.over = true;
    this.chaserTimer = 6.0;
    this.hurtFlash = 0.6;
    this.cameraShake = 0.75;
    this.cb.sfx?.('ouch');
    this.cb.vibrate?.([40, 40, 60]);
    if (caughtByBoss) {
      this.emitCallout(`${this.map.bossName.toUpperCase()} TE PEGOU!`, '#ff5c5c', 1.6);
    }
    this.spawnBurst(this.x, this.y + 0.9, 0, '#ff785a', 18, 7);

    const finalScore = Math.floor(this.score);
    const finalDist = Math.floor(this.distance);
    this.summary = {
      mapId: this.mapId,
      score: finalScore,
      distance: finalDist,
      yarn: this.yarn,
      smashed: this.smashed,
      maxCombo: this.maxCombo,
      newRecord: finalScore > this.prevBest,
      goalReached: finalDist >= this.map.goalDist,
    };
    this.cb.onFinish?.(this.summary);
  }

  tick(rawDt: number) {
    if (this.paused || this.over) return;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    if (dt <= 0) return;

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      return;
    }

    this.time += dt;

    // Smooth speed ramp based on distance
    const ramp = Math.min(1, this.distance / 1400);
    this.speed = this.map.baseSpeed + (this.map.maxSpeed - this.map.baseSpeed) * ramp;

    const dz = this.speed * dt;
    this.distance += dz * 0.45;
    this.score += dz * 0.95 * this.multiplier;

    if (!this.goalAnnounced && this.distance >= this.map.goalDist) {
      this.goalAnnounced = true;
      this.yarn += 5;
      this.score += 300;
      this.cb.sfx?.('win');
      this.emitCallout(`META ${this.map.goalDist}m BATIDA! +5 🧶`, '#ffe066', 2.0);
    }

    // Timers
    if (this.rollTimer > 0) this.rollTimer = Math.max(0, this.rollTimer - dt);
    if (this.throwAnim > 0) this.throwAnim = Math.max(0, this.throwAnim - dt);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.1);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.boardTimer > 0) this.boardTimer = Math.max(0, this.boardTimer - dt);
    if (this.springTimer > 0) this.springTimer = Math.max(0, this.springTimer - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.rollBuffer > 0) this.rollBuffer = Math.max(0, this.rollBuffer - dt);
    if (this.chaserTimer > 0) {
      this.chaserTimer = Math.max(0, this.chaserTimer - dt);
      if (this.chaserTimer === 0) this.stumbled = false;
    }
    if (this.smashComboTimer > 0) {
      this.smashComboTimer -= dt;
      if (this.smashComboTimer <= 0) this.smashCombo = 0;
    }
    if (this.callout) {
      this.callout.ttl -= dt;
      if (this.callout.ttl <= 0) this.callout = null;
    }

    // Consume buffered lane change as soon as train edge clears!
    if (this.laneBuffer) {
      this.laneBuffer.ttl -= dt;
      if (this.tryLaneShift(this.laneBuffer.dir, true)) {
        this.laneBuffer = null;
      } else if (this.laneBuffer.ttl <= 0) {
        this.laneBuffer = null;
      }
    }

    // Snappy ~110ms horizontal lane spring-lerp
    const targetX = this.lane * LANE_WIDTH;
    this.x += (targetX - this.x) * Math.min(1, dt * 26);
    this.bankAngle += (0 - this.bankAngle) * Math.min(1, dt * 13);

    // Advance obstacles (moving trains move faster toward Alex!) & items
    for (const o of this.obstacles) {
      const extra = o.movingSpeed ? o.movingSpeed * dt : 0;
      o.z += dz + extra;
    }
    for (const it of this.items) it.z += dz;
    this.nextWaveZ += dz;

    while (this.nextWaveZ > -142) {
      this.spawnWave(this.nextWaveZ);
    }

    // Support height (ground or train roof / ramp)
    const supportY = this.computeSupportHeight(this.x);
    this.groundY = supportY;

    // Vertical physics
    const wasAirborne = !this.grounded;
    if (this.y > supportY + 0.01 || this.vy > 0) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= supportY) {
        this.y = supportY;
        this.vy = 0;
        this.grounded = true;
        if (wasAirborne) {
          this.spawnBurst(this.x, this.y + 0.08, 0.1, '#f3e3be', 6, 3.2);
          if (this.rollBuffer > 0) {
            this.rollTimer = 0.66;
            this.rollBuffer = 0;
          }
        }
      } else {
        if (this.grounded) {
          this.coyoteTimer = 0.13;
        }
        this.grounded = false;
      }
    } else {
      this.y = supportY;
      this.vy = 0;
      this.grounded = true;
      this.coyoteTimer = 0.13;
    }
    if (!this.grounded && this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    if (this.jumpBuffer > 0 && (this.grounded || this.coyoteTimer > 0)) {
      this.executeJump();
    }

    // Update projectiles & smash barricades / low hurdles with juicy hitstop!
    for (const p of this.projectiles) {
      p.z -= PROJECTILE_SPEED * dt;
      p.spin += dt * 18;
      p.life -= dt;
      for (const o of this.obstacles) {
        if (o.smashed) continue;
        if (o.kind !== 'barricade' && o.kind !== 'low') continue;
        const ox = o.lane * LANE_WIDTH;
        const hitZ = Math.abs(p.z - o.z) < o.length * 0.5 + 1.45;
        const hitX = Math.abs(p.x - ox) < 1.65;
        if (hitZ && hitX) {
          o.smashed = true;
          p.life = 0;
          this.smashed++;
          this.smashCombo++;
          this.smashComboTimer = 4.4;
          if (this.smashCombo > this.maxCombo) this.maxCombo = this.smashCombo;
          const yarnDrop = o.kind === 'barricade' ? 2 : 1;
          this.yarn += yarnDrop;
          const pts = (o.kind === 'barricade' ? 120 : 75) * this.multiplier;
          this.score += pts;
          this.cameraShake = Math.max(this.cameraShake, 0.42);
          this.hitStop = 0.036;
          this.cb.sfx?.(this.smashCombo >= 2 ? 'combo' : 'shatter');
          this.cb.vibrate?.(22);
          this.spawnBurst(ox, 1.0, o.z, this.map.barricadeColor, 14, 7.2);
          this.spawnBurst(ox, 1.3, o.z, '#ffcf4d', 6, 4.8);
          this.emitCallout(
            this.smashCombo >= 2 ? `COMBO ×${this.smashCombo}! +${yarnDrop} 🧶` : `BARRICADA QUEBRADA! +${yarnDrop} 🧶`,
            '#ffdf66',
            1.35,
          );
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.z > -120);

    // Update collectibles (with Magnet attraction!)
    const playerCenterY = this.y + (this.rollTimer > 0 ? 0.45 : 0.85);
    for (const it of this.items) {
      if (it.collected) continue;
      if (this.magnetTimer > 0 && it.kind === 'yarn' && it.z > -22 && it.z < 4) {
        it.magnetized = true;
      }
      if (it.magnetized) {
        const pull = Math.min(1, dt * 15);
        it.x += (this.x - it.x) * pull;
        it.y += (playerCenterY - it.y) * pull;
        it.z += (0 - it.z) * pull;
      }
      const dx = Math.abs(it.x - this.x);
      const dy = Math.abs(it.y - playerCenterY);
      const dzItem = Math.abs(it.z);
      if (dx < 1.24 && dy < 1.3 && dzItem < 1.4) {
        it.collected = true;
        if (it.kind === 'yarn') {
          this.yarn++;
          this.score += 15 * this.multiplier;
          this.cb.sfx?.('pick');
          this.spawnBurst(it.x, it.y, 0, '#ffcf4d', 5, 3.2);
        } else if (it.kind === 'ammo') {
          const added = Math.min(MAX_AMMO - this.ammo, 2);
          this.ammo = Math.min(MAX_AMMO, this.ammo + 2);
          this.score += 40;
          this.cb.sfx?.('combo');
          this.cb.vibrate?.(12);
          this.spawnBurst(it.x, it.y, 0, '#ff734d', 8, 4.2);
          this.emitCallout(added > 0 ? `+${added} ${this.map.throwableName}!` : 'Munição cheia!', '#ff9666', 1.15);
        } else if (it.kind === 'magnet') {
          this.magnetTimer = this.magnetMax;
          this.score += 60;
          this.cb.sfx?.('win');
          this.cb.vibrate?.(18);
          this.emitCallout('ÍMÃ DE NOVELOS!', '#ffdf5c', 1.45);
        } else if (it.kind === 'board') {
          this.boardTimer = this.boardMax;
          this.score += 60;
          this.cb.sfx?.('reflect');
          this.cb.vibrate?.(18);
          this.emitCallout('TÁBUA DE PASSAR! (ESCUDO)', '#66f2ff', 1.55);
        } else if (it.kind === 'spring') {
          this.springTimer = this.springMax;
          this.score += 60;
          this.cb.sfx?.('reflect');
          this.cb.vibrate?.(18);
          this.emitCallout('MOLA DE MEIA! SUPER SALTO ×2', '#8dff7a', 1.55);
        }
      }
    }

    // Obstacle collision checks with forgiving Stumble vs Direct Slam!
    const playerHeadY = this.y + (this.rollTimer > 0 ? 0.78 : 1.62);
    const playerFeetY = this.y;
    for (const o of this.obstacles) {
      if (o.smashed) continue;
      const ox = o.lane * LANE_WIDTH;
      const dx = Math.abs(this.x - ox);
      if (dx > 0.96) continue;
      const half = o.length * 0.5;
      if (0 > o.z + half + 0.32 || 0 < o.z - half - 0.32) continue;

      if (o.kind === 'train') {
        if (playerFeetY >= o.height - 0.58) continue;
        // Grazing side edge of a train while mid-switch -> Stumble forgiveness!
        if (dx > 0.68) {
          this.triggerStumble();
        } else {
          this.handleCrash();
        }
        break;
      } else if (o.kind === 'low') {
        if (playerFeetY >= o.height - 0.25) continue;
        // Clipping a low hurdle -> Stumble forgiveness on 1st hit!
        this.triggerStumble(o);
        break;
      } else if (o.kind === 'barricade') {
        if (playerFeetY >= o.height - 0.28) continue;
        // Almost jumped over the top -> Stumble forgiveness; dead-center hit -> Crash!
        if (playerFeetY >= o.height - 0.72) {
          this.triggerStumble(o);
        } else {
          this.handleCrash();
        }
        break;
      } else if (o.kind === 'overhead') {
        if (playerHeadY <= o.bottomY + 0.1 || playerFeetY >= o.height - 0.2) continue;
        // Clipping overhead beam -> Stumble forgiveness on 1st hit!
        this.triggerStumble(o);
        break;
      }
    }

    // Update particles
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.vy -= 14 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    // Prune passed obstacles & items
    this.obstacles = this.obstacles.filter((o) => !o.smashed && o.z < 18);
    this.items = this.items.filter((it) => !it.collected && it.z < 12);
  }
}
