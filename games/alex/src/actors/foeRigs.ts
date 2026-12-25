import * as THREE from 'three';
import { getFoeCanvasTexture } from './textures';

export type FoeKind = 'paper' | 'stamp' | 'bot' | 'boss';

export interface FoeRig {
  root: THREE.Group;
  update: (dt: number, hurt: boolean, windup: boolean) => void;
  dispose: () => void;
}

const CHAPTER_ACCENTS: readonly string[] = [
  '#f59e0b', // Ch 1: Viaduct amber/cone orange
  '#b91c1c', // Ch 2: Notary wax crimson
  '#06b6d4', // Ch 3: Flood cyan
  '#ec4899', // Ch 4: Influencer neon magenta
  '#ea580c', // Ch 5: Factory 6x1 furnace orange
  '#eab308', // Ch 6: Brasilia sovereign gold
];

function getChapterIndex(chapter: number): number {
  const n = Math.round(Number.isFinite(chapter) ? chapter : 1);
  return (((n - 1) % 6) + 6) % 6;
}

function getChapterAccent(chapter: number): string {
  return CHAPTER_ACCENTS[getChapterIndex(chapter)];
}

interface RigContext {
  root: THREE.Group;
  body: THREE.Group;
  disposables: Array<{ dispose: () => void }>;
  flashMats: THREE.MeshStandardMaterial[];
  telegraphMats: THREE.MeshStandardMaterial[];
  mat: (params: THREE.MeshStandardMaterialParameters, flash?: boolean, telegraph?: boolean) => THREE.MeshStandardMaterial;
  trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

function createRigContext(name: string): RigContext {
  const root = new THREE.Group();
  root.name = name;
  const body = new THREE.Group();
  root.add(body);

  const disposables: Array<{ dispose: () => void }> = [];
  const flashMats: THREE.MeshStandardMaterial[] = [];
  const telegraphMats: THREE.MeshStandardMaterial[] = [];

  const mat = (
    params: THREE.MeshStandardMaterialParameters,
    flash = true,
    telegraph = false,
  ): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial(params);
    disposables.push(m);
    if (flash) flashMats.push(m);
    if (telegraph) telegraphMats.push(m);
    return m;
  };

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposables.push(geo);
    return geo;
  };

  return { root, body, disposables, flashMats, telegraphMats, mat, trackGeo };
}

function makeRigController(
  ctx: RigContext,
  animateParts: (t: number, dt: number, windup: number, hurt: number) => void,
): FoeRig {
  let elapsed = Math.random() * 6.28;
  let hurtBlend = 0;
  let windupBlend = 0;
  // Crisp warm-cream white hit-flash pops clearly even on crimson/orange bosses
  const hurtColor = new THREE.Color('#fff7dc');
  const windupColor = new THREE.Color('#ffae00');
  const baseEmissives = new Map<THREE.MeshStandardMaterial, { color: THREE.Color; intensity: number }>();

  for (const m of ctx.flashMats) {
    baseEmissives.set(m, { color: m.emissive.clone(), intensity: m.emissiveIntensity });
  }
  for (const m of ctx.telegraphMats) {
    if (!baseEmissives.has(m)) {
      baseEmissives.set(m, { color: m.emissive.clone(), intensity: m.emissiveIntensity });
    }
  }

  return {
    root: ctx.root,
    update(dt: number, hurt: boolean, windup: boolean) {
      const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
      elapsed += safeDt;

      const hurtTarget = hurt ? 1 : 0;
      const windupTarget = windup ? 1 : 0;
      hurtBlend += (hurtTarget - hurtBlend) * Math.min(1, safeDt * 18);
      windupBlend += (windupTarget - windupBlend) * Math.min(1, safeDt * 10);

      animateParts(elapsed, safeDt, windupBlend, hurtBlend);

      const hurtPulse = hurtBlend > 0.02 ? hurtBlend * (0.65 + 0.35 * Math.sin(elapsed * 46)) : 0;
      const windPulse = windupBlend > 0.02 ? windupBlend * (0.55 + 0.45 * Math.sin(elapsed * 22)) : 0;

      for (const m of ctx.flashMats) {
        const base = baseEmissives.get(m)!;
        if (hurtPulse > 0.01) {
          m.emissive.copy(base.color).lerp(hurtColor, Math.min(1, hurtPulse * 1.15));
          m.emissiveIntensity = Math.max(base.intensity, hurtPulse * 1.18);
        } else if (windPulse > 0.01 && ctx.telegraphMats.includes(m)) {
          m.emissive.copy(base.color).lerp(windupColor, windPulse * 0.8);
          m.emissiveIntensity = base.intensity + windPulse * 1.1;
        } else {
          m.emissive.copy(base.color);
          m.emissiveIntensity = base.intensity;
        }
      }
      for (const m of ctx.telegraphMats) {
        if (ctx.flashMats.includes(m)) continue;
        const base = baseEmissives.get(m)!;
        if (windPulse > 0.01) {
          m.emissive.copy(base.color).lerp(windupColor, windPulse * 0.7);
          m.emissiveIntensity = base.intensity + windPulse * 1.35;
        } else {
          m.emissive.copy(base.color);
          m.emissiveIntensity = base.intensity;
        }
      }
    },
    dispose() {
      for (const d of ctx.disposables) d.dispose();
    },
  };
}

function addCast(mesh: THREE.Mesh, shadow = true): THREE.Mesh {
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  return mesh;
}

/* ============================================================================
 * MINIONS (~1.3 tall, feet at y = 0, facing +Z)
 * ========================================================================== */

function buildPaperMinion(chapter: number): FoeRig {
  const ctx = createRigContext('Foe_Paper');
  const accent = getChapterAccent(chapter);

  const paperTex = getFoeCanvasTexture(`paper_${getChapterIndex(chapter)}`, 256, 256, (c, w, h) => {
    c.fillStyle = '#f6efd8';
    c.fillRect(0, 0, w, h);
    // Subtle aged margin border
    c.strokeStyle = '#d4c8a8';
    c.lineWidth = 6;
    c.strokeRect(10, 10, w - 20, h - 20);
    // Official red/accent header bar
    c.fillStyle = accent;
    c.fillRect(20, 22, w - 40, 28);
    c.fillStyle = '#ffffff';
    c.font = 'bold 18px sans-serif';
    c.textAlign = 'center';
    c.fillText('ADITIVO SIGILOSO', w / 2, 42);
    // Printed text rows
    c.fillStyle = '#47433c';
    for (let y = 76; y < h - 42; y += 18) {
      const len = y % 36 === 0 ? w - 84 : w - 52;
      c.fillRect(26, y, len, 6);
    }
    // Red rubber stamp diagonal mark
    c.save();
    c.translate(w * 0.62, h * 0.72);
    c.rotate(-0.26);
    c.strokeStyle = 'rgba(185,28,28,0.75)';
    c.lineWidth = 5;
    c.strokeRect(-54, -18, 108, 36);
    c.fillStyle = 'rgba(185,28,28,0.8)';
    c.font = 'bold 16px sans-serif';
    c.fillText('APROVADO', 0, 6);
    c.restore();
  });

  const paperMat = ctx.mat({ map: paperTex, roughness: 0.85, metalness: 0.02 });
  const creamMat = ctx.mat({ color: '#ede3c6', roughness: 0.88 });
  const sealMat = ctx.mat({ color: '#c81d25', roughness: 0.35, metalness: 0.1, emissive: '#380508', emissiveIntensity: 0.2 }, true, true);
  const darkMat = ctx.mat({ color: '#17191d', roughness: 0.45 });
  const whiteMat = ctx.mat({ color: '#ffffff', roughness: 0.3 });

  // Folded paper corner feet (y = 0..0.18)
  const footGeo = ctx.trackGeo(new THREE.BoxGeometry(0.24, 0.14, 0.34));
  const leftFoot = addCast(new THREE.Mesh(footGeo, creamMat));
  leftFoot.position.set(-0.22, 0.07, 0.04);
  const rightFoot = addCast(new THREE.Mesh(footGeo, creamMat));
  rightFoot.position.set(0.22, 0.07, 0.04);
  ctx.body.add(leftFoot, rightFoot);

  // Main curved dossier sheet body (y = 0.15..1.16)
  const sheetPivot = new THREE.Group();
  sheetPivot.position.set(0, 0.16, 0);
  ctx.body.add(sheetPivot);

  const sheetGeo = ctx.trackGeo(new THREE.BoxGeometry(0.84, 0.98, 0.12, 4, 6, 1));
  const sPos = sheetGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const y = sPos.getY(i);
    const z = sPos.getZ(i);
    // Gentle lively parchment S-curl
    sPos.setZ(i, z + Math.sin(y * 3.1) * 0.055 - x * x * 0.14);
  }
  sheetGeo.computeVertexNormals();
  const sheetMesh = addCast(new THREE.Mesh(sheetGeo, paperMat));
  sheetMesh.position.set(0, 0.49, 0);
  sheetPivot.add(sheetMesh);

  // Flapping folded dog-ear top corners (reaching y ~ 1.30)
  const earGeo = ctx.trackGeo(new THREE.ConeGeometry(0.16, 0.22, 4));
  earGeo.rotateY(Math.PI / 4);
  const leftEar = addCast(new THREE.Mesh(earGeo, creamMat));
  leftEar.position.set(-0.34, 1.03, 0.02);
  leftEar.rotation.z = 0.38;
  const rightEar = addCast(new THREE.Mesh(earGeo, creamMat));
  rightEar.position.set(0.34, 1.03, 0.02);
  rightEar.rotation.z = -0.38;
  sheetPivot.add(leftEar, rightEar);

  // Red wax seal & bureaucratic ribbon sash
  const sashGeo = ctx.trackGeo(new THREE.BoxGeometry(0.88, 0.08, 0.16));
  const sash = addCast(new THREE.Mesh(sashGeo, sealMat));
  sash.position.set(0, 0.18, 0.02);
  sheetPivot.add(sash);

  const sealGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 0.06, 12));
  sealGeo.rotateX(Math.PI / 2);
  const seal = addCast(new THREE.Mesh(sealGeo, sealMat));
  seal.position.set(0, 0.18, 0.11);
  sheetPivot.add(seal);

  // Expressive angry cartoon eyes & folded brows on front (+Z)
  const eyeGeo = ctx.trackGeo(new THREE.SphereGeometry(0.125, 12, 10));
  const pupilGeo = ctx.trackGeo(new THREE.SphereGeometry(0.062, 10, 8));
  const browGeo = ctx.trackGeo(new THREE.BoxGeometry(0.24, 0.055, 0.06));
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(eyeGeo, whiteMat);
    eye.position.set(side * 0.18, 0.68, 0.12);
    eye.scale.set(1, 1.05, 0.65);
    sheetPivot.add(eye);

    const pupil = new THREE.Mesh(pupilGeo, darkMat);
    pupil.position.set(side * 0.17, 0.67, 0.185);
    sheetPivot.add(pupil);

    const brow = new THREE.Mesh(browGeo, darkMat);
    brow.position.set(side * 0.19, 0.81, 0.17);
    brow.rotation.z = -side * 0.28;
    sheetPivot.add(brow);
  }

  // Chattering folded paper jaw
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, 0.42, 0.1);
  const jawGeo = ctx.trackGeo(new THREE.BoxGeometry(0.46, 0.12, 0.12));
  const jawMesh = addCast(new THREE.Mesh(jawGeo, darkMat));
  jawMesh.position.set(0, -0.04, 0.03);
  jawPivot.add(jawMesh);
  sheetPivot.add(jawPivot);

  return makeRigController(ctx, (t, _dt, windup, hurt) => {
    const hop = Math.abs(Math.sin(t * 7.5));
    const sy = 1 + (hop - 0.45) * 0.16 - windup * 0.22 - hurt * 0.16;
    const sxz = 1 / Math.sqrt(Math.max(0.55, sy));
    ctx.body.scale.set(sxz, sy, sxz);
    ctx.body.position.set(0, hop * 0.12 * (1 - windup * 0.7), -windup * 0.18 - hurt * 0.15);

    sheetPivot.rotation.x = -windup * 0.42 - hurt * 0.35 + Math.sin(t * 7.5) * 0.08;
    sheetPivot.rotation.z = Math.cos(t * 7.5) * 0.12 + hurt * Math.sin(t * 50) * 0.18;

    leftFoot.position.y = 0.07 + Math.max(0, Math.sin(t * 7.5)) * 0.08;
    rightFoot.position.y = 0.07 + Math.max(0, -Math.sin(t * 7.5)) * 0.08;

    const earFlap = 0.35 + Math.sin(t * 14) * 0.16 + windup * 0.45;
    leftEar.rotation.z = earFlap;
    rightEar.rotation.z = -earFlap;

    jawPivot.rotation.x = 0.15 + Math.abs(Math.sin(t * 12)) * 0.28 + windup * 0.45;
  });
}

