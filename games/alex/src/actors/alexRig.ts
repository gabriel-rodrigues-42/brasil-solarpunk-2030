import * as THREE from 'three';
import {
  getEngineerTieTexture,
  getFeltTextures,
  getHardHatTexture,
  getRibbedKnitTextures,
  getSkinKnitMap,
  getYarnTextures,
} from './textures';
import { getSkin, type SockSkinId } from '../skins';

export type AlexPersona = 0 | 1 | 2;

export interface AlexControlState {
  persona: AlexPersona;
  skin?: SockSkinId;
  moving: boolean;
  attack: number;
  hurt: boolean;
  speech?: number;
}

interface SockVertexMeta {
  restX: number;
  restY: number;
  restZ: number;
  theta: number;
  isUpper: boolean;
  mouthMask: number;
  jawWeight: number;
  upperTiltWeight: number;
  neckWeight: number;
  lipProximity: number;
}

interface HairStrandSpring {
  pivot: THREE.Group;
  angleX: number;
  angleZ: number;
  velX: number;
  velZ: number;
  stiffness: number;
  damping: number;
  phase: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Mobile-tuned tessellation preserving exact canonical alex-3d silhouette & watertight mouth
const MOUTH_HALF_ARC = 0.39 * Math.PI;
const RADIAL_SEGMENTS = 36;
const LOWER_ROWS = 16;
const UPPER_ROWS = 18;
const CAVITY_DEPTH_RINGS = 6;

// Rig normalization: plush rounded bottom dome rests cleanly at y = 0; total height ~2.3
const CUFF_BOTTOM_Y = -1.44;
const ALEX_WORLD_SCALE = 0.76;

/**
 * Evaluates Alex's canonical base sock silhouette radius & forward snout offset
 * (adapted from g-studio/packages/alex-3d & CHARACTER.md).
 */
function sampleSockRestPoint(y: number, theta: number, lipTuck: number): THREE.Vector3 {
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const frontFactor = Math.max(0, cosT);
  const sideFactor = Math.abs(sinT);

  let rx: number;
  let rz: number;
  let zCenter: number;

  if (y < -0.32) {
    const uNeck = smoothstep(-1.32, -0.32, y);
    rx = 0.525 - 0.045 * Math.sin(uNeck * Math.PI) - 0.02 * Math.pow(uNeck, 3);
    rz = 0.45 - 0.03 * Math.sin(uNeck * Math.PI);
    zCenter = -0.05 + 0.06 * Math.pow(uNeck, 2);
  } else if (y < 0.0) {
    const u = (y + 0.32) / 0.32;
    const s = u * u * (3 - 2 * u);
    rx = 0.505 + 0.215 * s;
    rz = 0.45 + 0.16 * s;
    zCenter = 0.01 + 0.13 * s;
  } else if (y < 0.42) {
    const u = y / 0.42;
    const cheekBulge = Math.sin(u * Math.PI * 0.85);
    rx = 0.72 + 0.055 * (cheekBulge - u * Math.sin(Math.PI * 0.85)) - 0.11 * Math.pow(u, 2.2);
    rz = 0.61 - 0.06 * u;
    zCenter = 0.14 - 0.12 * u;
  } else {
    const u = clamp((y - 0.42) / (1.28 - 0.42), 0, 1);
    const dome = Math.pow(Math.max(0, 1 - Math.pow(u, 2.15)), 0.52);
    rx = 0.61 * dome;
    rz = 0.55 * dome;
    zCenter = 0.02 - 0.08 * smoothstep(0, 0.75, u);
  }

  const snoutBand = Math.exp(-Math.pow((y - 0.04) / 0.38, 2));
  const snoutPush = 0.085 * snoutBand * Math.pow(frontFactor, 1.15);

  const cornerBand = Math.exp(-Math.pow((y - 0.02) / 0.2, 2));
  const cheekPinch = 0.04 * cornerBand * Math.pow(sideFactor, 2.6);

  const eyeDistL = Math.hypot(sinT * rx + 0.205, (y - 0.56) * 1.15);
  const eyeDistR = Math.hypot(sinT * rx - 0.205, (y - 0.56) * 1.15);
  const eyeSocket =
    (Math.exp(-Math.pow(eyeDistL / 0.21, 2)) + Math.exp(-Math.pow(eyeDistR / 0.21, 2))) *
    0.055 *
    smoothstep(0.15, 0.75, frontFactor);

  let wrinkle = 0;
  if (y < -0.18) {
    const neckEnv = smoothstep(-1.26, -1.0, y) * smoothstep(-0.15, -0.34, y);
    const fold1 = Math.sin(y * 23.0 + sinT * 1.45 + 0.5) * 0.017;
    const fold2 = Math.sin(y * 41.0 - sinT * 2.1 + 1.2) * 0.008;
    const diagonalCrease =
      Math.exp(-Math.pow((y + 0.62 - sinT * 0.09) / 0.07, 2)) *
      -0.024 *
      (0.5 + 0.5 * frontFactor);
    wrinkle = neckEnv * (fold1 + fold2 + diagonalCrease);
  }

  const browRidge =
    0.022 * Math.exp(-Math.pow((y - 0.76) / 0.11, 2)) * Math.pow(frontFactor, 1.8);

  const effRx = Math.max(0.0001, rx + cheekPinch + wrinkle);
  const effRz = Math.max(0.0001, rz + wrinkle);

  let x = sinT * effRx;
  let z = zCenter + cosT * effRz + snoutPush + browRidge - eyeSocket;

  const cushion = 1 - smoothstep(0.045, 0.165, Math.abs(y));
  z += 0.024 * cushion * frontFactor;
  if (lipTuck > 0) {
    const mask = smoothstep(MOUTH_HALF_ARC, MOUTH_HALF_ARC * 0.72, Math.abs(theta));
    const k = mask > 1e-5 ? lipTuck / mask : 0;
    const inset = mask * (1 - Math.cos(k * Math.PI * 0.5));
    z -= 0.133 * inset * (0.58 + 0.42 * frontFactor);
    x *= 1 - 0.045 * inset;
  }

  return new THREE.Vector3(x, y, z);
}

/** Sculpted 3D cut-felt eyebrow strip (arched left, straight horizontal right). */
function buildFeltEyebrowGeometry(
  points: THREE.Vector3[],
  heightProfile: (t: number) => number,
  thickness = 0.056,
  segments = 14,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const crossPts = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const up = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const center = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPoint(t, center);
    curve.getTangent(t, tangent).normalize();

    normal.crossVectors(up, tangent);
    if (normal.lengthSq() < 1e-4) normal.set(0, 0, 1);
    normal.normalize();
    if (normal.z < 0) normal.negate();
    side.crossVectors(tangent, normal).normalize();

    const endCap = Math.min(
      1,
      Math.sin(Math.min(0.5, t) * Math.PI) * 3.2,
      Math.sin(Math.min(0.5, 1 - t) * Math.PI) * 3.2,
    );
    const endScale = 0.35 + 0.65 * Math.pow(clamp(endCap, 0, 1), 0.45);
    const halfH = heightProfile(t) * 0.5 * endScale;
    const halfD = thickness * 0.5 * endScale;

    for (let j = 0; j <= crossPts; j++) {
      const a = (j / crossPts) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sqC = Math.sign(ca) * Math.pow(Math.abs(ca), 0.68);
      const sqS = Math.sign(sa) * Math.pow(Math.abs(sa), 0.68);

      const px = center.x + side.x * (sqS * halfH) + normal.x * (sqC * halfD);
      const py = center.y + side.y * (sqS * halfH) + normal.y * (sqC * halfD);
      positions.push(px, py, halfD * (1 + sqC));
      uvs.push(t * 2.5, j / crossPts);
    }
  }

