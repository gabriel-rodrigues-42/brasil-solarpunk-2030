import Phaser from 'phaser';
import type { BiomeHazardDef, ExpeditionDef } from '../../../data/expeditions';
import type { ExpeditionTierIndex } from '../types';
import type { ExpeditionEnemy } from './EncounterSystem';

export interface BiomeHazardCallbacks {
  onPlayerHit: (dmg: number, srcPt: string, srcEn: string) => void;
  onPlayerOle: () => void;
  onWindBoost: () => void;
  onVentErupt: (x: number, y: number, r: number) => void;
  onDamageEnemy: (e: ExpeditionEnemy, dmg: number) => void;
}

interface RuntimeHazard {
  tierIndex: ExpeditionTierIndex;
  def: BiomeHazardDef;
  /** Per-pad trigger cooldown (wind_pad) or per-beam hit cooldown (laser_pillar). */
  cdMs: number;
  /** Brief visual burst intensity after a wind pad triggers. */
  boostFlash: number;
  /** Vent eruption cycle flags (ember_vent). */
  eruptedThisCycle: boolean;
  playerHitThisCycle: boolean;
  hitEnemyIds: Set<number>;
}

const WIND_BOOST_DURATION_MS = 2500;
const WIND_SPEED_MULT = 1.3;
const TIDAL_PLAYER_SPEED_MULT = 0.64;
const TIDAL_ENEMY_SPEED_MULT = 0.74;

const VENT_DORMANT_SEC = 3.2;
const VENT_WARNING_SEC = 1.0;
const VENT_ERUPT_SEC = 0.45;
const VENT_CYCLE_SEC = VENT_DORMANT_SEC + VENT_WARNING_SEC + VENT_ERUPT_SEC;
const VENT_PLAYER_DMG = 18;
const VENT_ENEMY_DMG = 44;

const LASER_BEAM_WIDTH = 14;
const LASER_PLAYER_DMG = 16;

function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  const t = Phaser.Math.Clamp(((px - x1) * vx + (py - y1) * vy) / lenSq, 0, 1);
  const cx = x1 + vx * t;
  const cy = y1 + vy * t;
  return Math.hypot(px - cx, py - cy);
}

/**
 * Renders and simulates per-biome environmental hazards across all 4 Expedition terraces:
 * - Goiânia: sunlit speed-bloom wind pads (+30% haste for 2.5s)
 * - Maré Alta: shallow tidal water channels with dry wooden footbridges
 * - Serra do Fogo: cyclic volcanic ember vents (dormant -> telegraph -> eruption damaging player & enemies)
 * - Brasília: rotating modernist security laser pylons (dash through for OLÉ!)
 */
export class BiomeHazardSystem {
  private hazards: RuntimeHazard[] = [];
  private staticGfx: Phaser.GameObjects.Graphics | null = null;
  private animGfx: Phaser.GameObjects.Graphics | null = null;
  private beamGfx: Phaser.GameObjects.Graphics | null = null;
  private elapsedSec = 0;
  private windBoostMs = 0;

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  build(exp: ExpeditionDef): void {
    this.destroy();
    this.elapsedSec = 0;
    this.windBoostMs = 0;

    this.staticGfx = this.scene.add.graphics().setDepth(3);
    this.animGfx = this.scene.add.graphics().setDepth(5);
    this.beamGfx = this.scene.add.graphics().setDepth(7);

    for (const tier of exp.tiers) {
      for (const def of tier.hazards) {
        this.hazards.push({
          tierIndex: tier.index,
          def,
          cdMs: 0,
          boostFlash: 0,
          eruptedThisCycle: false,
          playerHitThisCycle: false,
          hitEnemyIds: new Set<number>(),
        });
        this.drawStaticHazard(this.staticGfx, def);
      }
    }
  }

  hasWindBoost(): boolean {
    return this.windBoostMs > 0;
  }