function buildStampMinion(chapter: number): FoeRig {
  const ctx = createRigContext('Foe_Stamp');
  const accent = getChapterAccent(chapter);

  const woodMat = ctx.mat({ color: '#7a3b1e', roughness: 0.46, metalness: 0.06 });
  const darkWoodMat = ctx.mat({ color: '#4d2311', roughness: 0.52, metalness: 0.06 });
  const brassMat = ctx.mat({ color: '#e8bd52', emissive: '#362506', emissiveIntensity: 0.16, roughness: 0.28, metalness: 0.46 });
  const inkPadMat = ctx.mat({ color: '#a81324', roughness: 0.55, emissive: '#45050d', emissiveIntensity: 0.28 }, true, true);
  const eyeGlowMat = ctx.mat({ color: accent, emissive: accent, emissiveIntensity: 0.8, roughness: 0.2 }, true, true);
  const darkMat = ctx.mat({ color: '#17191f', roughness: 0.4 });

  // Heavy crimson rubber ink-pad sole at y = 0..0.11
  const padGeo = ctx.trackGeo(new THREE.BoxGeometry(0.84, 0.11, 0.68));
  const pad = addCast(new THREE.Mesh(padGeo, inkPadMat));
  pad.position.set(0, 0.055, 0);
  ctx.body.add(pad);

  // Chunky wooden stamp block (y = 0.11..0.54)
  const blockGeo = ctx.trackGeo(new THREE.BoxGeometry(0.88, 0.42, 0.72));
  const block = addCast(new THREE.Mesh(blockGeo, darkWoodMat));
  block.position.set(0, 0.32, 0);
  ctx.body.add(block);

  // Brushed brass waist band
  const bandGeo = ctx.trackGeo(new THREE.BoxGeometry(0.92, 0.09, 0.76));
  const band = addCast(new THREE.Mesh(bandGeo, brassMat));
  band.position.set(0, 0.51, 0);
  ctx.body.add(band);

  // Turned wooden handle & big glossy knob (y = 0.55..1.30)
  const neckGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 0.42, 14));
  const neck = addCast(new THREE.Mesh(neckGeo, woodMat));
  neck.position.set(0, 0.74, 0);
  ctx.body.add(neck);

  const collarGeo = ctx.trackGeo(new THREE.TorusGeometry(0.17, 0.035, 8, 16));
  collarGeo.rotateX(Math.PI / 2);
  const collar = addCast(new THREE.Mesh(collarGeo, brassMat));
  collar.position.set(0, 0.92, 0);
  ctx.body.add(collar);

  const knobGeo = ctx.trackGeo(new THREE.SphereGeometry(0.24, 16, 12));
  knobGeo.scale(1.06, 0.85, 1.06);
  const knob = addCast(new THREE.Mesh(knobGeo, woodMat));
  knob.position.set(0, 1.11, 0);
  ctx.body.add(knob);

  // Angry brass brow visor & glaring eyes on front (+Z)
  const visorGeo = ctx.trackGeo(new THREE.BoxGeometry(0.76, 0.08, 0.14));
  const visor = addCast(new THREE.Mesh(visorGeo, brassMat));
  visor.position.set(0, 0.44, 0.36);
  visor.rotation.x = 0.18;
  ctx.body.add(visor);

  const eyeGeo = ctx.trackGeo(new THREE.BoxGeometry(0.16, 0.09, 0.06));
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    eye.position.set(side * 0.19, 0.35, 0.36);
    eye.rotation.z = -side * 0.2;
    ctx.body.add(eye);
  }

  const mouthGeo = ctx.trackGeo(new THREE.BoxGeometry(0.42, 0.07, 0.06));
  const mouth = new THREE.Mesh(mouthGeo, darkMat);
  mouth.position.set(0, 0.2, 0.36);
  ctx.body.add(mouth);

  return makeRigController(ctx, (t, _dt, windup, hurt) => {
    const stompCycle = Math.pow(Math.abs(Math.sin(t * 4.8)), 0.7);
    const windLift = windup * 0.42;
    const squash = windup > 0.1 ? 1 + windup * 0.14 : 0.88 + stompCycle * 0.22;
    const sy = Math.max(0.74, squash - hurt * 0.18);
    const sxz = 1 / Math.sqrt(sy);

    ctx.body.scale.set(sxz, sy, sxz);
    ctx.body.position.set(0, stompCycle * 0.16 * (1 - windup) + windLift, -windup * 0.16 - hurt * 0.16);
    ctx.body.rotation.x = -windup * 0.48 - hurt * 0.32 + (1 - stompCycle) * 0.08;
    ctx.body.rotation.z = Math.sin(t * 4.8) * 0.07 + hurt * Math.sin(t * 54) * 0.16;
  });
}