  const ringStride = crossPts + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < crossPts; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }
  const tail = segments * ringStride;
  for (let j = 1; j < crossPts - 1; j++) {
    indices.push(0, j, j + 1, tail, tail + j + 1, tail + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('rest', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Single-mesh mobile-optimized twisted black wool yarn strand with helical ply ripples. */
function buildTwistedYarnStrandGeometry(
  spinePoints: THREE.Vector3[],
  baseRadius: number,
  twistTurns: number,
): THREE.BufferGeometry {
  const spine = new THREE.CatmullRomCurve3(spinePoints);
  const steps = 20;
  const radial = 7;
  const frames = spine.computeFrenetFrames(steps, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const v = new THREE.Vector3();

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = spine.getPoint(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const taper = t > 0.88 ? Math.max(0.18, 1 - ((t - 0.88) / 0.12) * 0.82) : 1.0;

    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      // 2-ply braided silhouette modulation along the strand
      const plyWave = 0.82 + 0.24 * Math.cos(2 * a - t * Math.PI * 2 * twistTurns);
      const r = baseRadius * 1.45 * plyWave * taper;
      v.copy(p)
        .addScaledVector(N, Math.cos(a) * r)
        .addScaledVector(B, Math.sin(a) * r);
      positions.push(v.x, v.y, v.z);
      uvs.push(t * 4, j / radial);
    }
  }

  const stride = radial + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createWayfarerLensPath(
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  side: -1 | 1,
): THREE.Path {
  const path = new THREE.Path();
  const topOutX = cx + side * halfW * 1.05;
  const topInX = cx - side * halfW * 0.92;
  const botOutX = cx + side * halfW * 0.86;
  const botInX = cx - side * halfW * 0.78;
  const topY = cy + halfH * 0.94;
  const botY = cy - halfH * 1.02;

  path.moveTo(topInX, topY - 0.01);
  path.quadraticCurveTo(cx, topY + 0.018, topOutX, topY + 0.008);
  path.quadraticCurveTo(topOutX + side * 0.025, cy, botOutX, botY + 0.02);
  path.quadraticCurveTo(cx, botY - 0.025, botInX, botY + 0.015);
  path.quadraticCurveTo(topInX - side * 0.02, cy + 0.02, topInX, topY - 0.01);
  return path;
}

function buildCoolSunglasses(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Alex_CoolSunglasses';

  const frameMat = new THREE.MeshStandardMaterial({
    color: '#14161a',
    roughness: 0.22,
    metalness: 0.14,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: '#080a0e',
    roughness: 0.24,
    metalness: 0.22,
    transparent: true,
    opacity: 0.94,
  });
  const rivetMat = new THREE.MeshStandardMaterial({
    color: '#e5ebf2',
    metalness: 0.48,
    roughness: 0.24,
  });
  disposables.push(frameMat, lensMat, rivetMat);

  const frameShape = new THREE.Shape();
  frameShape.moveTo(-0.48, 0.115);
  frameShape.quadraticCurveTo(-0.24, 0.135, -0.055, 0.095);
  frameShape.quadraticCurveTo(0, 0.112, 0.055, 0.095);
  frameShape.quadraticCurveTo(0.24, 0.135, 0.48, 0.115);
  frameShape.quadraticCurveTo(0.51, 0.07, 0.46, -0.03);
  frameShape.quadraticCurveTo(0.41, -0.155, 0.255, -0.155);
  frameShape.quadraticCurveTo(0.11, -0.15, 0.065, -0.03);
  frameShape.quadraticCurveTo(0, 0.035, -0.065, -0.03);
  frameShape.quadraticCurveTo(-0.11, -0.15, -0.255, -0.155);
  frameShape.quadraticCurveTo(-0.41, -0.155, -0.46, -0.03);
  frameShape.quadraticCurveTo(-0.51, 0.07, -0.48, 0.115);

  frameShape.holes.push(
    createWayfarerLensPath(-0.255, -0.015, 0.16, 0.105, -1),
    createWayfarerLensPath(0.255, -0.015, 0.16, 0.105, 1),
  );

  const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 1,
    curveSegments: 8,
  });
  frameGeo.center();
  const fPos = frameGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    fPos.setZ(i, fPos.getZ(i) - x * x * 0.34);
  }
  frameGeo.computeVertexNormals();
  disposables.push(frameGeo);

  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  frameMesh.castShadow = true;
  group.add(frameMesh);

  const rivetGeo = new THREE.CapsuleGeometry(0.008, 0.015, 3, 6);
  rivetGeo.rotateZ(Math.PI / 2);
  disposables.push(rivetGeo);

  for (const side of [-1, 1] as const) {
    const lensPath = createWayfarerLensPath(side * 0.255, -0.015, 0.168, 0.11, side);
    const lensGeo = new THREE.ShapeGeometry(new THREE.Shape(lensPath.getPoints(12)));
    const lPos = lensGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < lPos.count; i++) {
      const x = lPos.getX(i);
      lPos.setZ(i, 0.002 - x * x * 0.34);
    }
    lensGeo.computeVertexNormals();
    disposables.push(lensGeo);
    group.add(new THREE.Mesh(lensGeo, lensMat));

    const rivet = new THREE.Mesh(rivetGeo, rivetMat);
    rivet.position.set(side * 0.445, 0.082, 0.028 - 0.445 * 0.445 * 0.34);
    group.add(rivet);

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.46, 0.075, -0.065),
      new THREE.Vector3(side * 0.59, 0.085, -0.26),
      new THREE.Vector3(side * 0.635, 0.08, -0.56),
      new THREE.Vector3(side * 0.56, -0.02, -0.84),
    ]);
    const armGeo = new THREE.TubeGeometry(armCurve, 12, 0.019, 6, false);
    disposables.push(armGeo);
    const armMesh = new THREE.Mesh(armGeo, frameMat);
    armMesh.castShadow = true;
    group.add(armMesh);
  }

  group.position.set(0, 0.004, 0.115);
  group.rotation.x = 0.09;
  return group;
}

function buildWiseGoldGlasses(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Alex_WiseGoldGlasses';

  const goldMat = new THREE.MeshStandardMaterial({
    color: '#f2c95c',
    emissive: '#3d2a06',
    emissiveIntensity: 0.22,
    metalness: 0.48,
    roughness: 0.24,
  });
  const clearLensMat = new THREE.MeshStandardMaterial({
    color: '#e8f6f4',
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  disposables.push(goldMat, clearLensMat);

  const ringRadius = 0.165;
  const wireRadius = 0.014;
  const eyeOffsetX = 0.22;

  const rimGeo = new THREE.TorusGeometry(ringRadius, wireRadius, 8, 24);
  const lensGeo = new THREE.CircleGeometry(ringRadius - wireRadius * 0.5, 20);
  disposables.push(rimGeo, lensGeo);

  const addWire = (pts: THREE.Vector3[], radius: number): void => {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 4, radius, 6, false);
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, goldMat);
    mesh.castShadow = true;
    group.add(mesh);
  };

  for (const side of [-1, 1] as const) {
    const rimHolder = new THREE.Group();
    rimHolder.position.set(side * eyeOffsetX, 0, -0.02);
    rimHolder.rotation.y = side * 0.14;
    const rim = new THREE.Mesh(rimGeo, goldMat);
    rim.castShadow = true;
    rimHolder.add(rim, new THREE.Mesh(lensGeo, clearLensMat));
    group.add(rimHolder);

    const outerX = side * (eyeOffsetX + ringRadius * 0.98);
    addWire(
      [
        new THREE.Vector3(outerX, 0.025, -0.04),
        new THREE.Vector3(side * 0.545, 0.055, -0.25),
        new THREE.Vector3(side * 0.605, 0.068, -0.56),
        new THREE.Vector3(side * 0.52, -0.05, -0.86),
      ],
      0.011,
    );
  }

  addWire(
    [
      new THREE.Vector3(-0.06, 0.026, 0.0),
      new THREE.Vector3(-0.03, 0.056, 0.018),
      new THREE.Vector3(0.03, 0.056, 0.018),
      new THREE.Vector3(0.06, 0.026, 0.0),
    ],
    0.012,
  );

  group.position.set(0, 0.016, 0.145);
  group.rotation.x = 0.06;
  return group;
}