  getSpeedMult(x: number, y: number, activeTier: ExpeditionTierIndex, isPlayer: boolean): number {
    let mult = 1;
    if (isPlayer && this.windBoostMs > 0) {
      mult *= WIND_SPEED_MULT;
    }

    for (const h of this.hazards) {
      if (h.tierIndex !== activeTier || h.def.kind !== 'tidal_water') continue;
      const d = h.def;
      const halfW = d.w / 2;
      const halfH = d.h / 2;
      if (x >= d.x - halfW && x <= d.x + halfW && y >= d.y - halfH && y <= d.y + halfH) {
        const onBridge = d.bridgeX !== undefined && d.bridgeW !== undefined && Math.abs(x - d.bridgeX) <= d.bridgeW / 2;
        if (!onBridge) {
          mult *= isPlayer ? TIDAL_PLAYER_SPEED_MULT : TIDAL_ENEMY_SPEED_MULT;
          break;
        }
      }
    }

    return mult;
  }

  /** True if player dashes across an active laser beam or an about-to-erupt ember vent. */
  checkDashOle(px: number, py: number, activeTier: ExpeditionTierIndex): boolean {
    for (const h of this.hazards) {
      if (h.tierIndex !== activeTier) continue;
      const d = h.def;

      if (d.kind === 'laser_pillar') {
        const ang = (d.startAngle ?? 0) + this.elapsedSec * d.rotSpeed;
        const ex = d.x + Math.cos(ang) * d.length;
        const ey = d.y + Math.sin(ang) * d.length;
        if (distToSegment(px, py, d.x, d.y, ex, ey) <= LASER_BEAM_WIDTH * 0.5 + 25) {
          return true;
        }
      } else if (d.kind === 'ember_vent') {
        const phase = this.getVentPhase(d.phaseOffsetSec ?? 0);
        if (phase >= VENT_DORMANT_SEC && Math.hypot(px - d.x, py - d.y) <= d.r + 22) {
          return true;
        }
      }
    }
    return false;
  }

