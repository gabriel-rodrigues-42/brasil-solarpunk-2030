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
export const GRAVITY = 38;
export const BASE_JUMP_VEL = 13.6;
export const SUPER_JUMP_VEL = 17.6;
export const TRAIN_HEIGHT = 2.45;
export const MAX_AMMO = 9;
export const PROJECTILE_SPEED = 48;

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
  private upgrades: readonly [number, number, number];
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
  private nextWaveZ = -26;
  private waveCount = 0;
  private jumpBuffer = 0;

  constructor(
    mapId: SurfersMapId,
    upgrades: readonly [number, number, number] = [0, 0, 0],
    prevBest = 0,
    cb: SurfersCallbacks = {},
    seed = Date.now(),
  ) {
    this.mapId = mapId;
    this.map = getSurfersMap(mapId);
    this.upgrades = upgrades;
    this.prevBest = prevBest;
    this.cb = cb;
    this.rng = createRng(seed);
    this.speed = this.map.baseSpeed;
    this.magnetMax = 8 + upgrades[0] * 3;
    this.springMax = 9 + upgrades[0] * 2;
    this.boardMax = 14 + upgrades[1] * 4;
    this.ammo = Math.min(MAX_AMMO, 2 + upgrades[2]);

    // Pre-populate opening track with inviting novelos & first easy obstacle waves
    this.spawnOpeningStretch();
    while (this.nextWaveZ > -128) {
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
        o.z > -38,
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
        life: 0.45 + this.rng() * 0.28,
        maxLife: 0.72,
      });
    }
    if (this.particles.length > 64) {
      this.particles.splice(0, this.particles.length - 64);
    }
  }

  moveLeft(): boolean {
    if (this.over || this.paused) return false;
    if (this.lane <= -1) return false;
    const prev = this.lane;
    this.lane = (this.lane - 1) as Lane;
    this.bankAngle = -0.34;
    this.cb.sfx?.('switch');
    // Prevent side-clipping directly inside an adjacent train body when on the ground
    if (this.isSideBlocked(this.lane)) {
      this.lane = prev;
      this.hurtFlash = 0.2;
      this.cameraShake = Math.max(this.cameraShake, 0.22);
      this.cb.sfx?.('hit');
      return false;
    }
    return true;
  }

  moveRight(): boolean {
    if (this.over || this.paused) return false;
    if (this.lane >= 1) return false;
    const prev = this.lane;
    this.lane = (this.lane + 1) as Lane;
    this.bankAngle = 0.34;
    this.cb.sfx?.('switch');
    if (this.isSideBlocked(this.lane)) {
      this.lane = prev;
      this.hurtFlash = 0.2;
      this.cameraShake = Math.max(this.cameraShake, 0.22);
      this.cb.sfx?.('hit');
      return false;
    }
    return true;
  }

  jump(): boolean {
    if (this.over || this.paused) return false;
    if (this.grounded || this.coyoteTimer > 0) {
      this.executeJump();
      return true;
    }
    this.jumpBuffer = 0.14;
    return false;
  }

  private executeJump() {
    this.rollTimer = 0;
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.vy = this.springTimer > 0 ? SUPER_JUMP_VEL : BASE_JUMP_VEL;
    this.cb.sfx?.('dash');
    this.cb.vibrate?.(10);
  }

  roll(): boolean {
    if (this.over || this.paused) return false;
    if (!this.grounded && this.y > this.groundY + 0.05) {
      // Classic Subway Surfers fast-fall slam!
      this.vy = Math.min(this.vy, -24);
    }
    this.rollTimer = 0.68;
    this.cb.sfx?.('switch');
    return true;
  }

  throwItem(): boolean {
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
      if (Math.abs(o.z) < half - 0.35 && this.y < o.height - 0.55) {
        return true;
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

  private spawnOpeningStretch() {
    // Immediate welcoming yarn line + a throwable pickup + a showcase barricade right down center!
    this.addYarnLine(0, -10, 4, 2.3, 0.85, false);
    this.addItem('ammo', 0, -21, 0.95);
  }

  private pickLane(exclude?: Lane): Lane {
    const lanes: Lane[] = [-1, 0, 1];
    const pool = exclude === undefined ? lanes : lanes.filter((l) => l !== exclude);
    return pool[Math.floor(this.rng() * pool.length)];
  }

  private spawnWave(zStart: number) {
    this.waveCount++;
    const roll = this.rng();

    // Guaranteed early showcase waves so players immediately experience barricades, trains, overhead signs & accessories!
    let pattern: number;
    if (this.waveCount === 1) pattern = 0; // Barricade showcase
    else if (this.waveCount === 2) pattern = 1; // Train with ramp + yarn roof trail
    else if (this.waveCount === 3) pattern = 2; // Overhead arch + low hurdle
    else if (this.waveCount === 4) pattern = 3; // Track accessory showcase (Board / Magnet / Spring)
    else pattern = Math.floor(roll * 6);

    let waveLen = 20;

    if (pattern === 0) {
      // Barricade Blitz: 1-2 breakable barricades + ammo pickup right ahead so smashing feels awesome!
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
      // Always place a clear yarn trail & ammo charge slightly before
      this.addItem('ammo', bLane, zStart + 4.5, 0.95);
      const safeLane = ([-1, 0, 1] as Lane[]).find((l) => l !== bLane && l !== b2Lane) ?? this.pickLane(bLane);
      this.addYarnLine(safeLane, zStart - 2, 4, 2.3, 0.85, false);
      waveLen = 20;
    } else if (pattern === 1) {
      // Subway Surfers Classic: Train/Bus with boarding ramp + roof yarn trail + adjacent train/barricade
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
        rampLength: 4.6,
        colorVariant: this.waveCount % 3,
      });
      this.addYarnLine(rampLane, zStart - 4, 5, 2.3, TRAIN_HEIGHT + 0.85, false);
      this.obstacles.push({
        id: this.nextId++,
        kind: this.rng() > 0.45 ? 'barricade' : 'train',
        lane: otherLane,
        z: zStart - 8,
        length: 10.5,
        height: TRAIN_HEIGHT,
        bottomY: 0,
        colorVariant: (this.waveCount + 1) % 3,
      });
      // Fix height/length if barricade was picked
      const last = this.obstacles[this.obstacles.length - 1];
      if (last.kind === 'barricade') {
        last.length = 1.4;
        last.height = 1.75;
      }
      waveLen = 25;
    } else if (pattern === 2) {
      // Overhead roll sign + low jump hurdle + free yarn lane
      const overLane = this.pickLane();
      const lowLane = this.pickLane(overLane);
      this.obstacles.push({
        id: this.nextId++,
        kind: 'overhead',
        lane: overLane,
        z: zStart - 5,
        length: 1.2,
        height: 3.1,
        bottomY: 1.18,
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
      waveLen = 19;
    } else if (pattern === 3) {
      // Accessory Power-up Lane! Spawns Magnet, Hoverboard, or Super Spring!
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
      waveLen = 23;
    } else if (pattern === 4) {
      // Double Trains + Center Barricade Canyon (dramatic throw opportunity!)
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
          rampLength: 4.5,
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
      waveLen = 25;
    } else {
      // Slalom Mix: overhead + barricade + low barrier staggered across 3 lanes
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
        bottomY: 1.18,
      });
      this.addYarnLine(l2, zStart - 2, 5, 2.3, 0.85, false);
      if (this.rng() > 0.45) {
        this.addItem('ammo', l1, zStart - 2, 0.95);
      }
      waveLen = 22;
    }

    // Extra breathing gap scales mildly with current speed
    const speedGap = Math.max(0, (this.speed - this.map.baseSpeed) * 0.38);
    this.nextWaveZ = zStart - waveLen - speedGap;
  }

  private computeSupportHeight(px: number): number {
    let support = 0;
    for (const o of this.obstacles) {
      if (o.smashed || o.kind !== 'train') continue;
      const ox = o.lane * LANE_WIDTH;
      if (Math.abs(px - ox) > 1.25) continue;
      const half = o.length * 0.5;
      const frontZ = o.z + half; // closer to Alex (larger z)
      const backZ = o.z - half; // further ahead (smaller z)
      if (0 <= frontZ + 0.35 && 0 >= backZ - 0.35) {
        // On top of train roof if Alex is already near roof height
        if (this.y >= o.height - 0.65) {
          support = Math.max(support, o.height);
        }
      } else if (o.hasRamp && o.rampLength) {
        // Ascending ramp directly in front of train (from frontZ to frontZ + rampLength)
        const rampStartZ = frontZ + o.rampLength;
        if (0 <= rampStartZ + 0.3 && 0 >= frontZ - 0.35) {
          const progress = Math.max(0, Math.min(1, (rampStartZ - 0) / o.rampLength));
          support = Math.max(support, progress * o.height);
        }
      }
    }
    return support;
  }

  private handleCrash() {
    if (this.invulnTimer > 0) return;

    // Ironing-board Hoverboard absorbs 1 lethal crash!
    if (this.boardTimer > 0) {
      this.boardTimer = 0;
      this.invulnTimer = 1.6;
      this.hurtFlash = 0.3;
      this.cameraShake = 0.62;
      this.cb.sfx?.('shatter');
      this.cb.vibrate?.([28, 30, 42]);
      this.emitCallout('TÁBUA SALVOU!', '#57f2ff', 1.6);
      this.spawnBurst(this.x, this.y + 0.7, 0, '#57f2ff', 16, 7.5);
      // Clear obstacles close ahead so recovery is 100% fair
      for (const o of this.obstacles) {
        if (!o.smashed && o.z < 4 && o.z > -18) {
          o.smashed = true;
          this.spawnBurst(o.lane * LANE_WIDTH, 1.1, o.z, this.map.barricadeAccent, 8, 6);
        }
      }
      return;
    }

    // Fatal crash -> Game Over
    this.over = true;
    this.hurtFlash = 0.6;
    this.cameraShake = 0.75;
    this.cb.sfx?.('ouch');
    this.cb.vibrate?.([40, 40, 60]);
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

    this.time += dt;

    // Smooth speed ramp based on distance
    const ramp = Math.min(1, this.distance / 1400);
    this.speed = this.map.baseSpeed + (this.map.maxSpeed - this.map.baseSpeed) * ramp;

    const dz = this.speed * dt;
    this.distance += dz * 0.45; // crisp readable meters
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
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 1.9);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.boardTimer > 0) this.boardTimer = Math.max(0, this.boardTimer - dt);
    if (this.springTimer > 0) this.springTimer = Math.max(0, this.springTimer - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.smashComboTimer > 0) {
      this.smashComboTimer -= dt;
      if (this.smashComboTimer <= 0) this.smashCombo = 0;
    }
    if (this.callout) {
      this.callout.ttl -= dt;
      if (this.callout.ttl <= 0) this.callout = null;
    }

    // Horizontal spring-lerp to target lane
    const targetX = this.lane * LANE_WIDTH;
    this.x += (targetX - this.x) * Math.min(1, dt * 17);
    this.bankAngle += (0 - this.bankAngle) * Math.min(1, dt * 11);

    // Advance track obstacles & items toward Alex (+z)
    for (const o of this.obstacles) o.z += dz;
    for (const it of this.items) it.z += dz;
    this.nextWaveZ += dz;

    while (this.nextWaveZ > -128) {
      this.spawnWave(this.nextWaveZ);
    }

    // Support height (ground or train roof / ramp)
    const supportY = this.computeSupportHeight(this.x);
    this.groundY = supportY;

    // Vertical physics
    if (this.y > supportY + 0.01 || this.vy > 0) {
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= supportY) {
        this.y = supportY;
        this.vy = 0;
        this.grounded = true;
      } else {
        if (this.grounded) {
          this.coyoteTimer = 0.12;
        }
        this.grounded = false;
      }
    } else {
      this.y = supportY;
      this.vy = 0;
      this.grounded = true;
      this.coyoteTimer = 0.12;
    }
    if (!this.grounded && this.coyoteTimer > 0) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }
    if (this.jumpBuffer > 0 && (this.grounded || this.coyoteTimer > 0)) {
      this.executeJump();
    }

    // Update projectiles & check barricade / low-barrier smashing!
    for (const p of this.projectiles) {
      p.z -= PROJECTILE_SPEED * dt;
      p.spin += dt * 18;
      p.life -= dt;
      for (const o of this.obstacles) {
        if (o.smashed) continue;
        if (o.kind !== 'barricade' && o.kind !== 'low') continue;
        const ox = o.lane * LANE_WIDTH;
        const hitZ = Math.abs(p.z - o.z) < o.length * 0.5 + 1.25;
        const hitX = Math.abs(p.x - ox) < 1.55;
        if (hitZ && hitX) {
          o.smashed = true;
          p.life = 0;
          this.smashed++;
          this.smashCombo++;
          this.smashComboTimer = 4.2;
          if (this.smashCombo > this.maxCombo) this.maxCombo = this.smashCombo;
          const yarnDrop = o.kind === 'barricade' ? 2 : 1;
          this.yarn += yarnDrop;
          const pts = (o.kind === 'barricade' ? 120 : 75) * this.multiplier;
          this.score += pts;
          this.cameraShake = Math.max(this.cameraShake, 0.38);
          this.cb.sfx?.(this.smashCombo >= 2 ? 'combo' : 'shatter');
          this.cb.vibrate?.(22);
          this.spawnBurst(ox, 1.0, o.z, this.map.barricadeColor, 12, 6.5);
          this.spawnBurst(ox, 1.3, o.z, '#ffcf4d', 6, 4.5);
          this.emitCallout(
            this.smashCombo >= 2 ? `COMBO ×${this.smashCombo}! +${yarnDrop} 🧶` : `BARRICADA QUEBRADA! +${yarnDrop} 🧶`,
            '#ffdf66',
            1.4,
          );
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0 && p.z > -115);

    // Update collectibles (with Magnet attraction!)
    const playerCenterY = this.y + (this.rollTimer > 0 ? 0.45 : 0.85);
    for (const it of this.items) {
      if (it.collected) continue;
      if (this.magnetTimer > 0 && it.kind === 'yarn' && it.z > -20 && it.z < 4) {
        it.magnetized = true;
      }
      if (it.magnetized) {
        const pull = Math.min(1, dt * 13);
        it.x += (this.x - it.x) * pull;
        it.y += (playerCenterY - it.y) * pull;
        it.z += (0 - it.z) * pull;
      }
      const dx = Math.abs(it.x - this.x);
      const dy = Math.abs(it.y - playerCenterY);
      const dzItem = Math.abs(it.z);
      if (dx < 1.18 && dy < 1.25 && dzItem < 1.35) {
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
          this.emitCallout(added > 0 ? `+${added} ${this.map.throwableName}!` : 'Munição cheia!', '#ff9666', 1.2);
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

    // Obstacle collision checks
    const playerHeadY = this.y + (this.rollTimer > 0 ? 0.78 : 1.65);
    const playerFeetY = this.y;
    for (const o of this.obstacles) {
      if (o.smashed) continue;
      const ox = o.lane * LANE_WIDTH;
      if (Math.abs(this.x - ox) > 1.02) continue;
      const half = o.length * 0.5;
      if (0 > o.z + half + 0.35 || 0 < o.z - half - 0.35) continue;

      if (o.kind === 'train') {
        // Safe if riding on top of roof (or boarding via ramp)
        if (playerFeetY >= o.height - 0.55) continue;
        this.handleCrash();
        break;
      } else if (o.kind === 'low') {
        if (playerFeetY >= o.height - 0.22) continue;
        this.handleCrash();
        break;
      } else if (o.kind === 'barricade') {
        if (playerFeetY >= o.height - 0.25) continue;
        this.handleCrash();
        break;
      } else if (o.kind === 'overhead') {
        // Safe if rolling under OR jumping completely over top
        if (playerHeadY <= o.bottomY + 0.08 || playerFeetY >= o.height - 0.2) continue;
        this.handleCrash();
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
    this.obstacles = this.obstacles.filter((o) => !o.smashed && o.z < 16);
    this.items = this.items.filter((it) => !it.collected && it.z < 12);
  }
}