function buildEngineerHardHat(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Alex_EngineerHardHat';

  const shellMat = new THREE.MeshStandardMaterial({
    map: getHardHatTexture(),
    roughness: 0.28,
    metalness: 0.06,
  });
  const emeraldMat = new THREE.MeshStandardMaterial({
    color: '#0E8A58',
    roughness: 0.34,
    metalness: 0.1,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#f0c243',
    emissive: '#382605',
    emissiveIntensity: 0.18,
    roughness: 0.26,
    metalness: 0.45,
  });
  const linerMat = new THREE.MeshStandardMaterial({
    color: '#14181F',
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  disposables.push(shellMat, emeraldMat, goldMat, linerMat);

  const rings = 16;
  const segs = 28;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rings; r++) {
    const v = r / rings;
    let baseRadius: number;
    let baseY: number;

    if (v <= 0.25) {
      const u = v / 0.25;
      baseRadius = THREE.MathUtils.lerp(0.62, 0.525, u);
      baseY = 0.036 * Math.sin(u * Math.PI * 0.5);
    } else {
      const u = (v - 0.25) / 0.75;
      const phi = u * (Math.PI * 0.5);
      baseRadius = 0.525 * Math.cos(phi);
      baseY = 0.036 + 0.48 * Math.sin(phi);
    }

    for (let s = 0; s <= segs; s++) {
      const uS = s / segs;
      const theta = uS * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let visorPush = 0;
      let visorDrop = 0;
      if (v <= 0.25) {
        const edge = 1 - v / 0.25;
        const frontMask = Math.pow(Math.max(0, cosT), 1.9);
        visorPush = 0.28 * frontMask * Math.pow(edge, 1.1);
        visorDrop = -0.022 * frontMask * edge + 0.016 * Math.max(0, cosT) * (1 - edge);
      }

      const rLocal = baseRadius + visorPush;
      const x = sinT * rLocal * 1.04;
      const z = cosT * rLocal * 1.01;
      let py = baseY + visorDrop;

      py +=
        0.042 *
        Math.pow(Math.max(0, cosT), 2.2) *
        (1 - smoothstep(0.14, 0.42, v));

      if (v > 0.28) {
        const absSin = Math.abs(sinT);
        const plateauRib = 1 - smoothstep(0.1, 0.26, absSin);
        const domeEnv = Math.sin(((v - 0.28) / 0.72) * Math.PI * 0.92);
        py += 0.04 * plateauRib * domeEnv;
      }

      positions.push(x, py, z);
      uvs.push(uS, v);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = r * stride + (s + 1);
      const d = (r + 1) * stride + s;
      const e = (r + 1) * stride + (s + 1);
      indices.push(a, b, d, b, e, d);
    }
  }

  const helmetGeo = new THREE.BufferGeometry();
  helmetGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  helmetGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  helmetGeo.setIndex(indices);
  helmetGeo.computeVertexNormals();
  disposables.push(helmetGeo);

  const helmetMesh = new THREE.Mesh(helmetGeo, shellMat);
  helmetMesh.castShadow = true;
  helmetMesh.receiveShadow = true;
  group.add(helmetMesh);

  const badgeGeo = new THREE.BoxGeometry(0.17, 0.088, 0.024);
  const badgeTrimGeo = new THREE.BoxGeometry(0.125, 0.026, 0.028);
  const innerCapGeo = new THREE.CircleGeometry(0.52, 20);
  innerCapGeo.rotateX(Math.PI / 2);
  innerCapGeo.scale(1.03, 1, 1);
  disposables.push(badgeGeo, badgeTrimGeo, innerCapGeo);

  const badge = new THREE.Mesh(badgeGeo, emeraldMat);
  badge.position.set(0, 0.265, 0.495);
  badge.rotation.x = -0.36;
  group.add(badge);

  const badgeTrim = new THREE.Mesh(badgeTrimGeo, goldMat);
  badgeTrim.position.set(0, 0.265, 0.499);
  badgeTrim.rotation.x = -0.36;
  group.add(badgeTrim);

  const innerCap = new THREE.Mesh(innerCapGeo, linerMat);
  innerCap.position.y = 0.052;
  group.add(innerCap);

  group.position.set(0, -0.158, -0.012);
  group.rotation.set(0.032, 0, 0);
  group.scale.setScalar(1.06);
  return group;
}

function buildEngineerTie(disposables: Array<{ dispose: () => void }>): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Alex_EngineerTie';

  const tieMat = new THREE.MeshStandardMaterial({
    map: getEngineerTieTexture(),
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  disposables.push(tieMat);

  const bandPts: THREE.Vector3[] = [];
  const bandSteps = 22;
  for (let i = 0; i < bandSteps; i++) {
    const t = (i / bandSteps) * Math.PI * 2;
    const x = Math.sin(t) * 0.525;
    const z = Math.cos(t) * 0.467 - 0.004;
    const front = Math.max(0, Math.cos(t));
    const y = 0.042 - 0.088 * Math.pow(front, 1.75);
    bandPts.push(new THREE.Vector3(x, y, z));
  }
  const bandGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bandPts, true), 26, 0.032, 6, true);
  disposables.push(bandGeo);
  const bandMesh = new THREE.Mesh(bandGeo, tieMat);
  bandMesh.castShadow = true;
  group.add(bandMesh);

  const knotGeo = new THREE.CylinderGeometry(0.078, 0.052, 0.135, 8);
  knotGeo.scale(1.08, 1, 0.65);
  disposables.push(knotGeo);
  const knotMesh = new THREE.Mesh(knotGeo, tieMat);
  knotMesh.position.set(0, -0.055, 0.495);
  knotMesh.rotation.x = 0.1;
  knotMesh.castShadow = true;
  group.add(knotMesh);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.052, 0);
  bladeShape.lineTo(0.052, 0);
  bladeShape.lineTo(0.132, -0.43);
  bladeShape.lineTo(0, -0.56);
  bladeShape.lineTo(-0.132, -0.43);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 1,
  });
  disposables.push(bladeGeo);
  const bladeMesh = new THREE.Mesh(bladeGeo, tieMat);
  bladeMesh.position.set(0, -0.095, 0.49);
  bladeMesh.rotation.x = -0.04;
  bladeMesh.castShadow = true;
  group.add(bladeMesh);

  return group;
}

/**
 * Mobile-optimized, elastic, expressive 3D Alex sock-puppet rig for isometric gameplay.
 * Feet rest at y = 0, height ~2.3, facing +Z.
 */
export class AlexGameRig {
  public readonly root = new THREE.Group();
  private readonly elasticPivot = new THREE.Group();
  private readonly rigOffset = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly neckRig = new THREE.Group();
  private readonly upperHeadRig = new THREE.Group();

  private readonly sockGeometry: THREE.BufferGeometry;
  private readonly sockMeta: SockVertexMeta[] = [];
  private readonly lowerRimIndices: number[] = [];
  private readonly upperRimIndices: number[] = [];

  private readonly cavityGeometry: THREE.BufferGeometry;
  private readonly cavityMesh: THREE.Mesh;
  private readonly cavityMouthCols: number[] = [];
  private readonly cavityLowerVerts: number[][] = [];
  private readonly cavityUpperVerts: number[][] = [];

  private readonly leftEyePivot = new THREE.Group();
  private readonly rightEyePivot = new THREE.Group();
  private readonly leftPupilMesh: THREE.Mesh;
  private readonly rightPupilMesh: THREE.Mesh;
  private readonly leftUpperLid = new THREE.Group();
  private readonly rightUpperLid = new THREE.Group();
  private readonly leftLowerLid = new THREE.Group();
  private readonly rightLowerLid = new THREE.Group();

  private readonly leftBrowPivot = new THREE.Group();
  private readonly rightBrowPivot = new THREE.Group();
  private readonly hairGroup = new THREE.Group();
  private readonly hairStrands: HairStrandSpring[] = [];

  private readonly coolGlasses: THREE.Group;
  private readonly wiseGlasses: THREE.Group;
  private readonly engineerHardHat: THREE.Group;
  private readonly engineerTie: THREE.Group;

  private readonly sockMaterial: THREE.MeshStandardMaterial;
  private readonly cuffTrimMaterial: THREE.MeshStandardMaterial;
  private readonly stitchMaterial: THREE.MeshStandardMaterial;
  private lastSkin: SockSkinId = 0;
  private readonly flashMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly disposables: Array<{ dispose: () => void }> = [];

  // Animation & cached deformation state
  private elapsed = 0;
  private walkPhase = 0;
  private moveBlend = 0;
  private hurtBlend = 0;
  private popTimer = 0;
  private lastPersona: AlexPersona = 0;

  private blinkTimer = 1.8;
  private blinkProgress = -1;
  private pendingDoubleBlink = false;

  private prevJaw = -1;
  private prevLipRound = -1;
  private prevSmile = -99;
  private prevCollared = false;
  private prevBrowL = -99;
  private prevBrowR = -99;
  private prevTiltL = -99;
  private prevTiltR = -99;
  private prevHeadwear = false;

  private prevPitch = 0;
  private prevRoll = 0;
  private prevBounce = 0;

  private readonly flashColor = new THREE.Color('#ff3d3d');

  constructor(initialPersona: AlexPersona = 0) {
    this.root.name = 'AlexRoot';
    this.elasticPivot.name = 'AlexElasticPivot';
    this.rigOffset.name = 'AlexScaleOffset';

    // Feet at y = 0, scaled so total height is ~2.3
    this.rigOffset.scale.setScalar(ALEX_WORLD_SCALE);
    this.rigOffset.position.y = -CUFF_BOTTOM_Y * ALEX_WORLD_SCALE;

    this.root.add(this.elasticPivot);
    this.elasticPivot.add(this.rigOffset);
    this.rigOffset.add(this.bodyGroup);
    this.bodyGroup.add(this.neckRig);
    this.bodyGroup.add(this.upperHeadRig);

    const knitTex = getRibbedKnitTextures();
    const feltWine = getFeltTextures('#8c142c', 2026);
    const feltBlack = getFeltTextures('#181a1d', 3037);
    const yarnTex = getYarnTextures();

    this.sockMaterial = new THREE.MeshStandardMaterial({
      color: '#c2c5c8',
      map: knitTex.map,
      normalMap: knitTex.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: knitTex.roughnessMap,
      roughness: 0.94,
      metalness: 0.0,
    });
    this.disposables.push(this.sockMaterial);
    this.flashMaterials.push(this.sockMaterial);

    this.sockGeometry = this.buildSockGeometry();
    this.disposables.push(this.sockGeometry);
    const sockMesh = new THREE.Mesh(this.sockGeometry, this.sockMaterial);
    sockMesh.castShadow = true;
    sockMesh.receiveShadow = true;
    this.bodyGroup.add(sockMesh);

    const cavityMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: feltWine.map,
      bumpMap: feltWine.bumpMap,
      bumpScale: 0.015,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    this.disposables.push(cavityMat);

    this.cavityGeometry = this.buildMouthCavityGeometry();
    this.disposables.push(this.cavityGeometry);
    this.cavityMesh = new THREE.Mesh(this.cavityGeometry, cavityMat);
    this.bodyGroup.add(this.cavityMesh);

    // Plush rounded knitted sock base + stitched cuff rib (no hollow cut bottom!)
    const baseDomeGeo = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58);
    baseDomeGeo.scale(0.525, 0.27, 0.455);
    this.disposables.push(baseDomeGeo);
    const baseDome = new THREE.Mesh(baseDomeGeo, this.sockMaterial);
    baseDome.position.set(0, -1.21, -0.05);
    baseDome.castShadow = true;
    baseDome.receiveShadow = true;
    this.neckRig.add(baseDome);