  update(
    dtSec: number,
    dtMs: number,
    activeTier: ExpeditionTierIndex,
    px: number,
    py: number,
    isDashing: boolean,
    enemies: readonly ExpeditionEnemy[],
    callbacks: BiomeHazardCallbacks,
  ): void {
    this.elapsedSec += dtSec;
    if (this.windBoostMs > 0) {
      this.windBoostMs = Math.max(0, this.windBoostMs - dtMs);
    }

    if (!this.animGfx || !this.beamGfx) return;
    this.animGfx.clear();
    this.beamGfx.clear();

    const view = this.scene.cameras?.main?.worldView;
    const minX = view ? view.x - 160 : -Infinity;
    const maxX = view ? view.right + 160 : Infinity;
    const minY = view ? view.y - 160 : -Infinity;
    const maxY = view ? view.bottom + 160 : Infinity;

    for (const h of this.hazards) {
      if (h.cdMs > 0) h.cdMs = Math.max(0, h.cdMs - dtMs);
      if (h.boostFlash > 0) h.boostFlash = Math.max(0, h.boostFlash - dtSec * 2.2);

      const isActiveTier = h.tierIndex === activeTier;
      const d = h.def;

      if (d.kind === 'wind_pad') {
        if (isActiveTier && Math.hypot(px - d.x, py - d.y) <= d.r + 10) {
          const shouldNotify = h.cdMs <= 0 || this.windBoostMs <= 0;
          this.windBoostMs = WIND_BOOST_DURATION_MS;
          if (shouldNotify) {
            h.cdMs = 1400;
            h.boostFlash = 1;
            callbacks.onWindBoost();
          }
        }
        if (d.x + d.r >= minX && d.x - d.r <= maxX && d.y + d.r >= minY && d.y - d.r <= maxY) {
          this.drawAnimatedWindPad(this.animGfx, d, h.boostFlash);
        }
      } else if (d.kind === 'tidal_water') {
        const hw = d.w * 0.5;
        const hh = d.h * 0.5;
        if (d.x + hw >= minX && d.x - hw <= maxX && d.y + hh >= minY && d.y - hh <= maxY) {
          this.drawAnimatedTidalRipples(this.animGfx, d);
        }
      } else if (d.kind === 'ember_vent') {
        const phase = this.getVentPhase(d.phaseOffsetSec ?? 0);
        const eruptStart = VENT_DORMANT_SEC + VENT_WARNING_SEC;

        if (phase >= eruptStart) {
          if (isActiveTier) {
            if (!h.eruptedThisCycle) {
              h.eruptedThisCycle = true;
              callbacks.onVentErupt(d.x, d.y, d.r);
            }

            if (!h.playerHitThisCycle && Math.hypot(px - d.x, py - d.y) <= d.r + 12) {
              h.playerHitThisCycle = true;
              if (isDashing) {
                callbacks.onPlayerOle();
              } else {
                callbacks.onPlayerHit(VENT_PLAYER_DMG, 'Fissura Vulcânica', 'Volcanic Ember Vent');
              }
            }

            for (const e of enemies) {
              if (e.tierIndex !== activeTier || e.hp <= 0 || h.hitEnemyIds.has(e.id)) continue;
              if (Math.hypot(e.x - d.x, e.y - d.y) <= d.r + e.radius) {
                h.hitEnemyIds.add(e.id);
                callbacks.onDamageEnemy(e, VENT_ENEMY_DMG);
              }
            }
          }
        } else {
          h.eruptedThisCycle = false;
          h.playerHitThisCycle = false;
          if (h.hitEnemyIds.size > 0) h.hitEnemyIds.clear();
        }

        if (d.x + d.r >= minX && d.x - d.r <= maxX && d.y + d.r >= minY && d.y - d.r <= maxY) {
          this.drawAnimatedEmberVent(this.animGfx, d, phase);
        }
      } else if (d.kind === 'laser_pillar') {
        const inView =
          d.x + d.length >= minX && d.x - d.length <= maxX && d.y + d.length >= minY && d.y - d.length <= maxY;
        if (!isActiveTier && !inView) continue;

        const ang = (d.startAngle ?? 0) + this.elapsedSec * d.rotSpeed;
        const ex = d.x + Math.cos(ang) * d.length;
        const ey = d.y + Math.sin(ang) * d.length;

        if (isActiveTier && h.cdMs <= 0) {
          const dist = distToSegment(px, py, d.x, d.y, ex, ey);
          if (dist <= LASER_BEAM_WIDTH * 0.5 + 16) {
            if (isDashing) {
              h.cdMs = 520;
              callbacks.onPlayerOle();
            } else {
              h.cdMs = 700;
              callbacks.onPlayerHit(LASER_PLAYER_DMG, 'Feixe de Segurança', 'Security Laser Pylon');
            }
          }
        }

        if (inView) {
          this.drawAnimatedLaserPillar(this.beamGfx, d, ang, ex, ey);
        }
      }
    }
  }

  private getVentPhase(phaseOffsetSec: number): number {
    return (((this.elapsedSec + phaseOffsetSec) % VENT_CYCLE_SEC) + VENT_CYCLE_SEC) % VENT_CYCLE_SEC;
  }