function buildBotMinion(chapter: number): FoeRig {
  const ctx = createRigContext('Foe_Bot');
  const accent = getChapterAccent(chapter);

  const screenTex = getFoeCanvasTexture(`bot_screen_${getChapterIndex(chapter)}`, 256, 256, (c, w, h) => {
    c.fillStyle = '#0d1424';
    c.fillRect(0, 0, w, h);
    // Subtle scanlines
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 2);
    // Top notification pill
    c.fillStyle = '#ef4444';
    c.fillRect(24, 18, 84, 30);
    c.fillStyle = '#ffffff';
    c.font = 'bold 18px sans-serif';
    c.textAlign = 'center';
    c.fillText('99+ BOT', 66, 39);
    // Glowing angry cyber eyes
    c.fillStyle = accent;
    c.beginPath();
    c.moveTo(42, 92);
    c.lineTo(110, 114);
    c.lineTo(100, 146);
    c.lineTo(42, 132);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(w - 42, 92);
    c.lineTo(w - 110, 114);
    c.lineTo(w - 100, 146);
    c.lineTo(w - 42, 132);
    c.closePath();
    c.fill();
    // Smug pixel zigzag grin
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(54, 196);
    c.lineTo(86, 178);
    c.lineTo(128, 202);
    c.lineTo(170, 178);
    c.lineTo(202, 196);
    c.stroke();
  });

  const chassisMat = ctx.mat({ color: '#222836', roughness: 0.3, metalness: 0.58 });
  const screenMat = ctx.mat({ map: screenTex, emissive: '#1e293b', emissiveIntensity: 0.65, roughness: 0.18 }, true, true);
  const accentGlowMat = ctx.mat({ color: accent, emissive: accent, emissiveIntensity: 0.9, roughness: 0.25 }, true, true);
  const alertMat = ctx.mat({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 0.85, roughness: 0.25 }, false, true);

  // Subtle holographic hover shadow/thruster ring at y = 0.03
  const groundRingGeo = ctx.trackGeo(new THREE.RingGeometry(0.26, 0.36, 20));
  groundRingGeo.rotateX(-Math.PI / 2);
  const groundRing = new THREE.Mesh(groundRingGeo, accentGlowMat);
  groundRing.position.y = 0.03;
  ctx.root.add(groundRing);

  // Thruster cone (y = 0.16..0.38)
  const thrusterGeo = ctx.trackGeo(new THREE.ConeGeometry(0.22, 0.24, 12));
  const thruster = addCast(new THREE.Mesh(thrusterGeo, chassisMat));
  thruster.position.set(0, 0.28, 0);
  thruster.rotation.x = Math.PI;
  ctx.body.add(thruster);

  const flameGeo = ctx.trackGeo(new THREE.ConeGeometry(0.13, 0.22, 10));
  const flame = new THREE.Mesh(flameGeo, accentGlowMat);
  flame.position.set(0, 0.13, 0);
  flame.rotation.x = Math.PI;
  ctx.body.add(flame);

  // Smartphone/monitor drone chassis (y = 0.36..1.04)
  const shellGeo = ctx.trackGeo(new THREE.BoxGeometry(0.76, 0.66, 0.42));
  const shell = addCast(new THREE.Mesh(shellGeo, chassisMat));
  shell.position.set(0, 0.7, 0);
  ctx.body.add(shell);

  const screenGeo = ctx.trackGeo(new THREE.PlaneGeometry(0.64, 0.54));
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.set(0, 0.7, 0.215);
  ctx.body.add(screen);

  // Twin bobbing Wi-Fi antennas (y = 1.02..1.32)
  const antGroup = new THREE.Group();
  antGroup.position.set(0, 1.03, 0);
  ctx.body.add(antGroup);

  const rodGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.022, 0.03, 0.24, 8));
  const bulbGeo = ctx.trackGeo(new THREE.SphereGeometry(0.068, 10, 8));
  for (const side of [-1, 1] as const) {
    const rod = addCast(new THREE.Mesh(rodGeo, chassisMat));
    rod.position.set(side * 0.22, 0.11, 0);
    rod.rotation.z = -side * 0.26;
    antGroup.add(rod);

    const bulb = new THREE.Mesh(bulbGeo, alertMat);
    bulb.position.set(side * 0.26, 0.23, 0);
    antGroup.add(bulb);
  }

  // Orbiting red notification cubes
  const orbitGroup = new THREE.Group();
  orbitGroup.position.set(0, 0.72, 0);
  ctx.body.add(orbitGroup);
  const notifGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.075, 0));
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2;
    const n = new THREE.Mesh(notifGeo, alertMat);
    n.position.set(Math.cos(ang) * 0.56, Math.sin(ang * 2) * 0.08, Math.sin(ang) * 0.56);
    orbitGroup.add(n);
  }

  return makeRigController(ctx, (t, dt, windup, hurt) => {
    const hover = Math.sin(t * 4.5) * 0.09;
    ctx.body.position.set(0, hover + windup * 0.14, -windup * 0.15 - hurt * 0.18);
    ctx.body.rotation.x = 0.08 - windup * 0.34 - hurt * 0.35;
    ctx.body.rotation.z = Math.sin(t * 2.8) * 0.09 + hurt * Math.sin(t * 58) * 0.2;
    const s = 1 - hurt * 0.12;
    ctx.body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));

    orbitGroup.rotation.y += dt * (2.4 + windup * 8.5);
    antGroup.rotation.z = Math.sin(t * 9) * (0.08 + windup * 0.2);
    flame.scale.setScalar(0.85 + Math.sin(t * 24) * 0.2 + windup * 0.45);
    groundRing.scale.setScalar(0.92 + Math.sin(t * 4.5) * 0.12 + windup * 0.25);
  });
}

/* ============================================================================
 * 6 UNIQUE SATIRICAL BOSSES (~3.0 tall, feet at y = 0, facing +Z)
 * ========================================================================== */

/** Chapter 1 Boss: Rei do Viaduto (Viaduct Contract King, ~3.02 tall) */
function buildBoss1ViaductKing(): FoeRig {
  const ctx = createRigContext('Boss_Ch1_ViaductKing');

  const hazardTex = getFoeCanvasTexture('boss1_hazard', 256, 128, (c, w, h) => {
    c.fillStyle = '#f59e0b';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#18181b';
    for (let i = -h; i < w + h; i += 40) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 20, 0);
      c.lineTo(i - h + 20, h);
      c.lineTo(i - h, h);
      c.closePath();
      c.fill();
    }
  });

  const roadTex = getFoeCanvasTexture('boss1_road', 256, 128, (c, w, h) => {
    c.fillStyle = '#3f444c';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#facc15';
    for (let x = 14; x < w; x += 52) c.fillRect(x, h / 2 - 6, 30, 12);
    c.fillStyle = '#e5e7eb';
    c.fillRect(0, 8, w, 6);
    c.fillRect(0, h - 14, w, 6);
  });

  const contractTex = getFoeCanvasTexture('boss1_aditivo', 256, 128, (c, w, h) => {
    c.fillStyle = '#faf5e4';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#dc2626';
    c.fillRect(0, 0, w, 34);
    c.fillStyle = '#ffffff';
    c.font = 'bold 20px sans-serif';
    c.textAlign = 'center';
    c.fillText('ADITIVO Nº 47', w / 2, 24);
    c.fillStyle = '#334155';
    c.font = 'bold 22px sans-serif';
    c.fillText('R$ 999.000.000', w / 2, 84);
  });

  const concreteMat = ctx.mat({ color: '#8f9499', roughness: 0.9, metalness: 0.04 });
  const darkConcreteMat = ctx.mat({ color: '#61666c', roughness: 0.92, metalness: 0.06 });
  const hazardMat = ctx.mat({ map: hazardTex, roughness: 0.58 });
  const roadMat = ctx.mat({ map: roadTex, roughness: 0.85 });
  const rustMat = ctx.mat({ color: '#7c3a1d', roughness: 0.72, metalness: 0.55 });
  const goldMat = ctx.mat({ color: '#f7c948', emissive: '#3d2905', emissiveIntensity: 0.2, roughness: 0.24, metalness: 0.48 });
  const coneMat = ctx.mat({ color: '#f97316', roughness: 0.36 });
  const whiteMat = ctx.mat({ color: '#f8fafc', roughness: 0.4 });
  const beaconMat = ctx.mat({ color: '#ff8800', emissive: '#ff6a00', emissiveIntensity: 1.15, roughness: 0.2 }, true, true);
  const contractMat = ctx.mat({ map: contractTex, roughness: 0.8, side: THREE.DoubleSide });

  // Heavy concrete pier feet with hazard stripes (y = 0..0.48)
  const footGeo = ctx.trackGeo(new THREE.BoxGeometry(0.62, 0.34, 0.82));
  const stripeGeo = ctx.trackGeo(new THREE.BoxGeometry(0.66, 0.14, 0.86));
  const leftFoot = new THREE.Group();
  leftFoot.position.set(-0.46, 0, 0);
  leftFoot.add(addCast(new THREE.Mesh(footGeo, darkConcreteMat)));
  leftFoot.children[0].position.y = 0.17;
  const lfStripe = addCast(new THREE.Mesh(stripeGeo, hazardMat));
  lfStripe.position.y = 0.38;
  leftFoot.add(lfStripe);

  const rightFoot = new THREE.Group();
  rightFoot.position.set(0.46, 0, 0);
  rightFoot.add(addCast(new THREE.Mesh(footGeo, darkConcreteMat)));
  rightFoot.children[0].position.y = 0.17;
  const rfStripe = addCast(new THREE.Mesh(stripeGeo, hazardMat));
  rfStripe.position.y = 0.38;
  rightFoot.add(rfStripe);
  ctx.body.add(leftFoot, rightFoot);

  // Brutalist viaduct pillar torso (y = 0.44..1.76)
  const torso = new THREE.Group();
  torso.position.set(0, 0.44, 0);
  ctx.body.add(torso);

  const pillarGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.76, 0.56, 1.32, 8));
  const pillar = addCast(new THREE.Mesh(pillarGeo, concreteMat));
  pillar.position.y = 0.66;
  torso.add(pillar);

  // Broken highway-deck royal shoulder mantle across upper back
  const deckGeo = ctx.trackGeo(new THREE.BoxGeometry(2.15, 0.24, 0.92));
  const deck = addCast(new THREE.Mesh(deckGeo, roadMat));
  deck.position.set(0, 1.24, -0.05);
  torso.add(deck);

  // Exposed rusted rebar spikes jutting from the broken deck ends
  const rebarGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.46, 6));
  rebarGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    for (let k = -1; k <= 1; k++) {
      const rebar = addCast(new THREE.Mesh(rebarGeo, rustMat));
      rebar.position.set(side * 1.18, 1.24 + k * 0.06, -0.05 + k * 0.18);
      rebar.rotation.y = side * k * 0.18;
      torso.add(rebar);
    }
  }

  // Head block + stern steel I-beam brow + beacon eyes (y = 1.76..2.44)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.36, 0.05);
  torso.add(headGroup);

  const headGeo = ctx.trackGeo(new THREE.BoxGeometry(1.06, 0.68, 0.88));
  const headMesh = addCast(new THREE.Mesh(headGeo, concreteMat));
  headMesh.position.y = 0.34;
  headGroup.add(headMesh);

  const browGeo = ctx.trackGeo(new THREE.BoxGeometry(1.16, 0.12, 0.26));
  const brow = addCast(new THREE.Mesh(browGeo, rustMat));
  brow.position.set(0, 0.54, 0.4);
  brow.rotation.x = 0.16;
  headGroup.add(brow);

  const eyeGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.11, 0.12, 0.16, 12));
  eyeGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(eyeGeo, beaconMat);
    eye.position.set(side * 0.28, 0.4, 0.44);
    headGroup.add(eye);
  }

  // Hinged jaw chewing a fluttering ADITIVO contract ribbon
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, 0.16, 0.38);
  const jawGeo = ctx.trackGeo(new THREE.BoxGeometry(0.84, 0.18, 0.22));
  jawGroup.add(addCast(new THREE.Mesh(jawGeo, darkConcreteMat)));
  const scrollGeo = ctx.trackGeo(new THREE.PlaneGeometry(0.62, 0.36));
  const scroll = new THREE.Mesh(scrollGeo, contractMat);
  scroll.position.set(0, -0.18, 0.14);
  scroll.rotation.x = -0.25;
  jawGroup.add(scroll);
  headGroup.add(jawGroup);

  // Regal Golden Hard-Hat Crown spiked with miniature traffic cones (y = 2.40..3.02)
  const crownGeo = ctx.trackGeo(new THREE.SphereGeometry(0.62, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const crown = addCast(new THREE.Mesh(crownGeo, goldMat));
  crown.position.set(0, 0.64, 0);
  headGroup.add(crown);

  const brimGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.68, 0.72, 0.07, 18));
  const brim = addCast(new THREE.Mesh(brimGeo, goldMat));
  brim.position.set(0, 0.67, 0.08);
  headGroup.add(brim);

  const miniConeGeo = ctx.trackGeo(new THREE.ConeGeometry(0.12, 0.32, 10));
  const miniStripeGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.068, 0.085, 0.07, 10));
  for (const [cx, cz, rz] of [
    [0, 0.12, 0],
    [-0.36, -0.02, 0.35],
    [0.36, -0.02, -0.35],
  ] as const) {
    const cg = new THREE.Group();
    cg.position.set(cx, 1.08, cz);
    cg.rotation.z = rz;
    cg.add(addCast(new THREE.Mesh(miniConeGeo, coneMat)));
    const st = new THREE.Mesh(miniStripeGeo, whiteMat);
    st.position.y = 0.02;
    cg.add(st);
    headGroup.add(cg);
  }

  // Giant floating Traffic-Cone Scepter on right flank
  const scepter = new THREE.Group();
  scepter.position.set(1.22, 1.12, 0.32);
  const staffGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.055, 0.045, 1.55, 8));
  scepter.add(addCast(new THREE.Mesh(staffGeo, goldMat)));
  const bigConeGeo = ctx.trackGeo(new THREE.ConeGeometry(0.24, 0.56, 12));
  const bigCone = addCast(new THREE.Mesh(bigConeGeo, coneMat));
  bigCone.position.y = 0.92;
  scepter.add(bigCone);
  const bigStripeGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.12, 0.155, 0.12, 12));
  const bigStripe = new THREE.Mesh(bigStripeGeo, whiteMat);
  bigStripe.position.y = 0.94;
  scepter.add(bigStripe);
  torso.add(scepter);

  return makeRigController(ctx, (t, _dt, windup, hurt) => {
    const stomp = Math.abs(Math.sin(t * 2.8));
    const sy = 1 + (stomp - 0.5) * 0.08 - windup * 0.14 - hurt * 0.12;
    const sxz = 1 / Math.sqrt(sy);
    ctx.body.scale.set(sxz, sy, sxz);
    ctx.body.position.set(0, stomp * 0.09, -windup * 0.25 - hurt * 0.22);

    torso.rotation.x = -windup * 0.32 - hurt * 0.28 + Math.sin(t * 2.8) * 0.05;
    torso.rotation.z = Math.cos(t * 2.8) * 0.06 + hurt * Math.sin(t * 48) * 0.12;
    jawGroup.rotation.x = 0.12 + Math.abs(Math.sin(t * 5.2)) * 0.26 + windup * 0.45;
    scroll.rotation.x = -0.25 + Math.sin(t * 9) * 0.16;

    scepter.position.y = 1.12 + Math.sin(t * 3.4) * 0.12 + windup * 0.48;
    scepter.rotation.x = -0.25 - windup * 0.72;
    scepter.rotation.z = -0.18 + Math.sin(t * 2.8) * 0.08;
  });
}