    const cuffTrimGeo = new THREE.TorusGeometry(0.495, 0.045, 10, 28);
    cuffTrimGeo.rotateX(Math.PI / 2);
    cuffTrimGeo.scale(1.06, 1, 0.91);
    const cuffTrimMat = new THREE.MeshStandardMaterial({
      color: '#464a50',
      map: knitTex.map,
      normalMap: knitTex.normalMap,
      roughness: 0.96,
      metalness: 0.0,
    });
    this.cuffTrimMaterial = cuffTrimMat;
    this.disposables.push(cuffTrimGeo, cuffTrimMat);
    const cuffTrim = new THREE.Mesh(cuffTrimGeo, cuffTrimMat);
    cuffTrim.position.set(0, -1.19, -0.05);
    cuffTrim.castShadow = true;
    this.neckRig.add(cuffTrim);

    // Handcrafted golden-cream running stitches around the plush base seam
    const stitchGeo = new THREE.CapsuleGeometry(0.017, 0.055, 4, 6);
    stitchGeo.rotateZ(Math.PI / 2);
    const stitchMat = new THREE.MeshStandardMaterial({
      color: '#f5dc99',
      roughness: 0.85,
      metalness: 0.0,
    });
    this.stitchMaterial = stitchMat;
    this.disposables.push(stitchGeo, stitchMat);
    const stitchCount = 12;
    for (let i = 0; i < stitchCount; i++) {
      const a = (i / stitchCount) * Math.PI * 2;
      const stitch = new THREE.Mesh(stitchGeo, stitchMat);
      stitch.position.set(Math.sin(a) * 0.535, -1.19, -0.05 + Math.cos(a) * 0.462);
      stitch.rotation.y = a;
      this.neckRig.add(stitch);
    }

    // Eyes & sliding knit eyelids
    const { leftPupil, rightPupil } = this.buildEyesAndEyelids(this.sockMaterial);
    this.leftPupilMesh = leftPupil;
    this.rightPupilMesh = rightPupil;

    // Asymmetrical black felt eyebrows
    this.buildAsymmetricEyebrows(feltBlack.map, feltBlack.bumpMap);

    // 3 springy twisted black wool yarn strands
    this.buildHairStrands(yarnTex.map, yarnTex.bumpMap);

    // Attachment sockets matching alex-3d
    const eyesSocket = new THREE.Group();
    eyesSocket.position.set(0, 0.365, 0.625);
    this.upperHeadRig.add(eyesSocket);

    const headSocket = new THREE.Group();
    headSocket.position.set(0, 1.12, -0.03);
    this.upperHeadRig.add(headSocket);

    const neckSocket = new THREE.Group();
    neckSocket.position.set(0, -0.61, -0.02);
    this.neckRig.add(neckSocket);

    // Pre-build all 3 persona accessories (zero allocation on persona swap!)
    this.coolGlasses = buildCoolSunglasses(this.disposables);
    this.wiseGlasses = buildWiseGoldGlasses(this.disposables);
    this.engineerHardHat = buildEngineerHardHat(this.disposables);
    this.engineerTie = buildEngineerTie(this.disposables);

    eyesSocket.add(this.coolGlasses, this.wiseGlasses);
    headSocket.add(this.engineerHardHat);
    neckSocket.add(this.engineerTie);

    this.lastPersona = initialPersona;
    this.applyPersonaVisibility(initialPersona);