  private drawStaticHazard(g: Phaser.GameObjects.Graphics, def: BiomeHazardDef): void {
    if (def.kind === 'wind_pad') {
      // Soft emerald-gold stone garden medallion base
      g.fillStyle(0x064e3b, 0.34);
      g.fillCircle(def.x, def.y, def.r + 6);
      g.fillStyle(0x10b981, 0.22);
      g.fillCircle(def.x, def.y, def.r);
      g.lineStyle(2.5, 0xfde047, 0.45);
      g.strokeCircle(def.x, def.y, def.r);
      g.lineStyle(1.5, 0x34d399, 0.45);
      g.strokeCircle(def.x, def.y, def.r * 0.66);
      return;
    }

    if (def.kind === 'tidal_water') {
      const left = def.x - def.w / 2;
      const top = def.y - def.h / 2;

      // Dark moist shoreline banks above and below channel
      g.fillStyle(0x0c343d, 0.58);
      g.fillRoundedRect(left, top - 6, def.w, def.h + 12, 14);

      // Deep turquoise water body
      g.fillStyle(0x0e7490, 0.84);
      g.fillRoundedRect(left, top, def.w, def.h, 10);

      // Lighter sunlit shallow aqua core band
      g.fillStyle(0x06b6d4, 0.42);
      g.fillRoundedRect(left + 8, top + def.h * 0.16, def.w - 16, def.h * 0.68, 8);

      // Crisp shoreline foam edges
      g.lineStyle(2.5, 0x67e8f9, 0.48);
      g.lineBetween(left + 10, top + 2, left + def.w - 10, top + 2);
      g.lineBetween(left + 10, top + def.h - 2, left + def.w - 10, top + def.h - 2);

      // Warm wooden timber footbridge spanning across the channel at bridgeX ± bridgeW/2
      if (def.bridgeX !== undefined && def.bridgeW !== undefined) {
        const bx = def.bridgeX - def.bridgeW / 2;
        const bw = def.bridgeW;
        const bTop = top - 9;
        const bH = def.h + 18;

        // Water shadow beneath bridge
        g.fillStyle(0x041f29, 0.45);
        g.fillRoundedRect(bx + 6, bTop + 6, bw, bH, 6);

        // Timber deck backing
        g.fillStyle(0x5c2d16, 0.96);
        g.fillRoundedRect(bx, bTop, bw, bH, 5);

        // Individual horizontal wooden planks
        const plankH = 12;
        const plankCount = Math.floor((bH - 6) / plankH);
        for (let i = 0; i < plankCount; i++) {
          const py = bTop + 3 + i * plankH;
          const woodCol = i % 3 === 0 ? 0xb45309 : i % 3 === 1 ? 0x9a4814 : 0xa16207;
          g.fillStyle(woodCol, 0.95);
          g.fillRect(bx + 5, py, bw - 10, plankH - 2.5);
          // Warm sunlit plank highlight
          g.fillStyle(0xfbbf24, 0.16);
          g.fillRect(bx + 6, py, bw - 12, 2);
        }

        // Side timber rails & corner mooring posts
        g.fillStyle(0x78350f, 1);
        g.fillRect(bx, bTop, 6, bH);
        g.fillRect(bx + bw - 6, bTop, 6, bH);
        g.lineStyle(1.5, 0xfde68a, 0.35);
        g.strokeRect(bx + 1, bTop + 1, bw - 2, bH - 2);

        const postPositions = [
          [bx + 3, bTop + 4],
          [bx + bw - 3, bTop + 4],
          [bx + 3, bTop + bH - 4],
          [bx + bw - 3, bTop + bH - 4],
        ];
        for (const [px, py] of postPositions) {
          g.fillStyle(0x451a03, 1);
          g.fillCircle(px, py, 6);
          g.fillStyle(0xd97706, 0.9);
          g.fillCircle(px, py, 3.5);
        }
      }
      return;
    }

    if (def.kind === 'ember_vent') {
      // Dark volcanic basalt rim & fissure crater
      g.fillStyle(0x1c120e, 0.85);
      g.fillEllipse(def.x, def.y + 3, def.r * 1.48, def.r * 1.18);
      g.fillStyle(0x2e1a12, 0.92);
      g.fillEllipse(def.x, def.y, def.r * 1.12, def.r * 0.86);
      g.lineStyle(2, 0x7c2d12, 0.68);
      g.strokeEllipse(def.x, def.y, def.r * 1.42, def.r * 1.12);

      // Jagged radial rock cracks
      g.lineStyle(2.5, 0x0f0907, 0.9);
      for (let i = 0; i < 6; i++) {
        const a = i * (Math.PI / 3) + 0.3;
        const r1 = def.r * 0.18;
        const r2 = def.r * 0.52;
        const midA = a + (i % 2 === 0 ? 0.16 : -0.16);
        g.beginPath();
        g.moveTo(def.x + Math.cos(a) * r1, def.y + Math.sin(a) * r1 * 0.78);
        g.lineTo(def.x + Math.cos(midA) * (r2 * 0.65), def.y + Math.sin(midA) * (r2 * 0.65) * 0.78);
        g.lineTo(def.x + Math.cos(a) * r2, def.y + Math.sin(a) * r2 * 0.78);
        g.strokePath();
      }
      return;
    }

    if (def.kind === 'laser_pillar') {
      // Subtle floor range calibration halo & drop shadow
      g.fillStyle(0x0f172a, 0.36);
      g.fillEllipse(def.x, def.y + 8, 52, 34);
      g.lineStyle(1.5, 0xf43f5e, 0.18);
      g.strokeCircle(def.x, def.y, def.length);
      g.lineStyle(2, 0xfacc15, 0.35);
      g.strokeCircle(def.x, def.y, 26);
    }
  }