/** Chapter 2 Boss: Arquivista-Mor do Cartório (Notary Bureaucracy Colossus, ~3.00 tall) */
function buildBoss2NotaryBureaucracy(): FoeRig {
  const ctx = createRigContext('Boss_Ch2_NotaryColossus');

  const ledgerMatGreen = ctx.mat({ color: '#1b4332', roughness: 0.72 });
  const ledgerMatBurgundy = ctx.mat({ color: '#6b1426', roughness: 0.72 });
  const ledgerMatNavy = ctx.mat({ color: '#1d2d50', roughness: 0.72 });
  const pagesMat = ctx.mat({ color: '#f2e8cf', roughness: 0.88 });
  const brassMat = ctx.mat({ color: '#ebc152', emissive: '#362505', emissiveIntensity: 0.16, roughness: 0.26, metalness: 0.48 });
  const redTapeMat = ctx.mat({ color: '#dc2626', roughness: 0.42, emissive: '#450508', emissiveIntensity: 0.25 }, true, true);
  const visorMat = ctx.mat({ color: '#10b981', emissive: '#059669', emissiveIntensity: 0.55, roughness: 0.2, transparent: true, opacity: 0.86 }, false, true);
  const woodMat = ctx.mat({ color: '#6b3218', roughness: 0.45 });
  const cabinetMat = ctx.mat({ color: '#475569', roughness: 0.5, metalness: 0.4 });
  const eyeMat = ctx.mat({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 1.0, roughness: 0.2 }, true, true);

  // Heavy filing-cabinet feet at y = 0..0.48
  const cabGeo = ctx.trackGeo(new THREE.BoxGeometry(0.58, 0.46, 0.76));
  const pullGeo = ctx.trackGeo(new THREE.BoxGeometry(0.24, 0.05, 0.06));
  for (const side of [-1, 1] as const) {
    const cab = addCast(new THREE.Mesh(cabGeo, cabinetMat));
    cab.position.set(side * 0.44, 0.23, 0);
    ctx.body.add(cab);
    const pull = new THREE.Mesh(pullGeo, brassMat);
    pull.position.set(side * 0.44, 0.28, 0.4);
    ctx.body.add(pull);
  }

  // Stacked towering Cartório ledgers torso (y = 0.46..1.86)
  const stack = new THREE.Group();
  stack.position.set(0, 0.46, 0);
  ctx.body.add(stack);

  const ledgerSpecs = [
    { y: 0.22, w: 1.48, h: 0.42, d: 1.04, ry: 0.08, mat: ledgerMatNavy },
    { y: 0.66, w: 1.56, h: 0.44, d: 1.08, ry: -0.09, mat: ledgerMatBurgundy },
    { y: 1.12, w: 1.44, h: 0.44, d: 1.0, ry: 0.05, mat: ledgerMatGreen },
  ];
  for (const ls of ledgerSpecs) {
    const book = new THREE.Group();
    book.position.y = ls.y;
    book.rotation.y = ls.ry;
    const coverGeo = ctx.trackGeo(new THREE.BoxGeometry(ls.w, ls.h, ls.d));
    book.add(addCast(new THREE.Mesh(coverGeo, ls.mat)));
    // Cream pages recessed slightly on right/front
    const pgGeo = ctx.trackGeo(new THREE.BoxGeometry(ls.w - 0.14, ls.h - 0.08, ls.d - 0.08));
    const pg = new THREE.Mesh(pgGeo, pagesMat);
    pg.position.set(0.06, 0, 0.04);
    book.add(pg);
    // Gold spine ribs on front-left edge
    const ribGeo = ctx.trackGeo(new THREE.BoxGeometry(0.06, ls.h + 0.02, 0.08));
    for (const rx of [-0.52, -0.18, 0.18, 0.52]) {
      const rib = new THREE.Mesh(ribGeo, brassMat);
      rib.position.set(rx, 0, ls.d * 0.5);
      book.add(rib);
    }
    stack.add(book);
  }

  // Red bureaucratic tape belt + colossal crimson wax seal buckle
  const beltGeo = ctx.trackGeo(new THREE.BoxGeometry(1.62, 0.14, 1.14));
  const belt = addCast(new THREE.Mesh(beltGeo, redTapeMat));
  belt.position.set(0, 0.68, 0);
  stack.add(belt);

  const waxGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.09, 16));
  waxGeo.rotateX(Math.PI / 2);
  const wax = addCast(new THREE.Mesh(waxGeo, redTapeMat));
  wax.position.set(0, 0.68, 0.58);
  stack.add(wax);

  // Twin spinning rotary date-stamp pauldrons on shoulders
  const leftDrum = new THREE.Group();
  leftDrum.position.set(-0.98, 1.24, 0);
  const rightDrum = new THREE.Group();
  rightDrum.position.set(0.98, 1.24, 0);
  const drumGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.38, 12));
  drumGeo.rotateZ(Math.PI / 2);
  const drumRingGeo = ctx.trackGeo(new THREE.TorusGeometry(0.29, 0.035, 6, 14));
  drumRingGeo.rotateY(Math.PI / 2);
  for (const d of [leftDrum, rightDrum]) {
    d.add(addCast(new THREE.Mesh(drumGeo, cabinetMat)));
    for (const ox of [-0.1, 0, 0.1]) {
      const r = new THREE.Mesh(drumRingGeo, brassMat);
      r.position.x = ox;
      d.add(r);
    }
    stack.add(d);
  }

  // Giant Notary Head (y = 1.86..2.62) + Stamp Handle Crown (2.62..3.00)
  const head = new THREE.Group();
  head.position.set(0, 1.4, 0.04);
  stack.add(head);

  const headGeo = ctx.trackGeo(new THREE.BoxGeometry(0.96, 0.68, 0.86));
  const headMesh = addCast(new THREE.Mesh(headGeo, woodMat));
  headMesh.position.y = 0.34;
  head.add(headMesh);

  // Green translucent banker's eyeshade visor
  const visorGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.58, 0.64, 0.08, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84));
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.56, 0.18);
  visor.rotation.x = 0.24;
  head.add(visor);

  // Glaring eyes + golden monocle on viewer-right eye
  const eyeGeo = ctx.trackGeo(new THREE.SphereGeometry(0.11, 10, 8));
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.24, 0.4, 0.44);
    head.add(eye);
  }
  const monocleGeo = ctx.trackGeo(new THREE.TorusGeometry(0.16, 0.025, 8, 18));
  const monocle = new THREE.Mesh(monocleGeo, brassMat);
  monocle.position.set(0.24, 0.4, 0.48);
  head.add(monocle);

  // Sliding filing-drawer jaw overflowing with triplicate papers
  const drawerJaw = new THREE.Group();
  drawerJaw.position.set(0, 0.12, 0.35);
  const drawerGeo = ctx.trackGeo(new THREE.BoxGeometry(0.68, 0.2, 0.38));
  drawerJaw.add(addCast(new THREE.Mesh(drawerGeo, cabinetMat)));
  const paperStackGeo = ctx.trackGeo(new THREE.BoxGeometry(0.58, 0.14, 0.28));
  const paperStack = new THREE.Mesh(paperStackGeo, pagesMat);
  paperStack.position.set(0, 0.1, 0.02);
  drawerJaw.add(paperStack);
  head.add(drawerJaw);

  // Brass stamp-handle finial crown (y = 2.54..3.00)
  const stemGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.14, 0.24, 0.24, 12));
  const stem = addCast(new THREE.Mesh(stemGeo, brassMat));
  stem.position.y = 0.8;
  head.add(stem);
  const finialGeo = ctx.trackGeo(new THREE.SphereGeometry(0.22, 14, 10));
  const finial = addCast(new THREE.Mesh(finialGeo, woodMat));
  finial.position.y = 0.98;
  head.add(finial);

  // Hovering colossal master rubber stamp on right flank
  const giantStamp = new THREE.Group();
  giantStamp.position.set(1.24, 0.88, 0.36);
  const gsBase = addCast(new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.56, 0.26, 0.46)), woodMat));
  const gsPad = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.54, 0.08, 0.44)), redTapeMat);
  gsPad.position.y = -0.16;
  const gsKnob = addCast(new THREE.Mesh(ctx.trackGeo(new THREE.SphereGeometry(0.18, 12, 10)), brassMat));
  gsKnob.position.y = 0.32;
  giantStamp.add(gsBase, gsPad, gsKnob);
  stack.add(giantStamp);

  return makeRigController(ctx, (t, dt, windup, hurt) => {
    const sway = Math.sin(t * 2.5);
    const sy = 1 + Math.sin(t * 5) * 0.04 - windup * 0.12 - hurt * 0.14;
    const sxz = 1 / Math.sqrt(sy);
    ctx.body.scale.set(sxz, sy, sxz);
    ctx.body.position.set(0, 0, -windup * 0.22 - hurt * 0.2);

    stack.rotation.z = sway * 0.065 + hurt * Math.sin(t * 46) * 0.12;
    stack.rotation.x = -windup * 0.28 - hurt * 0.26;
    leftDrum.rotation.x += dt * (2.5 + windup * 9);
    rightDrum.rotation.x -= dt * (2.5 + windup * 9);

    drawerJaw.position.z = 0.35 + Math.abs(Math.sin(t * 4.5)) * 0.14 + windup * 0.16;
    giantStamp.position.y = 0.88 + Math.sin(t * 3.8) * 0.14 + windup * 0.65;
    giantStamp.rotation.x = -windup * 0.45;
  });
}

