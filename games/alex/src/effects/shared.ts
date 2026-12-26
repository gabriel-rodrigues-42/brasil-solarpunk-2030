import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface StageFeedback {
  shake: number;
  shakeSeed: number;
  zoomPunch: number;
}

export function createStageFeedback(): StageFeedback {
  return { shake: 0, shakeSeed: 0, zoomPunch: 0 };
}

export function addCameraShake(fb: StageFeedback, amount: number) {
  fb.shake = Math.min(0.42, Math.max(fb.shake, amount));
  fb.shakeSeed += 1.73;
}

export function addCameraZoom(fb: StageFeedback, amount: number) {
  fb.zoomPunch = Math.min(0.11, Math.max(fb.zoomPunch, amount));
}

export const HERO_PLAY_SCALE = 1.24;
export const MINION_PLAY_SCALE = 1.28;
export const BOSS_PLAY_SCALE = 1.18;

// Reusable read-only geometries (never auto-disposed; pass dispose={null} on meshes)
let _geoms: {
  circle: T.CircleGeometry;
  ringThin: T.RingGeometry;
  ringMedium: T.RingGeometry;
  ringWide: T.RingGeometry;
  plane: T.PlaneGeometry;
  box: T.BufferGeometry;
  sphereLow: T.SphereGeometry;
  octahedron: T.OctahedronGeometry;
  icosahedron: T.IcosahedronGeometry;
  torusThin: T.TorusGeometry;
  cone: T.ConeGeometry;
  cylinder: T.CylinderGeometry;
  arrow: T.BufferGeometry;
  slashArc: T.BufferGeometry;
} | null = null;

function buildSlashArcGeometry(): T.BufferGeometry {
  // Tapered sweeping crescent ribbon centered along +Z (matching Alex yaw)
  const segs = 18;
  const startAngle = -Math.PI * 0.56;
  const endAngle = Math.PI * 0.56;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = startAngle + (endAngle - startAngle) * u;
    const taper = Math.sin(u * Math.PI);
    const outerR = 1.0;
    const innerR = 1.0 - (0.1 + 0.42 * taper);
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);

    positions.push(sinA * innerR, 0, cosA * innerR);
    uvs.push(u, 0);
    positions.push(sinA * outerR, 0, cosA * outerR);
    uvs.push(u, 1);

    if (i < segs) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

let _softShadowTex: T.CanvasTexture | null = null;
export function getSoftShadowTexture(): T.CanvasTexture | null {
  if (_softShadowTex) return _softShadowTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 31);
  g.addColorStop(0.0, 'rgba(22, 12, 32, 0.46)');
  g.addColorStop(0.45, 'rgba(22, 12, 32, 0.28)');
  g.addColorStop(0.78, 'rgba(22, 12, 32, 0.08)');
  g.addColorStop(1.0, 'rgba(22, 12, 32, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = false;
  _softShadowTex = tex;
  return tex;
}

function buildArrowGeometry(): T.BufferGeometry {
  // Built so after rotateX(-PI/2) the tip points along +Z (matching actor forward)
  const shape = new T.Shape();
  shape.moveTo(0, -0.5);
  shape.lineTo(0.45, 0.15);
  shape.lineTo(0.18, 0.15);
  shape.lineTo(0.18, 0.5);
  shape.lineTo(-0.18, 0.5);
  shape.lineTo(-0.18, 0.15);
  shape.lineTo(-0.45, 0.15);
  shape.closePath();
  const geo = new T.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function getSharedGeometries() {
  if (!_geoms) {
    _geoms = {
      circle: new T.CircleGeometry(1, 24),
      ringThin: new T.RingGeometry(0.88, 1, 36),
      ringMedium: new T.RingGeometry(0.8, 1, 36),
      ringWide: new T.RingGeometry(0.68, 1, 36),
      plane: new T.PlaneGeometry(1, 1),
      box: new RoundedBoxGeometry(1, 1, 1, 2, 0.085),
      sphereLow: new T.SphereGeometry(1, 12, 10),
      octahedron: new T.OctahedronGeometry(1, 0),
      icosahedron: new T.IcosahedronGeometry(1, 0),
      torusThin: new T.TorusGeometry(1, 0.1, 6, 18),
      cone: new T.ConeGeometry(0.5, 1, 6),
      cylinder: new T.CylinderGeometry(0.5, 0.5, 1, 12),
      arrow: buildArrowGeometry(),
      slashArc: buildSlashArcGeometry(),
    };
  }
  return _geoms;
}

export interface LabelSpec {
  texture: T.CanvasTexture;
  worldWidth: number;
  worldHeight: number;
}

export function createBeaconLabelTexture(label: string, color: string): LabelSpec {
  const c = document.createElement('canvas');
  const h = 92;
  c.height = h;
  c.width = 512;
  const ctx = c.getContext('2d');
  let pillW = 300;
  if (ctx) {
    ctx.font = '800 34px Nunito, sans-serif';
    const textW = ctx.measureText(label).width;
    pillW = Math.min(488, Math.max(176, Math.ceil(textW + 74)));
    c.width = pillW + 20;

    // Re-apply font after canvas width resize
    ctx.font = '800 34px Nunito, sans-serif';
    const x = 10;
    const y = 10;
    const rw = pillW;
    const rh = h - 24;
    const r = rh / 2;

    // Soft drop shadow
    ctx.fillStyle = 'rgba(10, 26, 40, 0.45)';
    ctx.beginPath();
    ctx.roundRect(x, y + 6, rw, rh, r);
    ctx.fill();

    // Pill body
    ctx.fillStyle = 'rgba(18, 45, 66, 0.94)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(x, y, rw, rh, r);
    ctx.fill();
    ctx.stroke();

    // Subtle inner stitched accent line
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 249, 220, 0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.roundRect(x + 7, y + 7, rw - 14, rh - 14, Math.max(8, r - 7));
    ctx.stroke();
    ctx.restore();

    // Accent yarn dot on the left
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 26, y + rh / 2, 7, 0, Math.PI * 2);
    ctx.fill();

    // Label text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff9e4';
    ctx.fillText(label, x + rw / 2 + 8, y + rh / 2 + 1, rw - 54);
  }

  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.minFilter = T.LinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = false;

  const worldHeight = 0.56;
  const aspect = c.width / h;
  const worldWidth = Math.min(3.15, Math.max(1.45, worldHeight * aspect));

  return { texture, worldWidth, worldHeight };
}