  private drawAnimatedWindPad(
    g: Phaser.GameObjects.Graphics,
    def: Extract<BiomeHazardDef, { kind: 'wind_pad' }>,
    boostFlash: number,
  ): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSec * 4.2 + def.x * 0.01);
    const spin = this.elapsedSec * (1.7 + boostFlash * 3.5);

    // Glowing emerald-gold concentric floral petals (6-petal solar bloom)
    const petals = 6;
    for (let i = 0; i < petals; i++) {
      const a = spin * 0.45 + (i * Math.PI * 2) / petals;
      const px = def.x + Math.cos(a) * (def.r * 0.44);
      const py = def.y + Math.sin(a) * (def.r * 0.44);
      g.fillStyle(i % 2 === 0 ? 0x34d399 : 0xfde047, 0.28 + pulse * 0.16 + boostFlash * 0.25);
      g.fillCircle(px, py, def.r * 0.24);
    }

    // Inner bright golden core
    g.fillStyle(0xfef08a, 0.42 + pulse * 0.25 + boostFlash * 0.3);
    g.fillCircle(def.x, def.y, def.r * (0.24 + pulse * 0.05));

    // Rotating air chevrons orbiting the wind pad
    const chevrons = 4;
    const orbitR = def.r * 0.74;
    g.lineStyle(3, 0xa7f3d0, 0.78 + boostFlash * 0.22);
    for (let i = 0; i < chevrons; i++) {
      const a = spin + (i * Math.PI * 2) / chevrons;
      const tangent = a + Math.PI / 2;
      const cx = def.x + Math.cos(a) * orbitR;
      const cy = def.y + Math.sin(a) * orbitR;
      const tipX = cx + Math.cos(tangent) * 10;
      const tipY = cy + Math.sin(tangent) * 10;
      const wing1X = cx + Math.cos(tangent + 2.45) * 9;
      const wing1Y = cy + Math.sin(tangent + 2.45) * 9;
      const wing2X = cx + Math.cos(tangent - 2.45) * 9;
      const wing2Y = cy + Math.sin(tangent - 2.45) * 9;

      g.beginPath();
      g.moveTo(wing1X, wing1Y);
      g.lineTo(tipX, tipY);
      g.lineTo(wing2X, wing2Y);
      g.strokePath();
    }

    // Expanding haste ripple on fresh trigger
    if (boostFlash > 0.02) {
      const expandR = def.r * (1 + (1 - boostFlash) * 0.55);
      g.lineStyle(3.5, 0xfde047, boostFlash * 0.85);
      g.strokeCircle(def.x, def.y, expandR);
    }
  }

  private drawAnimatedTidalRipples(
    g: Phaser.GameObjects.Graphics,
    def: Extract<BiomeHazardDef, { kind: 'tidal_water' }>,
  ): void {
    const left = def.x - def.w / 2 + 16;
    const right = def.x + def.w / 2 - 16;
    const bridgeLeft =
      def.bridgeX !== undefined && def.bridgeW !== undefined ? def.bridgeX - def.bridgeW / 2 - 8 : Infinity;
    const bridgeRight =
      def.bridgeX !== undefined && def.bridgeW !== undefined ? def.bridgeX + def.bridgeW / 2 + 8 : -Infinity;

    const rows = 3;
    const spacingX = 118;
    const drift = (this.elapsedSec * 36) % spacingX;

    for (let row = 0; row < rows; row++) {
      const ry = def.y - def.h * 0.28 + (row / (rows - 1)) * (def.h * 0.56);
      const rowOffset = row * 41;
      for (let rx = left + ((drift + rowOffset) % spacingX); rx < right - 34; rx += spacingX) {
        const segEnd = rx + 34;
        // Skip ripples overlapping the dry wooden bridge deck
        if (segEnd > bridgeLeft && rx < bridgeRight) continue;

        const waveBob = Math.sin(this.elapsedSec * 3.1 + rx * 0.03 + row) * 2.5;
        const alpha = 0.34 + 0.2 * Math.sin(this.elapsedSec * 2.4 + rx * 0.02 + row * 1.7);
        g.lineStyle(2.2, row === 1 ? 0xe0f2fe : 0x67e8f9, alpha);
        g.beginPath();
        g.moveTo(rx, ry + waveBob);
        g.lineTo(rx + 17, ry - waveBob);
        g.lineTo(segEnd, ry + waveBob);
        g.strokePath();
      }
    }
  }

  private drawAnimatedEmberVent(
    g: Phaser.GameObjects.Graphics,
    def: Extract<BiomeHazardDef, { kind: 'ember_vent' }>,
    phase: number,
  ): void {
    const warnStart = VENT_DORMANT_SEC;
    const eruptStart = VENT_DORMANT_SEC + VENT_WARNING_SEC;

    if (phase < warnStart) {
      // Dormant: smoldering orange core breathing inside volcanic cracks
      const breath = 0.5 + 0.5 * Math.sin(this.elapsedSec * 4.5 + def.x * 0.02);
      g.fillStyle(0xf97316, 0.34 + breath * 0.26);
      g.fillEllipse(def.x, def.y, def.r * (0.42 + breath * 0.08), def.r * (0.32 + breath * 0.06));
      g.fillStyle(0xfef08a, 0.32 + breath * 0.28);
      g.fillCircle(def.x, def.y, 8 + breath * 3);
      return;
    }

    if (phase < eruptStart) {
      // 1.0s warning telegraph: expanding crimson-amber ring & filling danger circle
      const p = (phase - warnStart) / VENT_WARNING_SEC;
      const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSec * 24);

      g.fillStyle(0xf97316, 0.16 + p * 0.24);
      g.fillCircle(def.x, def.y, def.r);

      g.fillStyle(0xff2a55, 0.2 + p * 0.34);
      g.fillCircle(def.x, def.y, def.r * (0.25 + p * 0.75));

      g.lineStyle(3.5, pulse > 0.5 ? 0xfef08a : 0xff2a55, 0.85);
      g.strokeCircle(def.x, def.y, def.r);

      g.lineStyle(2, 0xfb923c, 0.7);
      g.strokeCircle(def.x, def.y, def.r * (0.3 + p * 0.7));

      // Intense glowing lava core about to blow
      g.fillStyle(0xfef08a, 0.7 + p * 0.3);
      g.fillCircle(def.x, def.y, 11 + p * 8);
      return;
    }

    // 0.45s fiery eruption burst!
    const ep = (phase - eruptStart) / VENT_ERUPT_SEC;
    const fade = 1 - ep * 0.65;

    g.fillStyle(0xff2a55, 0.52 * fade);
    g.fillCircle(def.x, def.y, def.r * (0.98 + ep * 0.12));

    g.fillStyle(0xf97316, 0.74 * fade);
    g.fillCircle(def.x, def.y, def.r * (0.78 + ep * 0.08));

    g.fillStyle(0xfef08a, 0.9 * fade);
    g.fillCircle(def.x, def.y, def.r * (0.42 * (1 - ep * 0.35)));

    g.lineStyle(4, 0xfef08a, 0.9 * fade);
    g.strokeCircle(def.x, def.y, def.r * (0.9 + ep * 0.22));

    // Flying volcanic sparks
    for (let i = 0; i < 8; i++) {
      const a = i * (Math.PI / 4) + ep * 0.8 + def.y * 0.01;
      const sr = def.r * (0.35 + ep * 0.78);
      g.fillStyle(i % 2 === 0 ? 0xfef08a : 0xfb923c, fade);
      g.fillCircle(def.x + Math.cos(a) * sr, def.y + Math.sin(a) * sr, 4.5 * fade);
    }
  }

  private drawAnimatedLaserPillar(
    g: Phaser.GameObjects.Graphics,
    def: Extract<BiomeHazardDef, { kind: 'laser_pillar' }>,
    angle: number,
    ex: number,
    ey: number,
  ): void {
    const pulse = 0.5 + 0.5 * Math.sin(this.elapsedSec * 18 + def.x * 0.03);

    // Sweeping crimson laser beam (14px outer glow + bright red core + white-hot center)
    g.lineStyle(LASER_BEAM_WIDTH, 0xff2a55, 0.42 + pulse * 0.14);
    g.lineBetween(def.x, def.y, ex, ey);
    g.lineStyle(8, 0xf43f5e, 0.88);
    g.lineBetween(def.x, def.y, ex, ey);
    g.lineStyle(3, 0xffe4e6, 0.96);
    g.lineBetween(def.x, def.y, ex, ey);

    // Glowing impact tip flare
    g.fillStyle(0xff2a55, 0.48 + pulse * 0.2);
    g.fillCircle(ex, ey, 13 + pulse * 3);
    g.fillStyle(0xffe4e6, 0.92);
    g.fillCircle(ex, ey, 5.5);

    // Gleaming gold-and-slate modernist security pylon pedestal
    g.fillStyle(0x1e293b, 1);
    g.fillCircle(def.x, def.y, 21);
    g.lineStyle(3.5, 0xfacc15, 0.96);
    g.strokeCircle(def.x, def.y, 21);

    g.fillStyle(0x334155, 1);
    g.fillCircle(def.x, def.y, 14);
    g.lineStyle(1.5, 0xfef08a, 0.65);
    g.strokeCircle(def.x, def.y, 14);

    // Directional brass emitter barrel pointing along the laser beam
    const bx = def.x + Math.cos(angle) * 17;
    const by = def.y + Math.sin(angle) * 17;
    g.lineStyle(6, 0xeab308, 1);
    g.lineBetween(def.x, def.y, bx, by);

    // Pulsing crimson emitter core
    g.fillStyle(0xf43f5e, 0.95);
    g.fillCircle(def.x, def.y, 6.5);
    g.fillStyle(0xffe4e6, 0.85 + pulse * 0.15);
    g.fillCircle(def.x, def.y, 3);
  }

  destroy(): void {
    this.staticGfx?.destroy();
    this.animGfx?.destroy();
    this.beamGfx?.destroy();
    this.staticGfx = null;
    this.animGfx = null;
    this.beamGfx = null;
    this.hazards = [];
    this.windBoostMs = 0;
  }
}