/** Chapter 3 Boss: Dilúvio de Promessas (Flooding Promises Leviathan, ~3.02 tall) */
function buildBoss3FloodingPromises(): FoeRig {
  const ctx = createRigContext('Boss_Ch3_FloodingPromises');

  const bannerTex = getFoeCanvasTexture('boss3_banner', 256, 128, (c, w, h) => {
    c.fillStyle = '#fde047';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#0f172a';
    c.fillRect(0, 0, w, 16);
    c.fillRect(0, h - 16, w, 16);
    c.fillStyle = '#0f172a';
    c.font = 'bold 26px sans-serif';
    c.textAlign = 'center';
    c.fillText('100% SECO!', w / 2, 58);
    c.fillStyle = '#dc2626';
    c.font = 'bold 20px sans-serif';
    c.fillText('OBRA ENTREGUE', w / 2, 92);
  });

  const waterMat = ctx.mat({ color: '#0e7490', roughness: 0.22, metalness: 0.18, transparent: true, opacity: 0.88 });
  const foamMat = ctx.mat({ color: '#67e8f9', emissive: '#06b6d4', emissiveIntensity: 0.45, roughness: 0.25 }, true, true);
  const pipeMat = ctx.mat({ color: '#64748b', roughness: 0.76, metalness: 0.25 });
  const ironMat = ctx.mat({ color: '#27272a', roughness: 0.62, metalness: 0.72 });
  const bannerMat = ctx.mat({ map: bannerTex, roughness: 0.7 });
  const cloudMat = ctx.mat({ color: '#334155', roughness: 0.92 });
  const brassMat = ctx.mat({ color: '#f2c444', emissive: '#382605', emissiveIntensity: 0.18, roughness: 0.26, metalness: 0.46 });
  const umbrellaMat = ctx.mat({ color: '#ef4444', roughness: 0.48, side: THREE.DoubleSide });
  const boltMat = ctx.mat({ color: '#fde047', emissive: '#facc15', emissiveIntensity: 1.2, roughness: 0.2 }, true, true);

  // Swirling storm-drain vortex base (y = 0..0.34)
  const vortex = new THREE.Group();
  ctx.body.add(vortex);

  const poolGeo = ctx.trackGeo(new THREE.CylinderGeometry(1.06, 1.16, 0.18, 22));
  const pool = addCast(new THREE.Mesh(poolGeo, waterMat));
  pool.position.y = 0.09;
  vortex.add(pool);

  const ringGeo = ctx.trackGeo(new THREE.TorusGeometry(0.84, 0.06, 8, 20));
  ringGeo.rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, foamMat);
  ring.position.y = 0.2;
  vortex.add(ring);

  // Tilted iron bueiro manhole grate sticking out of the swirl
  const grateGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.07, 14));
  const grate = addCast(new THREE.Mesh(grateGeo, ironMat));
  grate.position.set(0.62, 0.3, 0.56);
  grate.rotation.set(0.45, 0.2, -0.3);
  vortex.add(grate);

  // Rising corrugated concrete drainage culvert torso (y = 0.24..1.72)
  const torso = new THREE.Group();
  torso.position.set(0, 0.24, 0);
  ctx.body.add(torso);

  const culvertGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.68, 0.76, 1.46, 16));
  const culvert = addCast(new THREE.Mesh(culvertGeo, pipeMat));
  culvert.position.y = 0.73;
  torso.add(culvert);

  // Corrugation ribs + campaign promise banner wrap
  const ribGeo = ctx.trackGeo(new THREE.TorusGeometry(0.73, 0.055, 6, 18));
  ribGeo.rotateX(Math.PI / 2);
  for (const ry of [0.3, 0.62, 0.94, 1.26]) {
    const r = addCast(new THREE.Mesh(ribGeo, ironMat));
    r.position.y = ry;
    torso.add(r);
  }

  const bannerGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.77, 0.77, 0.44, 18, 1, true, -Math.PI * 0.45, Math.PI * 0.9));
  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.y = 0.78;
  torso.add(banner);

  // Twin side storm-drain nozzles gushing translucent water jets
  const nozzleGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.4, 12));
  nozzleGeo.rotateZ(Math.PI / 2);
  const jetGeo = ctx.trackGeo(new THREE.ConeGeometry(0.24, 0.72, 10));
  const jets: THREE.Mesh[] = [];
  for (const side of [-1, 1] as const) {
    const nz = addCast(new THREE.Mesh(nozzleGeo, ironMat));
    nz.position.set(side * 0.78, 1.02, 0.08);
    torso.add(nz);

    const jet = new THREE.Mesh(jetGeo, foamMat);
    jet.position.set(side * 1.08, 0.72, 0.14);
    jet.rotation.z = side * 0.42;
    torso.add(jet);
    jets.push(jet);
  }

  // Storm-cloud head + brass megaphone snout (y = 1.68..2.52)
  const head = new THREE.Group();
  head.position.set(0, 1.48, 0);
  torso.add(head);

  const cloudPuffs: Array<[number, number, number, number]> = [
    [0, 0.36, 0, 0.56],
    [-0.46, 0.28, 0.04, 0.42],
    [0.46, 0.28, 0.04, 0.42],
    [-0.24, 0.58, -0.06, 0.38],
    [0.24, 0.58, -0.06, 0.38],
  ];
  for (const [x, y, z, r] of cloudPuffs) {
    const puff = addCast(new THREE.Mesh(ctx.trackGeo(new THREE.DodecahedronGeometry(r, 1)), cloudMat));
    puff.position.set(x, y, z);
    head.add(puff);
  }

  // Electric storm eyes
  const eyeGeo = ctx.trackGeo(new THREE.SphereGeometry(0.12, 10, 8));
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(eyeGeo, boltMat);
    eye.position.set(side * 0.24, 0.44, 0.48);
    head.add(eye);
  }

  // Protruding brass megaphone snout broadcasting hollow promises (+Z)
  const megaphone = new THREE.Group();
  megaphone.position.set(0, 0.18, 0.48);
  const coneGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.32, 0.11, 0.54, 14, 1, true));
  coneGeo.rotateX(Math.PI / 2);
  megaphone.add(addCast(new THREE.Mesh(coneGeo, brassMat)));
  const lipGeo = ctx.trackGeo(new THREE.TorusGeometry(0.32, 0.035, 8, 16));
  const lip = new THREE.Mesh(lipGeo, foamMat);
  lip.position.z = 0.27;
  megaphone.add(lip);
  head.add(megaphone);

  // Inside-out broken campaign umbrella crown (y = 2.48..3.02)
  const umbrella = new THREE.Group();
  umbrella.position.set(0, 0.78, -0.04);
  const pole = addCast(new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.52, 8)), ironMat));
  pole.position.y = 0.24;
  umbrella.add(pole);
  // Inverted cone canopy (blown inside-out by the storm!)
  const canopyGeo = ctx.trackGeo(new THREE.ConeGeometry(0.68, 0.32, 8, 1, true));
  canopyGeo.rotateX(Math.PI);
  const canopy = addCast(new THREE.Mesh(canopyGeo, umbrellaMat));
  canopy.position.y = 0.36;
  umbrella.add(canopy);
  head.add(umbrella);

  // Floating golden lightning bolts
  const bolts = new THREE.Group();
  bolts.position.set(0, 0.52, 0);
  head.add(bolts);
  const boltGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.11, 0));
  boltGeo.scale(0.55, 1.8, 0.55);
  for (const side of [-1, 1] as const) {
    const b = new THREE.Mesh(boltGeo, boltMat);
    b.position.set(side * 0.84, 0.08, 0.22);
    b.rotation.z = side * 0.32;
    bolts.add(b);
  }

  return makeRigController(ctx, (t, dt, windup, hurt) => {
    vortex.rotation.y += dt * (2.2 + windup * 6.5);
    const wave = Math.sin(t * 3.4);
    const sy = 1 + wave * 0.06 - windup * 0.14 - hurt * 0.14;
    const sxz = 1 / Math.sqrt(sy);
    ctx.body.scale.set(sxz, sy, sxz);
    ctx.body.position.set(0, 0, -windup * 0.22 - hurt * 0.2);

    torso.rotation.x = -windup * 0.28 - hurt * 0.26;
    torso.rotation.z = Math.cos(t * 2.6) * 0.07 + hurt * Math.sin(t * 50) * 0.14;

    const megaScale = 1 + Math.abs(Math.sin(t * 8)) * 0.12 + windup * 0.36;
    megaphone.scale.set(megaScale, megaScale, 1 + windup * 0.25);

    umbrella.rotation.z = Math.sin(t * 6.5) * (0.14 + windup * 0.25);
    umbrella.rotation.y += dt * (1.2 + windup * 5);

    bolts.rotation.y -= dt * (1.8 + windup * 7);
    for (let i = 0; i < jets.length; i++) {
      jets[i].scale.y = 0.82 + Math.sin(t * 14 + i * 2) * 0.22 + windup * 0.4;
    }
  });
}

