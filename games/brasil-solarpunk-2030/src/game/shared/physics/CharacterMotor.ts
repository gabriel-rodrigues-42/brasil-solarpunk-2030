/**
 * Pure, Phaser-free shared character movement, tangent wall-slide, knockback, and cover collision motor.
 * Consumed by both Act I (ExpeditionScene) and Act II (ArenaScene), and directly unit-testable in Node.
 */

export interface MotorTuning {
  accel: number;
  brake: number;
  turnBoost: number;
  knockbackDecay: number;
  knockbackCap: number;
  /** Dot(inputDir, normal) below which we assist head-on sliding around circular cover. */
  headOnDot: number;
}

export const DEFAULT_MOTOR_TUNING: MotorTuning = {
  accel: 22,
  brake: 24,
  turnBoost: 1.6,
  knockbackDecay: 9,
  knockbackCap: 420,
  headOnDot: -0.88,
};

export interface MotorBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kx: number;
  ky: number;
  r: number;
  /** Remembered tangent slide side (+1 / -1) while sliding around a head-on obstacle to prevent jitter. */
  slideSign?: 1 | -1;
}

export interface CircleCollider {
  x: number;
  y: number;
  r: number;
  blocksShots?: boolean;
}

export interface MotorContact {
  collider: CircleCollider;
  nx: number;
  ny: number;
}

export interface SegmentHit {
  collider: CircleCollider;
  hitX: number;
  hitY: number;
  /** Parametric distance along the segment [0, 1]. */
  t: number;
}

/** Adds a knockback velocity impulse while clamping total knockback magnitude. */
export function applyKnockback(body: MotorBody, ix: number, iy: number, cap = DEFAULT_MOTOR_TUNING.knockbackCap): void {
  body.kx += ix;
  body.ky += iy;
  const mag = Math.hypot(body.kx, body.ky);
  if (mag > cap && mag > 0) {
    const s = cap / mag;
    body.kx *= s;
    body.ky *= s;
  }
}

/**
 * Advances a character body by `dtSec` using exponential acceleration/braking with opposing-input turn boost,
 * decaying knockback impulse, and 3-iteration tangent wall-slide around circular colliders.
 */
export function stepMotor(
  body: MotorBody,
  moveX: number,
  moveY: number,
  maxSpeed: number,
  dtSec: number,
  colliders: readonly CircleCollider[],
  tuning: MotorTuning = DEFAULT_MOTOR_TUNING,
  options?: {
    overrideVelocity?: boolean;
    aimX?: number;
    aimY?: number;
  },
): MotorContact[] {
  const safeDt = Math.max(0, Math.min(dtSec, 0.05));
  const moveMag = Math.hypot(moveX, moveY);

  if (!options?.overrideVelocity) {
    const targetVx = moveX * maxSpeed;
    const targetVy = moveY * maxSpeed;
    let rate = moveMag > 0.05 ? tuning.accel : tuning.brake;
    // Snappier direction reversals when input opposes current velocity
    if (moveMag > 0.05 && body.vx * moveX + body.vy * moveY < -10) {
      rate *= tuning.turnBoost;
    }
    const blend = 1 - Math.exp(-rate * safeDt);
    body.vx += (targetVx - body.vx) * blend;
    body.vy += (targetVy - body.vy) * blend;
    if (moveMag <= 0.05 && Math.hypot(body.vx, body.vy) < 2) {
      body.vx = 0;
      body.vy = 0;
    }
  }

  // Integrate velocity + knockback impulse
  body.x += (body.vx + body.kx) * safeDt;
  body.y += (body.vy + body.ky) * safeDt;

  // Frame-rate independent knockback decay
  const kbDecay = Math.exp(-tuning.knockbackDecay * safeDt);
  body.kx *= kbDecay;
  body.ky *= kbDecay;
  if (Math.hypot(body.kx, body.ky) < 3) {
    body.kx = 0;
    body.ky = 0;
  }

  // Up to 3 iterations of radial pushout + tangent velocity projection (eliminates head-on pinning!)
  const contacts: MotorContact[] = [];
  let touchedAny = false;
  const inDirX = moveMag > 0.05 ? moveX / moveMag : 0;
  const inDirY = moveMag > 0.05 ? moveY / moveMag : 0;

  for (let iter = 0; iter < 3; iter++) {
    let anyThisIter = false;
    for (let i = 0; i < colliders.length; i++) {
      const col = colliders[i];
      const minD = body.r + col.r;
      const dx = body.x - col.x;
      if (dx >= minD || dx <= -minD) continue;
      const dy = body.y - col.y;
      if (dy >= minD || dy <= -minD) continue;
      const dSq = dx * dx + dy * dy;
      if (dSq >= minD * minD) continue;

      anyThisIter = true;
      touchedAny = true;
      let nx: number;
      let ny: number;
      let d: number;
      if (dSq > 1e-6) {
        d = Math.sqrt(dSq);
        nx = dx / d;
        ny = dy / d;
      } else {
        d = 0;
        nx = inDirX !== 0 || inDirY !== 0 ? -inDirX : 1;
        ny = inDirX !== 0 || inDirY !== 0 ? -inDirY : 0;
      }

      // 1. Push out along surface normal
      const push = minD - d;
      body.x += nx * push;
      body.y += ny * push;

      // 2. Project out inward normal velocity component so momentum slides along the tangent
      const vn = body.vx * nx + body.vy * ny;
      if (vn < 0) {
        body.vx -= vn * nx;
        body.vy -= vn * ny;
      }
      const kn = body.kx * nx + body.ky * ny;
      if (kn < 0) {
        body.kx -= kn * nx;
        body.ky -= kn * ny;
      }

      // 3. Head-on slide assist: when pushing nearly perpendicular into a circle, steer cleanly around one side
      if (iter === 0 && moveMag > 0.1) {
        const inputDotN = inDirX * nx + inDirY * ny;
        if (inputDotN < tuning.headOnDot) {
          // Tangent pair: (-ny, nx) and (ny, -nx)
          const tx = -ny;
          const ty = nx;
          if (body.slideSign === undefined) {
            // Pick tangent closest to aim, or slight lateral offset from center, default +1
            const prefX = options?.aimX ?? inDirX;
            const prefY = options?.aimY ?? inDirY;
            const cross = inDirX * ny - inDirY * nx;
            if (Math.abs(cross) > 0.015) {
              body.slideSign = cross > 0 ? -1 : 1;
            } else {
              const aimDotT = prefX * tx + prefY * ty;
              body.slideSign = aimDotT >= 0 ? 1 : -1;
            }
          }
          const s = body.slideSign;
          const slideSpeed = maxSpeed * 0.92 * Math.min(1, moveMag);
          body.x += tx * s * slideSpeed * safeDt;
          body.y += ty * s * slideSpeed * safeDt;
          body.vx = tx * s * slideSpeed;
          body.vy = ty * s * slideSpeed;
        }
        contacts.push({ collider: col, nx, ny });
      }
    }
    if (!anyThisIter) break;
  }

  if (!touchedAny) {
    body.slideSign = undefined;
  }

  return contacts;
}