    // Commit initial rest deformation immediately
    this.update(0.016, {
      persona: initialPersona,
      moving: false,
      attack: 0,
      hurt: false,
    });
  }

  private applyPersonaVisibility(persona: AlexPersona): void {
    this.coolGlasses.visible = persona === 0;
    this.wiseGlasses.visible = persona === 1;
    this.engineerHardHat.visible = persona === 2;
    this.engineerTie.visible = persona === 2;
    this.hairGroup.visible = persona !== 2;
  }

  private applySkin(skinId: SockSkinId): void {
    const skin = getSkin(skinId);
    this.sockMaterial.map = getSkinKnitMap(skin.id);
    this.sockMaterial.color.set(skin.id === 0 ? '#c2c5c8' : '#ffffff');
    this.sockMaterial.roughness = skin.roughness;
    this.sockMaterial.metalness = skin.metalness;
    this.sockMaterial.needsUpdate = true;
    this.cuffTrimMaterial.color.set(skin.cuffHex);
    this.stitchMaterial.color.set(skin.stitchHex);
  }

  private buildSockGeometry(): THREE.BufferGeometry {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const cols = RADIAL_SEGMENTS + 1;

    const lowerYs: Array<{ y: number; tuck: number }> = [];
    for (let r = 0; r <= LOWER_ROWS; r++) {
      if (r <= LOWER_ROWS - 3) {
        const u = r / (LOWER_ROWS - 3);
        const y = -1.32 + 1.268 * Math.pow(u, 0.88);
        lowerYs.push({ y, tuck: 0 });
      } else {
        const k = (r - (LOWER_ROWS - 3)) / 3;
        const y = -0.052 + 0.052 * Math.sin(k * Math.PI * 0.5);
        lowerYs.push({ y, tuck: k });
      }
    }

    for (let r = 0; r <= LOWER_ROWS; r++) {
      const { y, tuck } = lowerYs[r];
      const isRim = r === LOWER_ROWS;
      for (let c = 0; c <= RADIAL_SEGMENTS; c++) {
        const u = c / RADIAL_SEGMENTS;
        const theta = (u - 0.5) * Math.PI * 2;
        const absT = Math.abs(theta);
        const mouthMask = smoothstep(MOUTH_HALF_ARC, MOUTH_HALF_ARC * 0.72, absT);
        const effTuck = tuck * mouthMask;
        const mouthCreaseTilt = 0.018 * Math.sin(theta) * smoothstep(-0.35, 0.0, y);
        const p = sampleSockRestPoint(y + mouthCreaseTilt, theta, effTuck);

        const vertIdx = positions.length / 3;
        positions.push(p.x, p.y, p.z);
        const vCoord = (y + 1.32) / 2.62 - effTuck * 0.04;
        uvs.push(u * 2.0, vCoord * 1.9);

        const frontArc = smoothstep(MOUTH_HALF_ARC, MOUTH_HALF_ARC * 0.35, absT);
        const jawY = smoothstep(-0.56, -0.04, y);
        const cornerPin = smoothstep(MOUTH_HALF_ARC, MOUTH_HALF_ARC * 0.52, absT);
        const jawWeight = jawY * (0.28 * frontArc + 0.72 * cornerPin);
        const neckWeight = smoothstep(-1.25, -0.82, y) * smoothstep(-0.18, -0.52, y);
        const lipProximity = smoothstep(-0.22, -0.01, y) * mouthMask;

        this.sockMeta.push({
          restX: p.x,
          restY: p.y,
          restZ: p.z,
          theta,
          isUpper: false,
          mouthMask,
          jawWeight,
          upperTiltWeight: 0,
          neckWeight,
          lipProximity,
        });
        if (isRim) this.lowerRimIndices.push(vertIdx);
      }
    }

    for (let r = 0; r < LOWER_ROWS; r++) {
      for (let c = 0; c < RADIAL_SEGMENTS; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }

    const upperYs: Array<{ y: number; tuck: number }> = [];
    for (let r = 0; r <= UPPER_ROWS; r++) {
      if (r < 3) {
        const k = 1 - r / 3;
        const y = 0.052 - 0.052 * Math.sin(k * Math.PI * 0.5);
        upperYs.push({ y, tuck: k });
      } else {
        const u = (r - 3) / (UPPER_ROWS - 3);
        const y = 0.052 + 1.228 * Math.pow(u, 1.05);
        upperYs.push({ y, tuck: 0 });
      }
    }

    const upperBaseOffset = positions.length / 3;
    for (let r = 0; r <= UPPER_ROWS; r++) {
      const { y, tuck } = upperYs[r];
      const isRim = r === 0;
      for (let c = 0; c <= RADIAL_SEGMENTS; c++) {
        const u = c / RADIAL_SEGMENTS;
        const theta = (u - 0.5) * Math.PI * 2;
        const absT = Math.abs(theta);
        const mouthMask = smoothstep(MOUTH_HALF_ARC, MOUTH_HALF_ARC * 0.72, absT);
        const effTuck = tuck * mouthMask;
        const mouthCreaseTilt = 0.018 * Math.sin(theta) * smoothstep(0.35, 0.0, y);

        let p: THREE.Vector3;
        if (isRim) {
          const seamIdx = this.lowerRimIndices[c];
          p = new THREE.Vector3(
            positions[seamIdx * 3],
            positions[seamIdx * 3 + 1],
            positions[seamIdx * 3 + 2],
          );
        } else {
          p = sampleSockRestPoint(y + mouthCreaseTilt, theta, effTuck);
        }

        const vertIdx = positions.length / 3;
        positions.push(p.x, p.y, p.z);
        const vCoord = (y + 1.32) / 2.62 + effTuck * 0.04;
        uvs.push(u * 2.0, vCoord * 1.9);

        const upperY = smoothstep(0.0, 0.25, y);
        const frontArc = smoothstep(MOUTH_HALF_ARC, MOUTH_HALF_ARC * 0.3, absT);
        const upperTiltWeight = 0.65 * upperY + 0.35 * frontArc;
        const lipProximity = smoothstep(0.22, 0.01, y) * mouthMask;

        this.sockMeta.push({
          restX: p.x,
          restY: p.y,
          restZ: p.z,
          theta,
          isUpper: true,
          mouthMask,
          jawWeight: 0,
          upperTiltWeight,
          neckWeight: 0,
          lipProximity,
        });
        if (isRim) this.upperRimIndices.push(vertIdx);
      }
    }

    for (let r = 0; r < UPPER_ROWS; r++) {
      for (let c = 0; c < RADIAL_SEGMENTS; c++) {
        const a = upperBaseOffset + r * cols + c;
        const b = a + 1;
        const d = upperBaseOffset + (r + 1) * cols + c;
        const e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  private buildMouthCavityGeometry(): THREE.BufferGeometry {
    const halfCols = Math.ceil((MOUTH_HALF_ARC * RADIAL_SEGMENTS) / (2 * Math.PI));
    for (let i = -halfCols; i <= halfCols; i++) {
      this.cavityMouthCols.push(RADIAL_SEGMENTS / 2 + i);
    }

    const colCount = this.cavityMouthCols.length;
    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const addSurface = (isUpper: boolean): number[][] => {
      const table: number[][] = [];
      for (let ring = 0; ring <= CAVITY_DEPTH_RINGS; ring++) {
        const r = ring / CAVITY_DEPTH_RINGS;
        const rowIds: number[] = [];
        for (let ci = 0; ci < colCount; ci++) {
          const id = positions.length / 3;
          rowIds.push(id);
          positions.push(0, 0, 0);
          uvs.push((ci / Math.max(1, colCount - 1)) * 1.8, isUpper ? 3.4 - r * 1.6 : r * 1.6);

          const edgeFade = Math.sin((ci / Math.max(1, colCount - 1)) * Math.PI);
          const depthAO = 1 - smoothstep(0.02, 0.98, r);
          const roof = isUpper ? 0.36 : 0.95;
          const brightness = 0.1 + roof * depthAO * (0.45 + 0.55 * edgeFade);
          colors.push(brightness, brightness * 0.86, brightness * 0.88);
        }
        table.push(rowIds);
      }
      for (let ring = 0; ring < CAVITY_DEPTH_RINGS; ring++) {
        for (let ci = 0; ci < colCount - 1; ci++) {
          const a = table[ring][ci];
          const b = table[ring][ci + 1];
          const c = table[ring + 1][ci];
          const d = table[ring + 1][ci + 1];
          if (isUpper) indices.push(a, c, b, b, c, d);
          else indices.push(a, b, c, b, d, c);
        }
      }
      return table;
    };

    this.cavityLowerVerts.push(...addSurface(false));
    this.cavityUpperVerts.push(...addSurface(true));

    const bottom = this.cavityLowerVerts[CAVITY_DEPTH_RINGS];
    const top = this.cavityUpperVerts[CAVITY_DEPTH_RINGS];
    for (let i = 0; i + 1 < colCount; i++) {
      indices.push(bottom[i], bottom[i + 1], top[i], top[i], bottom[i + 1], top[i + 1]);
    }
    for (let ring = 0; ring < CAVITY_DEPTH_RINGS; ring++) {
      const lLow0 = this.cavityLowerVerts[ring][0];
      const lLow1 = this.cavityLowerVerts[ring + 1][0];
      const lUp0 = this.cavityUpperVerts[ring][0];
      const lUp1 = this.cavityUpperVerts[ring + 1][0];
      indices.push(lLow0, lLow1, lUp0, lLow1, lUp1, lUp0);

      const last = colCount - 1;
      const rLow0 = this.cavityLowerVerts[ring][last];
      const rLow1 = this.cavityLowerVerts[ring + 1][last];
      const rUp0 = this.cavityUpperVerts[ring][last];
      const rUp1 = this.cavityUpperVerts[ring + 1][last];
      indices.push(rLow0, rUp0, rLow1, rLow1, rUp0, rUp1);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return geo;
  }

  private buildEyesAndEyelids(sockMat: THREE.Material): {
    leftPupil: THREE.Mesh;
    rightPupil: THREE.Mesh;
  } {
    const scleraMat = new THREE.MeshStandardMaterial({
      color: '#f5f3ec',
      roughness: 0.36,
      metalness: 0.0,
    });
    const pupilMat = new THREE.MeshStandardMaterial({
      color: '#0b0d10',
      roughness: 0.22,
      metalness: 0.05,
    });
    this.disposables.push(scleraMat, pupilMat);
    this.flashMaterials.push(scleraMat);

    const eyeRadius = 0.204;
    const scleraGeo = new THREE.SphereGeometry(eyeRadius, 18, 14);
    // Single domed black pupil cap flush on +Z front (zero double-pupil artifact)
    const pupilGeo = new THREE.SphereGeometry(eyeRadius * 1.015, 14, 10, 0, Math.PI * 2, 0, 0.33);
    pupilGeo.rotateX(Math.PI / 2);

    const upperLidGeo = new THREE.SphereGeometry(
      eyeRadius * 1.09,
      16,
      10,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.56,
    );
    const lidRimGeo = new THREE.TorusGeometry(eyeRadius * 1.08, 0.015, 6, 16, Math.PI);
    lidRimGeo.rotateX(Math.PI / 2);

    const lowerLidGeo = new THREE.SphereGeometry(
      eyeRadius * 1.08,
      14,
      8,
      0,
      Math.PI * 2,
      Math.PI * 0.62,
      Math.PI * 0.38,
    );
    this.disposables.push(scleraGeo, pupilGeo, upperLidGeo, lidRimGeo, lowerLidGeo);

    const makeEye = (
      side: -1 | 1,
      pivot: THREE.Group,
      upperLid: THREE.Group,
      lowerLid: THREE.Group,
    ): THREE.Mesh => {
      const container = new THREE.Group();
      container.position.set(side * 0.205, 0.565, 0.46);
      container.scale.set(1.03, 0.89, 0.78);
      this.upperHeadRig.add(container);

      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      sclera.castShadow = true;
      pivot.add(sclera);

      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.rotation.y = -side * 0.05;
      pivot.add(pupil);
      container.add(pivot);

      const upperLidMesh = new THREE.Mesh(upperLidGeo, sockMat);
      upperLidMesh.castShadow = true;
      upperLid.add(upperLidMesh);

      const lidRim = new THREE.Mesh(lidRimGeo, sockMat);
      lidRim.position.y = -0.028;
      lidRim.rotation.z = Math.PI;
      upperLid.add(lidRim);
      container.add(upperLid);

      lowerLid.add(new THREE.Mesh(lowerLidGeo, sockMat));
      container.add(lowerLid);

      return pupil;
    };

    const leftPupil = makeEye(-1, this.leftEyePivot, this.leftUpperLid, this.leftLowerLid);
    const rightPupil = makeEye(1, this.rightEyePivot, this.rightUpperLid, this.rightLowerLid);
    return { leftPupil, rightPupil };
  }

  private buildAsymmetricEyebrows(map: THREE.Texture, bumpMap: THREE.Texture): void {
    const browMat = new THREE.MeshStandardMaterial({
      color: '#191b1e',
      map,
      bumpMap,
      bumpScale: 0.02,
      roughness: 0.94,
    });
    this.disposables.push(browMat);

    // Viewer-left (-X): iconic high-arched cut black felt brow
    const leftGeo = buildFeltEyebrowGeometry(
      [
        new THREE.Vector3(-0.025, 0.0, 0.165),
        new THREE.Vector3(-0.145, 0.108, 0.162),
        new THREE.Vector3(-0.28, 0.094, 0.112),
        new THREE.Vector3(-0.43, -0.042, 0.005),
      ],
      (t) => 0.074 + 0.028 * Math.sin(t * Math.PI),
      0.06,
      14,
    );
    // Viewer-right (+X): bold straight flat horizontal felt bar
    const rightGeo = buildFeltEyebrowGeometry(
      [
        new THREE.Vector3(0.022, 0.002, 0.188),
        new THREE.Vector3(0.165, 0.012, 0.184),
        new THREE.Vector3(0.315, 0.002, 0.128),
        new THREE.Vector3(0.455, -0.024, 0.032),
      ],
      (t) => 0.068 + 0.008 * Math.sin(t * Math.PI),
      0.056,
      14,
    );
    this.disposables.push(leftGeo, rightGeo);

    const leftMesh = new THREE.Mesh(leftGeo, browMat);
    leftMesh.castShadow = true;
    this.leftBrowPivot.add(leftMesh);
    this.upperHeadRig.add(this.leftBrowPivot);

    const rightMesh = new THREE.Mesh(rightGeo, browMat);
    rightMesh.castShadow = true;
    this.rightBrowPivot.add(rightMesh);
    this.upperHeadRig.add(this.rightBrowPivot);
  }

  private buildHairStrands(map: THREE.Texture, bumpMap: THREE.Texture): void {
    const yarnMat = new THREE.MeshStandardMaterial({
      color: '#1b1d20',
      map,
      bumpMap,
      bumpScale: 0.028,
      roughness: 0.92,
    });
    this.disposables.push(yarnMat);
    this.upperHeadRig.add(this.hairGroup);

    const tuftGeo = new THREE.SphereGeometry(0.068, 10, 8);
    tuftGeo.scale(1.3, 0.55, 1.0);
    this.disposables.push(tuftGeo);
    const tuft = new THREE.Mesh(tuftGeo, yarnMat);
    tuft.position.set(-0.04, 1.245, -0.03);
    this.hairGroup.add(tuft);

    const specs = [
      {
        root: new THREE.Vector3(-0.075, 1.23, -0.02),
        pts: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(-0.14, 0.16, 0.025),
          new THREE.Vector3(-0.34, 0.25, 0.015),
          new THREE.Vector3(-0.52, 0.21, -0.025),
        ],
        radius: 0.025,
        turns: 6.5,
        stiffness: 82,
        damping: 7.0,
        phase: 0.0,
      },
      {
        root: new THREE.Vector3(-0.035, 1.255, -0.025),
        pts: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(-0.045, 0.18, 0.02),
          new THREE.Vector3(-0.12, 0.36, 0.005),
          new THREE.Vector3(-0.21, 0.47, -0.02),
        ],
        radius: 0.026,
        turns: 6.0,
        stiffness: 96,
        damping: 7.6,
        phase: 1.7,
      },
      {
        root: new THREE.Vector3(0.015, 1.25, -0.035),
        pts: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.03, 0.22, 0.01),
          new THREE.Vector3(0.08, 0.45, -0.015),
          new THREE.Vector3(0.165, 0.62, -0.045),
        ],
        radius: 0.027,
        turns: 7.5,
        stiffness: 72,
        damping: 6.4,
        phase: 3.1,
      },
    ];

    for (const s of specs) {
      const pivot = new THREE.Group();
      pivot.position.copy(s.root);
      const geo = buildTwistedYarnStrandGeometry(s.pts, s.radius, s.turns);
      this.disposables.push(geo);
      const mesh = new THREE.Mesh(geo, yarnMat);
      mesh.castShadow = true;
      pivot.add(mesh);
      this.hairGroup.add(pivot);

      this.hairStrands.push({
        pivot,
        angleX: 0,
        angleZ: 0,
        velX: 0,
        velZ: 0,
        stiffness: s.stiffness,
        damping: s.damping,
        phase: s.phase,
      });
    }
  }

  private fitBrow(pivot: THREE.Group, side: number, beat: number, tilt: number, hasHeadwear: boolean): void {
    const geo = (pivot.children[0] as THREE.Mesh).geometry;
    const rest = geo.getAttribute('rest') as THREE.BufferAttribute;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const lift = hasHeadwear ? 0.42 * Math.tanh(beat / 0.6) : clamp(beat, -0.28, 1);
    const angle = side * (lift * 0.06 - tilt * 0.18);
    const base = (side < 0 ? 0.759 : 0.806) + lift * 0.065;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    for (let i = 0; i < pos.count; i++) {
      const rx = rest.getX(i);
      const ry = rest.getY(i);
      const x = rx * cosA - ry * sinA;
      let y = base + ry * cosA + x * sinA;
      const dx = (x - side * 0.205) / 1.03;
      const floor = 0.575 + 0.89 * Math.sqrt(Math.max(0, 0.239 * 0.239 - dx * dx));
      y = (y + floor + Math.hypot(y - floor, 0.013)) * 0.5;
      if (hasHeadwear) {
        const ceiling = 0.94 - 0.06 * x - 0.13 * x * x;
        y = (y + ceiling - Math.hypot(y - ceiling, 0.012)) * 0.5;
      }
      const u = clamp((y - 0.42) / 0.86, 0, 0.99);
      const radius = 0.61 * Math.pow(Math.max(0.001, 1 - Math.pow(u, 2.15)), 0.52);
      const theta = Math.asin(clamp(x / radius, -1, 1));
      const forehead = sampleSockRestPoint(y, theta, 0);
      pos.setXYZ(i, forehead.x, y, forehead.z + rest.getZ(i) - 0.004);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  private lastDeformKey = '';

  private deformSockAndCavity(jaw: number, lipRound: number, smile: number, collared: boolean): void {
    const qKey = `${Math.round(jaw * 60)}|${Math.round(lipRound * 30)}|${Math.round(smile * 30)}|${collared ? 1 : 0}`;
    if (qKey === this.lastDeformKey) return;
    this.lastDeformKey = qKey;
    const posAttr = this.sockGeometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    const jawPivotY = 0.01;
    const jawPivotZ = -0.14;
    const jawAngle = jaw * 0.52;

    const upperPivotY = 0.04;
    const upperPivotZ = -0.18;
    const upperAngle = -jaw * 0.17;
    const neckCompression = clamp(jaw * 0.78, 0, 1.15);

    const rigidCos = Math.cos(-jaw * 0.155);
    const rigidSin = Math.sin(-jaw * 0.155);

    for (let i = 0; i < this.sockMeta.length; i++) {
      const m = this.sockMeta[i];
      let x = m.restX;
      let y = m.restY;
      let z = m.restZ;

      if (!m.isUpper) {
        if (m.jawWeight > 0.0001 && jaw > 0.0001) {
          const ang = jawAngle * m.jawWeight;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const dy = y - jawPivotY;
          const dz = z - jawPivotZ;
          y = jawPivotY + dy * ca - dz * sa;
          z = jawPivotZ + dy * sa + dz * ca;
          x *= 1 - 0.055 * jaw * m.mouthMask;
        }
        if (m.neckWeight > 0.001 && neckCompression > 0.001) {
          const compressFold =
            Math.sin(m.restY * 26.0 + Math.sin(m.theta) * 1.4) * 0.013 * neckCompression * m.neckWeight;
          const radialDir = Math.hypot(x, z) || 1;
          x += (x / radialDir) * compressFold;
          z += (z / radialDir) * compressFold;
          y -= 0.022 * neckCompression * m.neckWeight;
        }
        if (collared && y < -0.39 && y > -0.93) {
          const front = Math.max(0, Math.cos(m.theta));
          const bandY = this.neckRig.position.y - 0.565 - 0.095 * Math.pow(front, 1.75);
          const snug = 1 - smoothstep(0.073, 0.152, Math.abs(y - bandY));
          x = THREE.MathUtils.lerp(x, 0.488 * Math.sin(m.theta), snug);
          z = THREE.MathUtils.lerp(z, 0.43 * Math.cos(m.theta) - 0.024, snug);
        }
      } else {
        if (m.upperTiltWeight > 0.0001 && jaw > 0.0001) {
          const ang = upperAngle * m.upperTiltWeight;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          const dy = y - upperPivotY;
          const dz = z - upperPivotZ;
          y = upperPivotY + dy * ca - dz * sa;
          z = upperPivotZ + dy * sa + dz * ca;
        }
        if (m.restY > 0.14) {
          const rigid = smoothstep(0.14, 0.32, m.restY);
          y = THREE.MathUtils.lerp(y, m.restY * rigidCos - m.restZ * rigidSin + 0.036 * jaw, rigid);
          z = THREE.MathUtils.lerp(z, m.restZ * rigidCos + m.restY * rigidSin, rigid);
        }
        y += 0.043 * jaw * m.lipProximity * Math.exp(-Math.pow(m.theta / 0.53, 2));
      }

      if (m.lipProximity > 0.001 && lipRound > 0.001) {
        const round = lipRound * m.lipProximity;
        const radial = Math.min(1, Math.abs(m.theta) / 0.65);
        const center = Math.sqrt(Math.max(0, 1 - radial * radial));
        const gather = smoothstep(0.1, 0.88, lipRound) * smoothstep(0.23, 0.04, Math.abs(m.restY));
        x *= 1 - 0.42 * round;
        y = THREE.MathUtils.lerp(y, m.restY - 0.12 * jaw * m.mouthMask, gather * (1 - center));
        y += (m.isUpper ? 0.14 : -0.09) * jaw * round * center;
        z += 0.075 * round;
      }

      if (m.lipProximity > 0.001 && Math.abs(smile) > 0.001) {
        const cornerCurve = Math.pow(Math.abs(Math.sin(m.theta)), 1.6);
        const asym = m.theta > 0 ? 1.15 : 0.85;
        y += 0.042 * smile * cornerCurve * m.lipProximity * asym;
        x *= 1 + 0.04 * smile * cornerCurve * m.lipProximity;
      }

      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }

    for (let c = 0; c <= RADIAL_SEGMENTS; c++) {
      const low = this.lowerRimIndices[c];
      const high = this.upperRimIndices[c];
      const arc = Math.abs(this.sockMeta[low].theta);
      const weld =
        jaw <= 0.001 || arc >= MOUTH_HALF_ARC - 1e-6
          ? 1
          : smoothstep(0.55, 0.88, lipRound) * smoothstep(0.62, 0.65, arc);
      if (weld > 0) {
        for (let k = 0; k < 3; k++) {
          arr[high * 3 + k] = THREE.MathUtils.lerp(arr[high * 3 + k], arr[low * 3 + k], weld);
        }
      }
    }

    posAttr.needsUpdate = true;
    this.sockGeometry.computeVertexNormals();
    this.cavityMesh.visible = jaw > 0.015;

    if (this.cavityMesh.visible) {
      const cavPos = this.cavityGeometry.getAttribute('position') as THREE.BufferAttribute;
      const cArr = cavPos.array as Float32Array;
      const throatY = -0.02 - 0.08 * jaw;
      const throatZ = -0.22;
      const colCount = this.cavityMouthCols.length;

      for (let ci = 0; ci < colCount; ci++) {
        const col = this.cavityMouthCols[ci];
        const lowIdx = this.lowerRimIndices[col];
        const upIdx = this.upperRimIndices[col];
        const lx = arr[lowIdx * 3];
        const ly = arr[lowIdx * 3 + 1];
        const lz = arr[lowIdx * 3 + 2];
        const ux = arr[upIdx * 3];
        const uy = arr[upIdx * 3 + 1];
        const uz = arr[upIdx * 3 + 2];

        const archFactor = Math.sin((ci / (colCount - 1)) * Math.PI);
        const rearZ = throatZ + 0.21 * (1 - archFactor);
        const rearY = throatY + 0.055 * (1 - archFactor);

        for (let ring = 0; ring <= CAVITY_DEPTH_RINGS; ring++) {
          const r = ring / CAVITY_DEPTH_RINGS;
          const rSmooth = r * r * (3 - 2 * r);
          const midScoop = Math.sin(r * Math.PI) * archFactor;

          const vLow = this.cavityLowerVerts[ring][ci];
          cArr[vLow * 3] = THREE.MathUtils.lerp(lx, 0, rSmooth * 0.65);
          cArr[vLow * 3 + 1] =
            THREE.MathUtils.lerp(ly, rearY, rSmooth) - 0.045 * midScoop * (0.15 + 0.85 * jaw);
          cArr[vLow * 3 + 2] = THREE.MathUtils.lerp(lz, rearZ, r);

          const vUp = this.cavityUpperVerts[ring][ci];
          cArr[vUp * 3] = THREE.MathUtils.lerp(ux, 0, rSmooth * 0.65);
          cArr[vUp * 3 + 1] =
            THREE.MathUtils.lerp(uy, rearY + 0.09 * archFactor, rSmooth) +
            0.05 * midScoop * (0.15 + 0.85 * jaw);
          cArr[vUp * 3 + 2] = THREE.MathUtils.lerp(uz, rearZ, r);
        }
      }
      cavPos.needsUpdate = true;
      this.cavityGeometry.computeVertexNormals();
    }
  }

  public update(dt: number, state: AlexControlState): void {
    const safeDt = clamp(dt, 0.001, 0.05);
    this.elapsed += safeDt;

    // Persona swap pop reaction
    if (state.persona !== this.lastPersona) {
      this.lastPersona = state.persona;
      this.applyPersonaVisibility(state.persona);
      this.popTimer = 1.0;
    }
    const desiredSkin: SockSkinId = state.skin ?? 0;
    if (desiredSkin !== this.lastSkin) {
      this.lastSkin = desiredSkin;
      this.applySkin(desiredSkin);
      this.popTimer = Math.max(this.popTimer, 0.85);
    }
    if (this.popTimer > 0) {
      this.popTimer = Math.max(0, this.popTimer - safeDt * 3.8);
    }

    // Smooth blend for movement & hurt states
    const moveTarget = state.moving ? 1 : 0;
    this.moveBlend += (moveTarget - this.moveBlend) * Math.min(1, safeDt * 12);
    const hurtTarget = state.hurt ? 1 : 0;
    this.hurtBlend += (hurtTarget - this.hurtBlend) * Math.min(1, safeDt * 16);

    if (this.moveBlend > 0.01) {
      this.walkPhase += safeDt * 11.5;
    }

    const atk = clamp(state.attack, 0, 1);
    const hasHeadwear = state.persona === 2;

    // Natural blinking with occasional lively double-blink
    let blink = 0;
    if (this.blinkProgress >= 0) {
      this.blinkProgress += safeDt / 0.16;
      if (this.blinkProgress >= 1) {
        this.blinkProgress = -1;
        if (this.pendingDoubleBlink) {
          this.pendingDoubleBlink = false;
          this.blinkTimer = 0.09;
        } else {
          this.blinkTimer = 2.3 + ((Math.sin(this.elapsed * 13.7) + 1) * 0.5) * 2.4;
        }
      } else {
        blink = Math.sin(this.blinkProgress * Math.PI);
      }
    } else {
      this.blinkTimer -= safeDt;
      if (this.blinkTimer <= 0 && !state.hurt && atk < 0.25) {
        this.blinkProgress = 0;
        this.pendingDoubleBlink = Math.sin(this.elapsed * 7.3) > 0.62;
      }
    }

    // Persona resting character expressions (faithful to CHARACTER.md!)
    let baseEyeX = 0;
    let baseEyeY = 0;
    let baseBrowL = 0.08;
    let baseBrowR = 0.0;
    let baseTiltL = 0;
    let baseTiltR = 0;
    let baseOpenL = 0;
    let baseOpenR = 0;
    let baseSmile = 0.12;
    let baseRoll = 0;

    if (state.persona === 0) {
      // Cool: skeptical, ironic, slight smirk & raised arched left brow
      baseEyeX = 0.18 * Math.sin(this.elapsed * 0.9);
      baseBrowL = 0.24;
      baseBrowR = -0.06;
      baseOpenR = -0.15;
      baseSmile = 0.2;
      baseRoll = 2.2;
    } else if (state.persona === 1) {
      // Wise: curious, thoughtful, attentive open gaze
      baseEyeX = -0.15 * Math.sin(this.elapsed * 0.75);
      baseEyeY = 0.04;
      baseBrowL = 0.16;
      baseBrowR = 0.14;
      baseOpenL = 0.12;
      baseOpenR = 0.12;
      baseSmile = 0.08;
      baseRoll = -2.0;
    } else {
      // Engenheiro: focused, confident, steady gaze
      baseBrowL = 0.14;
      baseBrowR = 0.12;
      baseTiltL = -0.12;
      baseTiltR = -0.12;
      baseSmile = 0.14;
    }

    // Bouncy sock-hop locomotion kinematics
    const hopSine = Math.sin(this.walkPhase);
    const hopArc = Math.abs(hopSine); // 0 on ground -> 1 at apex
    const hopY = hopArc * 0.24 * this.moveBlend;
    const hopStretch = (hopArc - 0.42) * 0.26 * this.moveBlend;
    const walkWaddle = Math.cos(this.walkPhase) * 7.5 * this.moveBlend;
    const walkLean = (8.0 + hopArc * 5.0) * this.moveBlend;

    // Idle breathing + persona-switch elastic pop
    const idleBreath = Math.sin(this.elapsed * 2.4) * 0.025 * (1 - this.moveBlend * 0.6);
    const idleSway = Math.sin(this.elapsed * 1.15) * 2.2 * (1 - this.moveBlend * 0.7);
    const popWave = this.popTimer > 0 ? Math.sin(this.popTimer * Math.PI * 2.5) * this.popTimer * 0.22 : 0;

    // Attack choreography (attack decays 1 -> 0):
    // 1.0..0.62: bold wind-snap lunge + wide-open shouting/chomping wine-felt mouth!
    // 0.62..0.22: snappy forward headbutt/chomp slam with elastic overshoot
    // 0.22..0.0: snappy elastic recovery
    let atkJaw = 0;
    let atkPitch = 0;
    let atkRoll = 0;
    let atkLungeZ = 0;
    let atkStretch = 0;
    let atkBrowL = 0;
    let atkBrowR = 0;
    let atkTilt = 0;
    if (atk > 0.001) {
      const surge = Math.sin(Math.min(1, atk * 1.35) * Math.PI);
      const chompPeak = smoothstep(0.28, 0.72, atk);
      const snapShut = smoothstep(0.18, 0.45, atk) * (1 - smoothstep(0.45, 0.72, atk));
      atkJaw = chompPeak * 0.96;
      atkLungeZ = surge * (state.persona === 2 ? 0.34 : 0.24);
      atkPitch =
        state.persona === 2
          ? surge * 26 - snapShut * 8 // Engenheiro hardhat headbutt!
          : -chompPeak * 12 + snapShut * 22; // Cool / Wise snappy sock retort!
      atkRoll = state.persona === 0 ? surge * 14 : state.persona === 1 ? -surge * 9 : 0;
      atkStretch = chompPeak * 0.16 - snapShut * 0.15;
      atkBrowL = 0.55 * surge;
      atkBrowR = -0.22 * surge;
      atkTilt = -0.68 * surge;
    }

    // Hurt reaction: shocked recoil, pinpoint pupils, wide "O" gasp, jitter & red flash
    const hurtShake = this.hurtBlend > 0.02 ? Math.sin(this.elapsed * 58) * 8 * this.hurtBlend : 0;
    const hurtRecoilZ = -0.18 * this.hurtBlend;
    const hurtPitch = -19 * this.hurtBlend;
    const hurtSquash = -0.14 * this.hurtBlend;

    // Combine elastic squash & stretch around feet (y = 0) preserving volume
    const scaleY = clamp(1 + hopStretch + idleBreath + popWave + atkStretch + hurtSquash, 0.76, 1.28);
    const scaleXZ = 1 / Math.sqrt(scaleY);
    this.elasticPivot.scale.set(scaleXZ, scaleY, scaleXZ);
    this.elasticPivot.position.set(0, hopY + Math.max(0, popWave) * 0.28, atkLungeZ + hurtRecoilZ);

    // Body posture
    const headPitch = walkLean + atkPitch + hurtPitch;
    const headRoll = baseRoll + idleSway + walkWaddle + atkRoll + hurtShake;
    const headYaw = Math.sin(this.elapsed * 0.7) * 3.5 * (1 - this.moveBlend) + (state.persona === 0 ? -4 : state.persona === 1 ? 4 : 0);

    this.bodyGroup.rotation.order = 'YXZ';
    this.bodyGroup.rotation.set(
      THREE.MathUtils.degToRad(headPitch),
      THREE.MathUtils.degToRad(headYaw),
      THREE.MathUtils.degToRad(-headRoll),
    );

    // Mouth & facial expression channels
    const moveChatter = this.moveBlend * Math.max(0, Math.sin(this.walkPhase * 2)) * 0.14;
    const popJaw = this.popTimer > 0.45 ? (this.popTimer - 0.45) * 0.75 : 0;
    const jaw = clamp(Math.max(state.speech ?? 0, moveChatter, popJaw, atkJaw, this.hurtBlend * 0.82), 0, 1.05);
    const lipRound = clamp(this.hurtBlend * 0.86, 0, 1);
    const smile = clamp(baseSmile + this.moveBlend * 0.22 - this.hurtBlend * 0.65, -0.7, 0.7);

    // Upper head Henson counter-lift
    this.upperHeadRig.position.set(0, 0.036 * jaw, 0);
    this.upperHeadRig.rotation.x = -jaw * 0.155;
    this.neckRig.position.y = -0.052 * jaw;

    // Eye gaze, pupil size, and sliding knitted eyelids
    const eyeX = clamp(baseEyeX * (1 - atk) * (1 - this.hurtBlend), -1, 1);
    const eyeY = clamp(baseEyeY - atk * 0.12, -1, 1);
    this.leftEyePivot.rotation.set(eyeY * 0.24, eyeX * 0.34, 0);
    this.rightEyePivot.rotation.set(eyeY * 0.24, eyeX * 0.34, 0);

    const pupilScale = clamp(1 - this.hurtBlend * 0.32 + atk * 0.08, 0.64, 1.15);
    this.leftPupilMesh.scale.set(pupilScale, pupilScale, 1.002);
    this.rightPupilMesh.scale.set(pupilScale, pupilScale, 1.002);

    const openL = clamp(baseOpenL + this.hurtBlend * 0.82 + atk * 0.25, -0.6, 1);
    const openR = clamp(baseOpenR + this.hurtBlend * 0.82 + atk * 0.15, -0.6, 1);
    const browL = clamp(baseBrowL + atkBrowL + this.hurtBlend * 0.65 + this.popTimer * 0.3, -0.25, 0.95);
    const browR = clamp(baseBrowR + atkBrowR + this.hurtBlend * 0.65 + this.popTimer * 0.25, -0.25, 0.95);
    const tiltL = clamp(baseTiltL + atkTilt + this.hurtBlend * 0.55, -1, 1);
    const tiltR = clamp(baseTiltR + atkTilt + this.hurtBlend * 0.55, -1, 1);

    const restHoodL = -0.64 - openL * 0.48;
    const restHoodR = -0.56 - openR * 0.48;
    this.leftUpperLid.rotation.set(THREE.MathUtils.lerp(restHoodL, 0.62, blink), 0, tiltL * 0.18 * (1 - blink));
    this.rightUpperLid.rotation.set(THREE.MathUtils.lerp(restHoodR, 0.64, blink), 0, -tiltR * 0.18 * (1 - blink));
    this.leftLowerLid.rotation.x = THREE.MathUtils.lerp(0.34, -0.18, blink);
    this.rightLowerLid.rotation.x = THREE.MathUtils.lerp(0.34, -0.18, blink);

    // Update eyebrows only when changed noticeably
    const browBeatL = browL - blink * 0.12;
    const browBeatR = browR - blink * 0.1;
    if (
      Math.abs(browBeatL - this.prevBrowL) > 0.006 ||
      Math.abs(browBeatR - this.prevBrowR) > 0.006 ||
      Math.abs(tiltL - this.prevTiltL) > 0.01 ||
      Math.abs(tiltR - this.prevTiltR) > 0.01 ||
      hasHeadwear !== this.prevHeadwear
    ) {
      this.fitBrow(this.leftBrowPivot, -1, browBeatL, tiltL, hasHeadwear);
      this.fitBrow(this.rightBrowPivot, 1, browBeatR, tiltR, hasHeadwear);
      this.prevBrowL = browBeatL;
      this.prevBrowR = browBeatR;
      this.prevTiltL = tiltL;
      this.prevTiltR = tiltR;
      this.prevHeadwear = hasHeadwear;
    }

    // Update deformable knit sock & mouth cavity only when mouth channels move
    const collared = state.persona === 2;
    if (
      Math.abs(jaw - this.prevJaw) > 0.004 ||
      Math.abs(lipRound - this.prevLipRound) > 0.006 ||
      Math.abs(smile - this.prevSmile) > 0.008 ||
      collared !== this.prevCollared
    ) {
      this.deformSockAndCavity(jaw, lipRound, smile, collared);
      this.prevJaw = jaw;
      this.prevLipRound = lipRound;
      this.prevSmile = smile;
      this.prevCollared = collared;
    }

    // Hurt emissive flash tint
    const flashIntensity = this.hurtBlend > 0.02 ? 0.45 * this.hurtBlend * (0.65 + 0.35 * Math.sin(this.elapsed * 40)) : 0;
    for (const mat of this.flashMaterials) {
      mat.emissive.copy(this.flashColor);
      mat.emissiveIntensity = flashIntensity;
    }

    // Secondary spring physics for Alex's 3 black yarn hairs
    if (this.hairGroup.visible) {
      const dRoll = (headRoll - this.prevRoll) / safeDt;
      const dPitch = (headPitch - this.prevPitch) / safeDt;
      const dBounce = (hopY - this.prevBounce) / safeDt;

      for (const strand of this.hairStrands) {
        const impulseZ = clamp(dRoll * 0.006, -4.2, 4.2);
        const impulseX = clamp(-dPitch * 0.0055 - dBounce * 1.4, -4.5, 4.5);
        const idleZ = Math.sin(this.elapsed * 2.4 + strand.phase) * 0.03;
        const idleX = Math.cos(this.elapsed * 1.9 + strand.phase) * 0.025;

        const accZ = -strand.stiffness * (strand.angleZ - idleZ) - strand.damping * strand.velZ + impulseZ * 18;
        const accX = -strand.stiffness * (strand.angleX - idleX) - strand.damping * strand.velX + impulseX * 18;

        strand.velZ += accZ * safeDt;
        strand.velX += accX * safeDt;
        strand.angleZ = clamp(strand.angleZ + strand.velZ * safeDt, -0.45, 0.45);
        strand.angleX = clamp(strand.angleX + strand.velX * safeDt, -0.45, 0.45);
        strand.pivot.rotation.set(strand.angleX, 0, strand.angleZ);
      }
    }

    this.prevRoll = headRoll;
    this.prevPitch = headPitch;
    this.prevBounce = hopY;
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