/** Chapter 4 Boss: O Algoritmo Supremo (Influencer Algorithm Overlord, ~3.04 tall) */
function buildBoss4InfluencerAlgorithm(): FoeRig {
  const ctx = createRigContext('Boss_Ch4_InfluencerAlgorithm');

  const feedTex = getFoeCanvasTexture('boss4_feed', 256, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#120b24');
    g.addColorStop(0.55, '#1e103d');
    g.addColorStop(1, '#090b16');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);

    // LIVE badge
    c.fillStyle = '#ef4444';
    c.fillRect(18, 20, 92, 34);
    c.fillStyle = '#ffffff';
    c.font = 'bold 20px sans-serif';
    c.textAlign = 'center';
    c.fillText('● LIVE', 64, 44);
    c.fillStyle = 'rgba(255,255,255,0.2)';
    c.fillRect(122, 20, 114, 34);
    c.fillStyle = '#38bdf8';
    c.fillText('999K', 179, 44);

    // Hyper-stylized clickbait neon eyes
    c.fillStyle = '#ec4899';
    c.beginPath();
    c.moveTo(32, 116);
    c.lineTo(116, 138);
    c.lineTo(104, 184);
    c.lineTo(36, 166);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(w - 32, 116);
    c.lineTo(w - 116, 138);
    c.lineTo(w - 104, 184);
    c.lineTo(w - 36, 166);
    c.closePath();
    c.fill();

    // Cyan pupils
    c.fillStyle = '#38bdf8';
    c.fillRect(66, 140, 22, 22);
    c.fillRect(w - 88, 140, 22, 22);

    // Sharp-toothed viral grin
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(42, 228);
    c.lineTo(214, 228);
    c.lineTo(192, 278);
    c.lineTo(64, 278);
    c.closePath();
    c.fill();
    c.strokeStyle = '#120b24';
    c.lineWidth = 6;
    for (let x = 76; x <= 180; x += 26) {
      c.beginPath();
      c.moveTo(x, 226);
      c.lineTo(x, 280);
      c.stroke();
    }

    // Fake skyrocketing crypto/engagement chart on lower screen
    c.strokeStyle = '#22c55e';
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(24, 448);
    c.lineTo(84, 412);
    c.lineTo(126, 430);
    c.lineTo(176, 354);
    c.lineTo(232, 316);
    c.stroke();

    c.fillStyle = '#facc15';
    c.font = 'bold 26px sans-serif';
    c.fillText('ARRASTA P/ CIMA!', w / 2, 490);
  });

  const obsidianMat = ctx.mat({ color: '#1a1f2e', roughness: 0.28, metalness: 0.42 });
  const chromeMat = ctx.mat({ color: '#dce4ee', roughness: 0.22, metalness: 0.48 });
  const screenMat = ctx.mat({ map: feedTex, emissive: '#2e1065', emissiveIntensity: 0.65, roughness: 0.14 }, true, true);
  const ringLightMat = ctx.mat({ color: '#fdf4ff', emissive: '#e879f9', emissiveIntensity: 1.25, roughness: 0.15 }, true, true);
  const goldMat = ctx.mat({ color: '#f8cb4c', emissive: '#3d2a06', emissiveIntensity: 0.22, roughness: 0.22, metalness: 0.48 });
  const neonPinkMat = ctx.mat({ color: '#ec4899', emissive: '#ec4899', emissiveIntensity: 1.0, roughness: 0.2 }, false, true);
  const neonCyanMat = ctx.mat({ color: '#22d3ee', emissive: '#22d3ee', emissiveIntensity: 0.95, roughness: 0.2 }, false, true);

  // Sleek tripod stand claw base (y = 0..0.54)
  const legGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 0.64, 8));
  const padGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 0.07, 10));
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const leg = addCast(new THREE.Mesh(legGeo, obsidianMat));
    leg.position.set(Math.cos(ang) * 0.34, 0.35, Math.sin(ang) * 0.34);
    leg.rotation.set(Math.sin(ang) * 0.52, 0, -Math.cos(ang) * 0.52);
    ctx.body.add(leg);

    const pad = new THREE.Mesh(padGeo, i === 0 ? neonPinkMat : neonCyanMat);
    pad.position.set(Math.cos(ang) * 0.58, 0.035, Math.sin(ang) * 0.58);
    ctx.body.add(pad);
  }

  // Towering vertical smartphone monolith (y = 0.52..2.44)
  const monolith = new THREE.Group();
  monolith.position.set(0, 0.52, 0);
  ctx.body.add(monolith);

  const phoneGeo = ctx.trackGeo(new THREE.BoxGeometry(1.16, 1.92, 0.32));
  const phone = addCast(new THREE.Mesh(phoneGeo, obsidianMat));
  phone.position.y = 0.96;
  monolith.add(phone);

  const bezelGeo = ctx.trackGeo(new THREE.BoxGeometry(1.22, 1.98, 0.24));
  const bezel = addCast(new THREE.Mesh(bezelGeo, chromeMat));
  bezel.position.y = 0.96;
  monolith.add(bezel);

  const screenGeo = ctx.trackGeo(new THREE.PlaneGeometry(1.04, 1.78));
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.set(0, 0.96, 0.166);
  monolith.add(screen);

  // Chunky 24k gold influencer chain draped across chest
  const chainPts = [
    new THREE.Vector3(-0.56, 1.05, 0.2),
    new THREE.Vector3(-0.34, 0.72, 0.24),
    new THREE.Vector3(0, 0.58, 0.26),
    new THREE.Vector3(0.34, 0.72, 0.24),
    new THREE.Vector3(0.56, 1.05, 0.2),
  ];
  const chainGeo = ctx.trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chainPts), 16, 0.048, 8, false));
  monolith.add(addCast(new THREE.Mesh(chainGeo, goldMat)));

  const medallionGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 14));
  medallionGeo.rotateX(Math.PI / 2);
  const medallion = addCast(new THREE.Mesh(medallionGeo, goldMat));
  medallion.position.set(0, 0.52, 0.28);
  monolith.add(medallion);

  // Huge glowing Influencer Ring-Light Halo behind upper head
  const ringLightGeo = ctx.trackGeo(new THREE.TorusGeometry(0.84, 0.075, 10, 28));
  const ringLight = new THREE.Mesh(ringLightGeo, ringLightMat);
  ringLight.position.set(0, 1.56, -0.2);
  monolith.add(ringLight);

  // Floating golden Play-Button Crown (y = 2.52..3.04)
  const crown = new THREE.Group();
  crown.position.set(0, 2.24, 0);
  const playBgGeo = ctx.trackGeo(new THREE.BoxGeometry(0.62, 0.42, 0.14));
  crown.add(addCast(new THREE.Mesh(playBgGeo, goldMat)));
  const triGeo = ctx.trackGeo(new THREE.ConeGeometry(0.14, 0.22, 3));
  triGeo.rotateZ(-Math.PI / 2);
  const tri = new THREE.Mesh(triGeo, neonPinkMat);
  tri.position.z = 0.09;
  crown.add(tri);
  monolith.add(crown);

  // Orbiting engagement satellites (hearts, flames, bells)
  const orbiters = new THREE.Group();
  orbiters.position.set(0, 1.24, 0);
  monolith.add(orbiters);
  const satGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.15, 0));
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2;
    const sat = new THREE.Mesh(satGeo, i % 2 === 0 ? neonPinkMat : neonCyanMat);
    sat.position.set(Math.cos(ang) * 1.15, Math.sin(ang * 2) * 0.22, Math.sin(ang) * 0.85);
    orbiters.add(sat);
  }

  return makeRigController(ctx, (t, dt, windup, hurt) => {
    const swagger = Math.sin(t * 3.6);
    const sy = 1 + Math.sin(t * 7.2) * 0.035 - windup * 0.1 - hurt * 0.14;
    const sxz = 1 / Math.sqrt(sy);
    ctx.body.scale.set(sxz, sy, sxz);
    ctx.body.position.set(0, 0, -windup * 0.24 - hurt * 0.2);

    monolith.rotation.z = swagger * 0.08 + hurt * Math.sin(t * 52) * 0.14;
    monolith.rotation.x = -windup * 0.26 - hurt * 0.28;

    crown.position.y = 2.24 + Math.sin(t * 4.5) * 0.08 + windup * 0.18;
    crown.rotation.y += dt * (1.8 + windup * 7.5);
    orbiters.rotation.y += dt * (2.1 + windup * 8.0);
    ringLight.scale.setScalar(1 + Math.sin(t * 6) * 0.03 + windup * 0.14);
  });
}