/** Clamps a body inside world/terrace bounds and zeros velocity on any blocked axis. */
export function clampBodyToBounds(
  body: MotorBody,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): { hitX: boolean; hitY: boolean } {
  let hitX = false;
  let hitY = false;
  if (body.x < minX) {
    body.x = minX;
    if (body.vx < 0) body.vx = 0;
    if (body.kx < 0) body.kx = 0;
    hitX = true;
  } else if (body.x > maxX) {
    body.x = maxX;
    if (body.vx > 0) body.vx = 0;
    if (body.kx > 0) body.kx = 0;
    hitX = true;
  }
  if (body.y < minY) {
    body.y = minY;
    if (body.vy < 0) body.vy = 0;
    if (body.ky < 0) body.ky = 0;
    hitY = true;
  } else if (body.y > maxY) {
    body.y = maxY;
    if (body.vy > 0) body.vy = 0;
    if (body.ky > 0) body.ky = 0;
    hitY = true;
  }
  return { hitX, hitY };
}

/**
 * Exact segment-vs-circle intersection test against colliders (optionally filtered to `blocksShots !== false`).
 * Returns the nearest hit along the segment `[0, 1]`, or `null` if the path is clear.
 */
export function segmentHitsCollider(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  colliders: readonly CircleCollider[],
  pad = 0,
  requireBlocksShots = true,
): SegmentHit | null {
  const segX = x2 - x1;
  const segY = y2 - y1;
  const segLenSq = segX * segX + segY * segY;
  let best: SegmentHit | null = null;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (requireBlocksShots && c.blocksShots === false) continue;
    const r = Math.max(1, c.r + pad);

    if (segLenSq < 1e-6) {
      const dSq = (x1 - c.x) * (x1 - c.x) + (y1 - c.y) * (y1 - c.y);
      if (dSq <= r * r) {
        return { collider: c, hitX: x1, hitY: y1, t: 0 };
      }
      continue;
    }

    const fx = x1 - c.x;
    const fy = y1 - c.y;
    const b = 2 * (fx * segX + fy * segY);
    const cTerm = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * segLenSq * cTerm;
    if (disc < 0) continue;

    const sqrtDisc = Math.sqrt(disc);
    const t1 = (-b - sqrtDisc) / (2 * segLenSq);
    const t2 = (-b + sqrtDisc) / (2 * segLenSq);
    const t = t1 >= 0 && t1 <= 1 ? t1 : t2 >= 0 && t2 <= 1 ? t2 : -1;
    if (t >= 0 && (!best || t < best.t)) {
      best = {
        collider: c,
        hitX: x1 + segX * t,
        hitY: y1 + segY * t,
        t,
      };
    }
  }

  return best;
}
