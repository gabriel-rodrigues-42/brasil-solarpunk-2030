import * as THREE from 'three';
import { getSkin, type SockSkinId } from '../skins';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width: number, height: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function makeFallbackTexture(hex: string, isColor: boolean): THREE.DataTexture {
  const c = new THREE.Color(hex);
  const data = new Uint8Array([
    Math.round(c.r * 255),
    Math.round(c.g * 255),
    Math.round(c.b * 255),
    255,
  ]);
  const tex = new THREE.DataTexture(data, 1, 1);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface KnitTextureSuite {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

export interface FeltTextureSuite {
  map: THREE.Texture;
  bumpMap: THREE.Texture;
}

let cachedKnit: KnitTextureSuite | null = null;
const cachedSkinMaps = new Map<SockSkinId, THREE.Texture>();
const cachedFelt = new Map<string, FeltTextureSuite>();
let cachedYarn: FeltTextureSuite | null = null;
let cachedHardHatTex: THREE.Texture | null = null;
let cachedEngineerTieTex: THREE.Texture | null = null;
const cachedFoeTex = new Map<string, THREE.Texture>();

/**
 * Cached 512x512 ribbed heather-gray knit PBR texture suite adapted from alex-3d
 * and optimized for web mobile (single shared allocation across the session).
 */
export function getRibbedKnitTextures(): KnitTextureSuite {
  if (cachedKnit) return cachedKnit;

  const size = 512;
  const colorCanvas = makeCanvas(size, size);
  const normalCanvas = makeCanvas(size, size);
  const roughCanvas = makeCanvas(size, size);

  if (!colorCanvas || !normalCanvas || !roughCanvas) {
    cachedKnit = {
      map: makeFallbackTexture('#9a9ea2', true),
      normalMap: makeFallbackTexture('#8080ff', false),
      roughnessMap: makeFallbackTexture('#e8e8e8', false),
    };
    return cachedKnit;
  }

  const rng = mulberry32(42071);
  const colorCtx = colorCanvas.getContext('2d')!;
  const normalCtx = normalCanvas.getContext('2d')!;
  const roughCtx = roughCanvas.getContext('2d')!;

  const colorImg = colorCtx.createImageData(size, size);
  const normalImg = normalCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  const numWales = 28;
  const numCourses = 84;
  const waleShade = new Float32Array(numWales);
  const courseShade = new Float32Array(numCourses);
  for (let i = 0; i < numWales; i++) waleShade[i] = (rng() - 0.5) * 14;
  for (let i = 0; i < numCourses; i++) courseShade[i] = (rng() - 0.5) * 10;

  const noiseRes = 64;
  const heatherGrid = new Float32Array(noiseRes * noiseRes);
  for (let i = 0; i < heatherGrid.length; i++) {
    const r = rng();
    heatherGrid[i] = r < 0.09 ? -1.4 : r > 0.91 ? 1.25 : (r - 0.5) * 1.1;
  }

  const sampleGrid = (gx: number, gy: number): number => {
    const x0 = ((Math.floor(gx) % noiseRes) + noiseRes) % noiseRes;
    const y0 = ((Math.floor(gy) % noiseRes) + noiseRes) % noiseRes;
    const x1 = (x0 + 1) % noiseRes;
    const y1 = (y0 + 1) % noiseRes;
    const fx = gx - Math.floor(gx);
    const fy = gy - Math.floor(gy);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = heatherGrid[y0 * noiseRes + x0];
    const b = heatherGrid[y0 * noiseRes + x1];
    const c = heatherGrid[y1 * noiseRes + x0];
    const d = heatherGrid[y1 * noiseRes + x1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const courseF = v * numCourses;
    const courseIdx = Math.floor(courseF) % numCourses;
    const cf = courseF - Math.floor(courseF);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp =
        0.08 * Math.sin(2 * Math.PI * (u * 3 + v * 2)) +
        0.04 * Math.cos(2 * Math.PI * (u * 5 - v * 3));
      const waleF = u * numWales + warp + numWales;
      const waleIdx = Math.floor(waleF) % numWales;
      const wf = waleF - Math.floor(waleF);

      const ribPhase = Math.sin(wf * Math.PI);
      const ribHeight = Math.pow(ribPhase, 0.72);
      const dxCenter = wf - 0.5;
      const legCenterOffset = Math.abs(dxCenter);
      const vStitchPhase = (cf + legCenterOffset * 1.18) % 1;
      const loopArch = Math.sin(vStitchPhase * Math.PI);
      const centerNotch = 1 - 0.42 * Math.exp(-Math.pow(dxCenter / 0.085, 2));
      const plyDir = dxCenter < 0 ? 1 : -1;
      const plyTwist = 0.5 + 0.5 * Math.sin((wf * 6.0 * plyDir + cf * 5.0) * Math.PI * 2);
      const fineFiber = (rng() - 0.5) * 0.055;

      const h = Math.max(
        0,
        Math.min(
          1,
          ribHeight * (0.58 + 0.34 * loopArch * centerNotch) + 0.07 * plyTwist * ribHeight + fineFiber,
        ),
      );
      const idx = y * size + x;
      heights[idx] = h;

      const heatherMacro = sampleGrid(u * 36, v * 36) * 14;
      const heatherMicro = sampleGrid(u * 96 + 19.3, v * 96 + 7.1) * 10;
      const ao = 0.72 + 0.28 * Math.pow(h, 0.75);
      const baseLuma =
        (134 + waleShade[waleIdx] * 0.55 + courseShade[courseIdx] * 0.45 + heatherMacro + heatherMicro) * ao;

      const r = Math.max(24, Math.min(234, baseLuma * 1.015));
      const g = Math.max(24, Math.min(234, baseLuma * 1.005));
      const b = Math.max(24, Math.min(232, baseLuma * 0.99));

      const p = idx * 4;
      colorImg.data[p] = r;
      colorImg.data[p + 1] = g;
      colorImg.data[p + 2] = b;
      colorImg.data[p + 3] = 255;

      const roughVal = Math.round((0.97 - 0.09 * h + (rng() - 0.5) * 0.03) * 255);
      roughImg.data[p] = roughVal;
      roughImg.data[p + 1] = roughVal;
      roughImg.data[p + 2] = roughVal;
      roughImg.data[p + 3] = 255;
    }
  }

  const strength = 1.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const tl = heights[ym * size + xm];
      const t = heights[ym * size + x];
      const tr = heights[ym * size + xp];
      const l = heights[y * size + xm];
      const r = heights[y * size + xp];
      const bl = heights[yp * size + xm];
      const b = heights[yp * size + x];
      const br = heights[yp * size + xp];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const p = (y * size + x) * 4;
      normalImg.data[p] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      normalImg.data[p + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      normalImg.data[p + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      normalImg.data[p + 3] = 255;
    }
  }

  colorCtx.putImageData(colorImg, 0, 0);
  normalCtx.putImageData(normalImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const configure = (canvas: HTMLCanvasElement, isColor: boolean): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.3, 2.0);
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  cachedKnit = {
    map: configure(colorCanvas, true),
    normalMap: configure(normalCanvas, false),
    roughnessMap: configure(roughCanvas, false),
  };
  return cachedKnit;
}

/**
 * Generates and caches a striped/tinted ribbed-knit diffuse map for any unlockable skin.
 * Reuses the exact same normalMap & roughnessMap from getRibbedKnitTextures().
 */
export function getSkinKnitMap(skinId: SockSkinId): THREE.Texture {
  if (skinId === 0) return getRibbedKnitTextures().map;
  const hit = cachedSkinMaps.get(skinId);
  if (hit) return hit;

  const skin = getSkin(skinId);
  const size = 256;
  const canvas = makeCanvas(size, size);
  if (!canvas) {
    const fb = makeFallbackTexture(skin.baseHex, true);
    cachedSkinMaps.set(skinId, fb);
    return fb;
  }

  const ctx = canvas.getContext('2d')!;
  const base = new THREE.Color(skin.baseHex);
  const stripeA = new THREE.Color(skin.stripeA);
  const stripeB = new THREE.Color(skin.stripeB);
  const rng = mulberry32(7100 + skinId * 131);

  ctx.fillStyle = skin.baseHex;
  ctx.fillRect(0, 0, size, size);

  const wales = 28;
  const courses = 64;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const band1 = v > 0.14 && v < 0.22;
    const band2 = v > 0.25 && v < 0.3;
    const band3 = v > 0.33 && v < 0.38;
    const rowColor = band1 || band3 ? stripeA : band2 ? stripeB : base;
    const courseWave = Math.sin(v * courses * Math.PI * 2) * 0.05;
    for (let x = 0; x < size; x += 2) {
      const u = x / size;
      const waleWave = Math.sin(u * wales * Math.PI * 2) * 0.065;
      const jitter = (rng() - 0.5) * 0.055;
      const lum = Math.max(0.65, Math.min(1.22, 0.96 + courseWave + waleWave + jitter));
      const r = Math.min(255, Math.round(rowColor.r * 255 * lum));
      const g = Math.min(255, Math.round(rowColor.g * 255 * lum));
      const b = Math.min(255, Math.round(rowColor.b * 255 * lum));
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, 2, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.3, 2.0);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedSkinMaps.set(skinId, tex);
  return tex;
}

/** Cached 256x256 matte felt textures (wine-red mouth interior, black eyebrows). */
export function getFeltTextures(baseHex: string, seed = 1337): FeltTextureSuite {
  const key = `${baseHex}:${seed}`;
  const hit = cachedFelt.get(key);
  if (hit) return hit;

  const size = 256;
  const colorCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  if (!colorCanvas || !bumpCanvas) {
    const fallback: FeltTextureSuite = {
      map: makeFallbackTexture(baseHex, true),
      bumpMap: makeFallbackTexture('#808080', false),
    };
    cachedFelt.set(key, fallback);
    return fallback;
  }

  const rng = mulberry32(seed);
  const baseColor = new THREE.Color(baseHex).convertLinearToSRGB();
  const rBase = Math.round(baseColor.r * 255);
  const gBase = Math.round(baseColor.g * 255);
  const bBase = Math.round(baseColor.b * 255);

  const colorCtx = colorCanvas.getContext('2d')!;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  colorCtx.fillStyle = `rgb(${rBase},${gBase},${bBase})`;
  colorCtx.fillRect(0, 0, size, size);
  bumpCtx.fillStyle = 'rgb(128,128,128)';
  bumpCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const len = 2 + rng() * 7;
    const ang = rng() * Math.PI * 2;
    const delta = (rng() - 0.5) * 32;
    const r = Math.max(0, Math.min(255, Math.round(rBase + delta)));
    const g = Math.max(0, Math.min(255, Math.round(gBase + delta * 0.75)));
    const b = Math.max(0, Math.min(255, Math.round(bBase + delta * 0.75)));
    colorCtx.strokeStyle = `rgba(${r},${g},${b},0.45)`;
    colorCtx.lineWidth = 0.9 + rng() * 0.9;
    colorCtx.beginPath();
    colorCtx.moveTo(x, y);
    colorCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    colorCtx.stroke();

    const bv = Math.max(0, Math.min(255, Math.round(128 + delta * 2.1)));
    bumpCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.42)`;
    bumpCtx.lineWidth = 1;
    bumpCtx.beginPath();
    bumpCtx.moveTo(x, y);
    bumpCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bumpCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  const suite: FeltTextureSuite = { map, bumpMap };
  cachedFelt.set(key, suite);
  return suite;
}

/** Cached twisted black wool yarn texture for Alex's 3 crown hair strands. */
export function getYarnTextures(): FeltTextureSuite {
  if (cachedYarn) return cachedYarn;

  const size = 128;
  const colorCanvas = makeCanvas(size, size);
  const bumpCanvas = makeCanvas(size, size);
  if (!colorCanvas || !bumpCanvas) {
    cachedYarn = {
      map: makeFallbackTexture('#181a1d', true),
      bumpMap: makeFallbackTexture('#808080', false),
    };
    return cachedYarn;
  }

  const rng = mulberry32(77812);
  const colorCtx = colorCanvas.getContext('2d')!;
  const bumpCtx = bumpCanvas.getContext('2d')!;
  colorCtx.fillStyle = '#17191c';
  colorCtx.fillRect(0, 0, size, size);
  bumpCtx.fillStyle = '#707070';
  bumpCtx.fillRect(0, 0, size, size);

  for (let i = -size; i < size * 2; i += 8) {
    colorCtx.strokeStyle = 'rgba(64,68,75,0.48)';
    colorCtx.lineWidth = 3;
    colorCtx.beginPath();
    colorCtx.moveTo(i, 0);
    colorCtx.lineTo(i + size * 0.7, size);
    colorCtx.stroke();

    bumpCtx.strokeStyle = 'rgba(220,220,220,0.65)';
    bumpCtx.lineWidth = 3.5;
    bumpCtx.beginPath();
    bumpCtx.moveTo(i, 0);
    bumpCtx.lineTo(i + size * 0.7, size);
    bumpCtx.stroke();
  }

  for (let i = 0; i < 900; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const l = 2 + rng() * 5;
    const a = rng() * Math.PI * 2;
    const v = 18 + Math.round(rng() * 34);
    colorCtx.strokeStyle = `rgba(${v},${v},${v + 2},0.45)`;
    colorCtx.lineWidth = 0.8;
    colorCtx.beginPath();
    colorCtx.moveTo(x, y);
    colorCtx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    colorCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1);
  map.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1);

  cachedYarn = { map, bumpMap };
  return cachedYarn;
}

/** Cached Brazilian Engineer white ABS hardhat shell texture with emerald + gold band. */
export function getHardHatTexture(): THREE.Texture {
  if (cachedHardHatTex) return cachedHardHatTex;

  const canvas = makeCanvas(512, 256);
  if (!canvas) {
    cachedHardHatTex = makeFallbackTexture('#f4f6f9', true);
    return cachedHardHatTex;
  }

  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.7, '#F2F5F8');
  grad.addColorStop(1, '#E2E8F0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#0E8A58';
  ctx.fillRect(0, Math.round(256 * (1 - 0.365)), 512, Math.round(256 * 0.068));
  ctx.fillStyle = '#E0B23A';
  ctx.fillRect(0, Math.round(256 * (1 - 0.39)), 512, Math.round(256 * 0.02));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  cachedHardHatTex = tex;
  return tex;
}

/** Cached matte woven white + emerald/gold striped tie texture for Engenheiro persona. */
export function getEngineerTieTexture(): THREE.Texture {
  if (cachedEngineerTieTex) return cachedEngineerTieTex;

  const size = 256;
  const canvas = makeCanvas(size, size);
  if (!canvas) {
    cachedEngineerTieTex = makeFallbackTexture('#ecefe9', true);
    return cachedEngineerTieTex;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ECEFE9';
  ctx.fillRect(0, 0, size, size);

  for (let i = -size; i < size * 2; i += 64) {
    ctx.strokeStyle = '#0E8A58';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.strokeStyle = '#D8B03C';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(i - 9, 0);
    ctx.lineTo(i + size - 9, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.5, 2.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedEngineerTieTex = tex;
  return tex;
}

/** Cached procedural textures for foes & satirical bosses. */
export function getFoeCanvasTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeatX = 1,
  repeatY = 1,
): THREE.Texture {
  const hit = cachedFoeTex.get(key);
  if (hit) return hit;

  const canvas = makeCanvas(width, height);
  if (!canvas) {
    const fb = makeFallbackTexture('#cccccc', true);
    cachedFoeTex.set(key, fb);
    return fb;
  }

  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedFoeTex.set(key, tex);
  return tex;
}