/** Chapter 5 Boss: O Relógio-Fábrica 6×1 (Corporate Factory 6×1 Automaton, ~3.05 tall) */
function buildBoss5Factory6x1(): FoeRig {
  const ctx = createRigContext('Boss_Ch5_Factory6x1');

  const clockTex = getFoeCanvasTexture('boss5_clock6x1', 256, 256, (c, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    c.fillStyle = '#fef9e7';
    c.beginPath();
    c.arc(cx, cy, 120, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#92400e';
    c.lineWidth = 10;
    c.stroke();

    // 12 tick marks
    c.strokeStyle = '#1e293b';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.lineWidth = i % 3 === 0 ? 7 : 3;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * 88, cy + Math.sin(a) * 88);
      c.lineTo(cx + Math.cos(a) * 108, cy + Math.sin(a) * 108);
      c.stroke();
    }
    // Bold red 6x1 stamp in center
    c.fillStyle = '#dc2626';
    c.font = '900 72px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('6×1', cx, cy + 4);
  });

  const ironMat = ctx.mat({ color: '#333a42', roughness: 0.56, metalness: 0.68 });
  const darkIronMat = ctx.mat({ color: '#1f242a', roughness: 0.62, metalness: 0.62 });
  const brickMat = ctx.mat({ color: '#9a3412', roughness: 0.85 });
  const brassMat = ctx.mat({ color: '#ebb94c', emissive: '#382506', emissiveIntensity: 0.16, roughness: 0.28, metalness: 0.46 });
  const clockFaceMat = ctx.mat({ map: clockTex, roughness: 0.32 });
  const furnaceMat = ctx.mat({ color: '#f97316', emissive: '#ea580c', emissiveIntensity: 1.25, roughness: 0.25 }, true, true);
  const smokeMat = ctx.mat({ color: '#94a3b8', roughness: 0.95, transparent: true, opacity: 0.78 }, false, false);
  const tieMat = ctx.mat({ color: '#991b1b', roughness: 0.45, metalness: 0.25 });

  // Heavy conveyor-tread industrial feet (y = 0..0.42)
  const treadGeo = ctx.trackGeo(new THREE.BoxGeometry(0.56, 0.36, 0.96));
  const leftFoot = addCast(new THREE.Mesh(treadGeo, darkIronMat));
  leftFoot.position.set(-0.46, 0.18, 0);
  const rightFoot = addCast(new THREE.Mesh(treadGeo, darkIronMat));
  rightFoot.position.set(0.46, 0.18, 0);
  ctx.body.add(leftFoot, rightFoot);

  // Massive riveted boiler & punch-card furnace torso (y = 0.40..1.88)
  const torso = new THREE.Group();
  torso.position.set(0, 0.4, 0);
  ctx.body.add(torso);

  const boilerGeo = ctx.trackGeo(new THREE.BoxGeometry(1.42, 1.46, 1.06));
  const boiler = addCast(new THREE.Mesh(boilerGeo, ironMat));
  boiler.position.y = 0.73;
  torso.add(boiler);

  // Glowing ember furnace belly grille
  const furnaceGeo = ctx.trackGeo(new THREE.BoxGeometry(0.96, 0.3, 0.12));
  const furnace = new THREE.Mesh(furnaceGeo, furnaceMat);
  furnace.position.set(0, 0.28, 0.52);
  torso.add(furnace);

  // Giant brass-rimmed 6x1 Clock Face on chest
  const clockRimGeo = ctx.trackGeo(new THREE.TorusGeometry(0.42, 0.06, 8, 22));
  const clockRim = addCast(new THREE.Mesh(clockRimGeo, brassMat));
  clockRim.position.set(0, 0.94, 0.55);
  torso.add(clockRim);

  const dialGeo = ctx.trackGeo(new THREE.CircleGeometry(0.4, 22));
  const dial = new THREE.Mesh(dialGeo, clockFaceMat);
  dial.position.set(0, 0.94, 0.555);
  torso.add(dial);

  const hourHand = new THREE.Group();
  hourHand.position.set(0, 0.94, 0.58);
  const hhMesh = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.045, 0.24, 0.02)), darkIronMat);
  hhMesh.position.y = 0.1;
  hourHand.add(hhMesh);
  torso.add(hourHand);

  const minHand = new THREE.Group();
  minHand.position.set(0, 0.94, 0.59);
  const mhMesh = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.032, 0.34, 0.02)), tieMat);
  mhMesh.position.y = 0.14;
  minHand.add(mhMesh);
  torso.add(minHand);

  // Twin industrial brick smokestacks rising off shoulders + floating smoke puffs
  const stackGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.98, 12));
  const capRingGeo = ctx.trackGeo(new THREE.TorusGeometry(0.17, 0.04, 6, 12));
  capRingGeo.rotateX(Math.PI / 2);
  const puffs: THREE.Mesh[] = [];
  const puffGeo = ctx.trackGeo(new THREE.DodecahedronGeometry(0.15, 0));
  for (const side of [-1, 1] as const) {
    const st = addCast(new THREE.Mesh(stackGeo, brickMat));
    st.position.set(side * 0.78, 1.66, -0.2);
    st.rotation.z = -side * 0.08;
    torso.add(st);

    const cap = new THREE.Mesh(capRingGeo, darkIronMat);
    cap.position.set(side * 0.82, 2.14, -0.2);
    torso.add(cap);

    for (let k = 0; k < 2; k++) {
      const pf = new THREE.Mesh(puffGeo, smokeMat);
      pf.position.set(side * 0.83, 2.26 + k * 0.18, -0.2);
      torso.add(pf);
      puffs.push(pf);
    }
  }

  // Interlocking spinning brass cogwheels on flanks
  const gears: THREE.Group[] = [];
  const gearCoreGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 12));
  gearCoreGeo.rotateZ(Math.PI / 2);
  const toothGeo = ctx.trackGeo(new THREE.BoxGeometry(0.1, 0.12, 0.12));
  for (const side of [-1, 1] as const) {
    const g = new THREE.Group();
    g.position.set(side * 0.82, 0.86, 0.06);
    g.add(addCast(new THREE.Mesh(gearCoreGeo, brassMat)));
    for (let tIdx = 0; tIdx < 8; tIdx++) {
      const a = (tIdx / 8) * Math.PI * 2;
      const tooth = new THREE.Mesh(toothGeo, brassMat);
      tooth.position.set(0, Math.cos(a) * 0.35, Math.sin(a) * 0.35);
      tooth.rotation.x = a;
      g.add(tooth);
    }
    torso.add(g);
    gears.push(g);
  }

  // Executive Automaton Head (y = 1.88..2.48) + Corporate Iron Top-Hat (y = 2.46..3.05)
  const head = new THREE.Group();
  head.position.set(0, 1.48, 0.04);
  torso.add(head);

  const headGeo = ctx.trackGeo(new THREE.BoxGeometry(0.86, 0.56, 0.78));
  const headMesh = addCast(new THREE.Mesh(headGeo, ironMat));
  headMesh.position.y = 0.28;
  head.add(headMesh);

  // Glowing furnace-amber eyes + punch-card slot mouth
  const eyeGeo = ctx.trackGeo(new THREE.BoxGeometry(0.22, 0.1, 0.08));
  for (const side of [-1, 1] as const) {
    const e = new THREE.Mesh(eyeGeo, furnaceMat);
    e.position.set(side * 0.22, 0.34, 0.4);
    e.rotation.z = -side * 0.18;
    head.add(e);
  }
  const slotGeo = ctx.trackGeo(new THREE.BoxGeometry(0.5, 0.08, 0.08));
  const slot = new THREE.Mesh(slotGeo, darkIronMat);
  slot.position.set(0, 0.14, 0.4);
  head.add(slot);

  // Corporate Top-Hat
  const hatBrim = addCast(new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 16)), darkIronMat));
  hatBrim.position.y = 0.58;
  head.add(hatBrim);
  const hatBand = new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.39, 0.39, 0.1, 16)), tieMat);
  hatBand.position.y = 0.65;
  head.add(hatBand);
  const hatCrown = addCast(new THREE.Mesh(ctx.trackGeo(new THREE.CylinderGeometry(0.42, 0.36, 0.48, 16)), darkIronMat));
  hatCrown.position.y = 0.9;
  head.add(hatCrown);

  return makeRigController(ctx, (t, dt, windup, hurt) => {
    const piston = Math.abs(Math.sin(t * 4.2));
    const sy = 1 + (piston - 0.5) * 0.07 - windup * 0.14 - hurt * 0.14;
    const sxz = 1 / Math.sqrt(sy);
    ctx.body.scale.set(sxz, sy, sxz);
    ctx.body.position.set(0, 0, -windup * 0.22 - hurt * 0.2);

    torso.rotation.x = -windup * 0.28 - hurt * 0.28 + Math.sin(t * 4.2) * 0.04;
    torso.rotation.z = Math.cos(t * 4.2) * 0.05 + hurt * Math.sin(t * 50) * 0.12;

    const speed = 1 + windup * 5.5;
    minHand.rotation.z -= dt * 5.4 * speed;
    hourHand.rotation.z -= dt * 0.9 * speed;
    gears[0].rotation.x += dt * 3.0 * speed;
    gears[1].rotation.x -= dt * 3.0 * speed;

    for (let i = 0; i < puffs.length; i++) {
      const phase = (t * (1.1 + windup * 1.4) + i * 0.5) % 1;
      puffs[i].position.y = 2.2 + phase * 0.42;
      const ps = Math.sin(phase * Math.PI) * (0.9 + windup * 0.35);
      puffs[i].scale.setScalar(Math.max(0.15, ps));
    }
  });
}