export type HazardTextureKind = 'caution' | 'stamp' | 'flood' | 'camera' | 'conveyor' | 'clock';

const hazardTexCache = new Map<HazardTextureKind, T.CanvasTexture>();

export function getHazardTexture(kind: HazardTextureKind): T.CanvasTexture {
  const existing = hazardTexCache.get(kind);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  if (ctx) {
    if (kind === 'caution') {
      // Chapter 1: Construction yellow/dark diagonal stripes + crimson edge
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#271a10';
      for (let i = -256; i < 512; i += 48) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 24, 0);
        ctx.lineTo(i - 232, 256);
        ctx.lineTo(i - 256, 256);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(239, 35, 60, 0.32)';
      ctx.fillRect(0, 0, 256, 256);
    } else if (kind === 'stamp') {
      // Chapter 2: Bureaucratic red stamp box
      ctx.fillStyle = 'rgba(185, 28, 28, 0.34)';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#ff384c';
      ctx.lineWidth = 14;
      ctx.strokeRect(12, 12, 232, 232);
      ctx.lineWidth = 5;
      ctx.setLineDash([14, 10]);
      ctx.strokeRect(30, 30, 196, 196);
      ctx.setLineDash([]);
      ctx.save();
      ctx.translate(128, 128);
      ctx.rotate(-0.28);
      ctx.strokeStyle = 'rgba(255, 240, 235, 0.85)';
      ctx.lineWidth = 6;
      ctx.strokeRect(-96, -30, 192, 60);
      ctx.fillStyle = 'rgba(255, 240, 235, 0.9)';
      ctx.font = '900 34px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('NEGADO', 0, 2);
      ctx.restore();
    } else if (kind === 'flood') {
      // Chapter 3: Turbulent surge water waves with danger foam chevrons
      ctx.fillStyle = '#0e5a78';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(186, 244, 255, 0.85)';
      ctx.lineWidth = 10;
      for (let y = 26; y < 256; y += 52) {
        ctx.beginPath();
        for (let x = 0; x <= 256; x += 32) {
          const wy = y + Math.sin((x / 256) * Math.PI * 4) * 11;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      // Subtle flow chevrons
      ctx.strokeStyle = 'rgba(255, 245, 220, 0.72)';
      ctx.lineWidth = 8;
      for (let x = 44; x < 240; x += 84) {
        ctx.beginPath();
        ctx.moveTo(x - 16, 98);
        ctx.lineTo(x + 12, 128);
        ctx.lineTo(x - 16, 158);
        ctx.stroke();
      }
    } else if (kind === 'camera') {
      // Chapter 4: Studio viewfinder laser beam + scanlines
      ctx.fillStyle = 'rgba(236, 72, 153, 0.38)';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      for (let y = 0; y < 256; y += 20) {
        ctx.fillRect(0, y, 256, 5);
      }
      ctx.strokeStyle = '#ff2a78';
      ctx.lineWidth = 12;
      ctx.strokeRect(8, 8, 240, 240);
      // Viewfinder tick cross
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.85)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(128, 36);
      ctx.lineTo(128, 92);
      ctx.moveTo(128, 164);
      ctx.lineTo(128, 220);
      ctx.moveTo(36, 128);
      ctx.lineTo(92, 128);
      ctx.moveTo(164, 128);
      ctx.lineTo(220, 128);
      ctx.stroke();
    } else if (kind === 'conveyor') {
      // Chapter 5: Industrial belt with bold scrolling chevrons
      ctx.fillStyle = '#2d2926';
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 18;
      for (let y = -32; y < 290; y += 64) {
        ctx.beginPath();
        ctx.moveTo(28, y + 26);
        ctx.lineTo(128, y - 14);
        ctx.lineTo(228, y + 26);
        ctx.stroke();
      }
      // Side rail warning bands
      ctx.fillStyle = '#ff2d42';
      ctx.fillRect(0, 0, 18, 256);
      ctx.fillRect(238, 0, 18, 256);
    } else {
      // Chapter 6: Golden-crimson civic clock hand beam
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#dc2626');
      grad.addColorStop(0.5, '#facc15');
      grad.addColorStop(1, '#dc2626');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#fff9db';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 18, 244, 220);
      // Roman-style dial hash marks along centerline
      ctx.fillStyle = 'rgba(127, 29, 29, 0.65)';
      for (let x = 24; x < 256; x += 36) {
        ctx.fillRect(x, 108, 10, 40);
      }
    }
  }

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  hazardTexCache.set(kind, tex);
  return tex;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