/** Chapter 6 Boss: O Crono-Congresso (Brasília Political Time Loop Sovereign, ~3.08 tall) */
function buildBoss6BrasiliaTimeLoop(): FoeRig {
  const ctx = createRigContext('Boss_Ch6_BrasiliaTimeLoop');

  const sashTex = getFoeCanvasTexture('boss6_sash', 128, 256, (c, w, h) => {
    c.fillStyle = '#0e8a4a';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#facc15';
    c.fillRect(w * 0.22, 0, w * 0.56, h);
    c.fillStyle = '#0e8a4a';
    c.fillRect(w * 0.36, 0, w * 0.28, h);
  });

  const marbleMat = ctx.mat({ color: '#eef2f6', roughness: 0.42, metalness: 0.08 });
  const warmMarbleMat = ctx.mat({ color: '#d8e0e8', roughness: 0.5, metalness: 0.1 });
  const goldMat = ctx.mat({ color: '#f7c948', emissive: '#3d2a06', emissiveIntensity: 0.22, roughness: 0.22, metalness: 0.48 });
  const chronoGlowMat = ctx.mat({ color: '#fde047', emissive: '#eab308', emissiveIntensity: 1.15, roughness: 0.18 }, true, true);
  const emeraldGlowMat = ctx.mat({ color: '#34d399', emissive: '#10b981', emissiveIntensity: 1.0, roughness: 0.2 }, true, true);
  const sashMat = ctx.mat({ map: sashTex, roughness: 0.55 });
  const voidMat = ctx.mat({ color: '#0f172a', roughness: 0.3, metalness: 0.5 });

  // Modernist Marble Pedestal Base + Golden Ouroboros Time-Loop Ring (y = 0..0.42)
  const pedGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.84, 0.98, 0.32, 16));
  const ped = addCast(new THREE.Mesh(pedGeo, warmMarbleMat));
  ped.position.y = 0.16;
  ctx.body.add(ped);

  const baseRing = new THREE.Group();
  baseRing.position.y = 0.22;
  const brGeo = ctx.trackGeo(new THREE.TorusGeometry(1.12, 0.055, 8, 28));
  brGeo.rotateX(Math.PI / 2);
  baseRing.add(new THREE.Mesh(brGeo, goldMat));
  const tickGeo = ctx.trackGeo(new THREE.BoxGeometry(0.08, 0.12, 0.18));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const tk = new THREE.Mesh(tickGeo, i % 3 === 0 ? chronoGlowMat : goldMat);
    tk.position.set(Math.cos(a) * 1.12, 0, Math.sin(a) * 1.12);
    tk.rotation.y = -a;
    baseRing.add(tk);
  }
  ctx.body.add(baseRing);

  // Monumental Twin Brasília Marble Towers torso framing a glowing Temporal Hourglass (y = 0.36..1.98)
  const torso = new THREE.Group();
  torso.position.set(0, 0.36, 0);
  ctx.body.add(torso);

  const towerGeo = ctx.trackGeo(new THREE.BoxGeometry(0.36, 1.56, 0.62));
  const leftTower = addCast(new THREE.Mesh(towerGeo, marbleMat));
  leftTower.position.set(-0.36, 0.78, 0);
  const rightTower = addCast(new THREE.Mesh(towerGeo, marbleMat));
  rightTower.position.set(0.36, 0.78, 0);
  torso.add(leftTower, rightTower);

  // Horizontal bridge linking the twin towers (just like the Congresso Nacional!)
  const bridgeGeo = ctx.trackGeo(new THREE.BoxGeometry(0.46, 0.24, 0.44));
  const bridge = addCast(new THREE.Mesh(bridgeGeo, warmMarbleMat));
  bridge.position.set(0, 0.88, -0.05);
  torso.add(bridge);

  // Glowing Golden Temporal Hourglass Core suspended between the Twin Towers
  const hourglass = new THREE.Group();
  hourglass.position.set(0, 0.88, 0.16);
  const hgTop = new THREE.Mesh(ctx.trackGeo(new THREE.ConeGeometry(0.22, 0.36, 10)), chronoGlowMat);
  hgTop.position.y = 0.18;
  hgTop.rotation.x = Math.PI;
  const hgBot = new THREE.Mesh(ctx.trackGeo(new THREE.ConeGeometry(0.22, 0.36, 10)), chronoGlowMat);
  hgBot.position.y = -0.18;
  hourglass.add(hgTop, hgBot);
  torso.add(hourglass);

  // Diagonal Presidential Sash (green & gold) + radiant medallion
  const sashGeo = ctx.trackGeo(new THREE.BoxGeometry(1.18, 0.18, 0.08));
  const sash = addCast(new THREE.Mesh(sashGeo, sashMat));
  sash.position.set(0, 0.86, 0.34);
  sash.rotation.z = -0.68;
  torso.add(sash);

  const medalGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.14, 0));
  const medal = new THREE.Mesh(medalGeo, goldMat);
  medal.position.set(0.32, 0.56, 0.4);
  torso.add(medal);

  // Iconic Levitating Twin Modernist Cupolas as floating shoulder pauldrons!
  // Left shoulder: Câmara upturned saucer bowl; Right shoulder: Senado convex dome!
  const saucerGroup = new THREE.Group();
  saucerGroup.position.set(-1.02, 1.38, 0.04);
  const saucerGeo = ctx.trackGeo(new THREE.SphereGeometry(0.46, 16, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45));
  const saucer = addCast(new THREE.Mesh(saucerGeo, marbleMat));
  saucer.position.y = 0.18;
  const saucerRim = new THREE.Mesh(ctx.trackGeo(new THREE.TorusGeometry(0.45, 0.03, 6, 18)), goldMat);
  saucerRim.rotation.x = Math.PI / 2;
  saucerRim.position.y = 0.1;
  saucerGroup.add(saucer, saucerRim);
  torso.add(saucerGroup);

  const domeGroup = new THREE.Group();
  domeGroup.position.set(1.02, 1.38, 0.04);
  const domeGeo = ctx.trackGeo(new THREE.SphereGeometry(0.44, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5));
  const dome = addCast(new THREE.Mesh(domeGeo, marbleMat));
  dome.position.y = -0.14;
  const domeRim = new THREE.Mesh(ctx.trackGeo(new THREE.TorusGeometry(0.44, 0.03, 6, 18)), goldMat);
  domeRim.rotation.x = Math.PI / 2;
  domeRim.position.y = -0.14;
  domeGroup.add(dome, domeRim);
  torso.add(domeGroup);

  // Regal Modernist Marble Sovereign Head (y = 1.98..2.64) + Temporal Gyroscope Crown (up to ~3.08)
  const head = new THREE.Group();
  head.position.set(0, 1.62, 0.02);
  torso.add(head);

  const maskGeo = ctx.trackGeo(new THREE.CylinderGeometry(0.44, 0.34, 0.64, 8));
  const mask = addCast(new THREE.Mesh(maskGeo, marbleMat));
  mask.position.y = 0.32;
  head.add(mask);

  const browGeo = ctx.trackGeo(new THREE.BoxGeometry(0.84, 0.1, 0.22));
  const brow = addCast(new THREE.Mesh(browGeo, goldMat));
  brow.position.set(0, 0.48, 0.34);
  head.add(brow);

  const eyeGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.095, 0));
  for (const side of [-1, 1] as const) {
    const eye = new THREE.Mesh(eyeGeo, emeraldGlowMat);
    eye.position.set(side * 0.19, 0.36, 0.39);
    head.add(eye);
  }

  const voidMouth = new THREE.Mesh(ctx.trackGeo(new THREE.BoxGeometry(0.32, 0.11, 0.12)), voidMat);
  voidMouth.position.set(0, 0.14, 0.36);
  head.add(voidMouth);

  // Twin counter-rotating Golden Temporal Gyroscope Rings around the sovereign crown
  const gyroOuter = new THREE.Group();
  gyroOuter.position.set(0, 0.64, 0);
  const gyroRing1 = new THREE.Mesh(ctx.trackGeo(new THREE.TorusGeometry(0.46, 0.036, 8, 24)), goldMat);
  gyroOuter.add(gyroRing1);
  head.add(gyroOuter);

  const gyroInner = new THREE.Group();
  gyroInner.position.set(0, 0.64, 0);
  const gyroRing2 = new THREE.Mesh(ctx.trackGeo(new THREE.TorusGeometry(0.34, 0.03, 8, 22)), chronoGlowMat);
  gyroRing2.rotation.x = Math.PI / 2;
  gyroInner.add(gyroRing2);
  head.add(gyroInner);

  return makeRigController(ctx, (t, dt, windup, hurt) => {
    const floatY = Math.sin(t * 2.4) * 0.06;
    const sy = 1 + Math.sin(t * 2.4) * 0.03 - windup * 0.08 - hurt * 0.12;
    const sxz = 1 / Math.sqrt(sy);
    ctx.body.scale.set(sxz, sy, sxz);
    ctx.body.position.set(0, 0, -windup * 0.2 - hurt * 0.2);

    torso.position.y = 0.36 + floatY + windup * 0.16;
    torso.rotation.x = -windup * 0.24 - hurt * 0.26;
    torso.rotation.z = Math.sin(t * 1.9) * 0.04 + hurt * Math.sin(t * 50) * 0.12;

    const rate = 1 + windup * 5.2;
    baseRing.rotation.y += dt * 0.85 * rate;
    hourglass.rotation.y -= dt * 2.4 * rate;
    hourglass.scale.setScalar(1 + Math.sin(t * 6) * 0.07 + windup * 0.3);

    saucerGroup.position.y = 1.38 + Math.sin(t * 3.1) * 0.12 + windup * 0.22;
    domeGroup.position.y = 1.38 + Math.sin(t * 3.1 + Math.PI) * 0.12 + windup * 0.22;
    saucerGroup.rotation.y += dt * 0.8 * rate;
    domeGroup.rotation.y -= dt * 0.8 * rate;

    gyroOuter.rotation.y += dt * 1.8 * rate;
    gyroOuter.rotation.x = Math.sin(t * 1.5) * 0.45 + windup * 0.5;
    gyroInner.rotation.z -= dt * 2.7 * rate;
    gyroInner.rotation.x += dt * 1.4 * rate;
  });
}

export function createFoeRig(chapter: number, kind: FoeKind): FoeRig {
  switch (kind) {
    case 'paper':
      return buildPaperMinion(chapter);
    case 'stamp':
      return buildStampMinion(chapter);
    case 'bot':
      return buildBotMinion(chapter);
    case 'boss': {
      switch (getChapterIndex(chapter)) {
        case 0:
          return buildBoss1ViaductKing();
        case 1:
          return buildBoss2NotaryBureaucracy();
        case 2:
          return buildBoss3FloodingPromises();
        case 3:
          return buildBoss4InfluencerAlgorithm();
        case 4:
          return buildBoss5Factory6x1();
        case 5:
        default:
          return buildBoss6BrasiliaTimeLoop();
      }
    }
  }
}
