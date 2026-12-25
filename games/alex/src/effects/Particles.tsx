import { memo, useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { colors, type Game } from '../engine';
import type { Zone } from '../hazards';
import { addCameraShake, addCameraZoom, getSharedGeometries, type StageFeedback } from './shared';

const MAX_PUFFS = 140;
const MAX_THREADS = 120;
const MAX_TRAILS = 100;
const MAX_RINGS = 32;

interface Puff {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  rotSpeed: number;
  gravity: number;
  color: T.Color;
}

interface ThreadSpark {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  len: number;
  thick: number;
  color: T.Color;
}

interface TrailBead {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  size: number;
  color: T.Color;
}

interface ShockRing {
  active: boolean;
  x: number;
  y: number;
  z: number;
  age: number;
  life: number;
  r0: number;
  r1: number;
  color: T.Color;
}

interface EnemySnap {
  x: number;
  z: number;
  hp: number;
  max: number;
  shield: number;
  kind: string;
}

const _dummy = new T.Object3D();
const _zeroMat = new T.Matrix4().makeScale(0, 0, 0);
const _up = new T.Vector3(0, 1, 0);
const _dir = new T.Vector3();
const _quat = new T.Quaternion();
const _tmpColor = new T.Color();

const CHAPTER_HAZARD_COLORS = ['#fbbf24', '#f97316', '#ef4444', '#38bdf8', '#f472b6', '#fb923c', '#facc15'];
const KNIT_PALETTE = ['#fff7dc', '#ffcf4d', '#ff815e', '#64dcf5', '#ffd6a5'];

function createPuffPool(): Puff[] {
  return Array.from({ length: MAX_PUFFS }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    life: 0.4,
    size: 0.2,
    rot: 0,
    rotSpeed: 4,
    gravity: 12,
    color: new T.Color('#ffffff'),
  }));
}

function createThreadPool(): ThreadSpark[] {
  return Array.from({ length: MAX_THREADS }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 0,
    life: 0.3,
    len: 0.45,
    thick: 0.06,
    color: new T.Color('#ffffff'),
  }));
}

function createTrailPool(): TrailBead[] {
  return Array.from({ length: MAX_TRAILS }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    age: 0,
    life: 0.22,
    size: 0.2,
    color: new T.Color('#ffffff'),
  }));
}

function createRingPool(): ShockRing[] {
  return Array.from({ length: MAX_RINGS }, () => ({
    active: false,
    x: 0,
    y: 0.11,
    z: 0,
    age: 0,
    life: 0.35,
    r0: 0.3,
    r1: 1.8,
    color: new T.Color('#ffffff'),
  }));
}

export const ParticlesLayer = memo(function ParticlesLayer({
  game: g,
  feedbackRef,
}: {
  game: Game;
  feedbackRef: React.MutableRefObject<StageFeedback>;
}) {
  const geoms = getSharedGeometries();

  const puffMeshRef = useRef<T.InstancedMesh>(null!);
  const threadMeshRef = useRef<T.InstancedMesh>(null!);
  const trailMeshRef = useRef<T.InstancedMesh>(null!);
  const ringMeshRef = useRef<T.InstancedMesh>(null!);

  const puffsRef = useRef<Puff[]>(createPuffPool());
  const threadsRef = useRef<ThreadSpark[]>(createThreadPool());
  const trailsRef = useRef<TrailBead[]>(createTrailPool());
  const ringsRef = useRef<ShockRing[]>(createRingPool());

  const cursorsRef = useRef({ puff: 0, thread: 0, trail: 0, ring: 0 });
  const timersRef = useRef({ step: 0, dashTrail: 0, shotTrail: 0 });

  useLayoutEffect(() => {
    const meshes: Array<[T.InstancedMesh | null, number]> = [
      [puffMeshRef.current, MAX_PUFFS],
      [threadMeshRef.current, MAX_THREADS],
      [trailMeshRef.current, MAX_TRAILS],
      [ringMeshRef.current, MAX_RINGS],
    ];
    for (const [m, count] of meshes) {
      if (!m) continue;
      for (let i = 0; i < count; i++) {
        m.setMatrixAt(i, _zeroMat);
        m.setColorAt(i, _white);
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }, []);

  const prevRef = useRef<{
    init: boolean;
    world: unknown;
    chapter: number;
    stage: number;
    playing: boolean;
    arcade: boolean;
    hp: number;
    earned: number;
    dash: number;
    attack: number;
    turret: number;
    role: number;
    enemies: Map<number, EnemySnap>;
    coins: Array<{ x: number; z: number }>;
    danger: Zone[];
  }>({
    init: false,
    world: null,
    chapter: -1,
    stage: -1,
    playing: false,
    arcade: false,
    hp: 6,
    earned: 0,
    dash: 0,
    attack: 0,
    turret: 0,
    role: 0,
    enemies: new Map(),
    coins: [],
    danger: [],
  });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const puffs = puffsRef.current;
    const threads = threadsRef.current;
    const trails = trailsRef.current;
    const rings = ringsRef.current;
    const cur = cursorsRef.current;
    const timers = timersRef.current;
    const prev = prevRef.current;

    const spawnPuff = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      size: number,
      life: number,
      hex: string,
      gravity = 11,
    ) => {
      const p = puffs[cur.puff];
      cur.puff = (cur.puff + 1) % MAX_PUFFS;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.age = 0;
      p.life = life;
      p.size = size;
      p.rot = Math.random() * Math.PI * 2;
      p.rotSpeed = (Math.random() - 0.5) * 11;
      p.gravity = gravity;
      p.color.set(hex);
    };

    const spawnThread = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      len: number,
      thick: number,
      life: number,
      hex: string,
    ) => {
      const th = threads[cur.thread];
      cur.thread = (cur.thread + 1) % MAX_THREADS;
      th.active = true;
      th.x = x;
      th.y = y;
      th.z = z;
      th.vx = vx;
      th.vy = vy;
      th.vz = vz;
      th.age = 0;
      th.life = life;
      th.len = len;
      th.thick = thick;
      th.color.set(hex);
    };

    const spawnTrail = (x: number, y: number, z: number, size: number, life: number, hex: string) => {
      const tr = trails[cur.trail];
      cur.trail = (cur.trail + 1) % MAX_TRAILS;
      tr.active = true;
      tr.x = x;
      tr.y = y;
      tr.z = z;
      tr.age = 0;
      tr.life = life;
      tr.size = size;
      tr.color.set(hex);
    };

    const spawnRing = (x: number, y: number, z: number, r0: number, r1: number, life: number, hex: string) => {
      const rg = rings[cur.ring];
      cur.ring = (cur.ring + 1) % MAX_RINGS;
      rg.active = true;
      rg.x = x;
      rg.y = y;
      rg.z = z;
      rg.age = 0;
      rg.life = life;
      rg.r0 = r0;
      rg.r1 = r1;
      rg.color.set(hex);
    };

    const emitHitBurst = (x: number, z: number, color: string, count: number, power = 1) => {
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
        const spd = (2.6 + Math.random() * 3.8) * power;
        const col = i % 3 === 0 ? '#fff9dc' : color;
        spawnPuff(
          x + Math.cos(a) * 0.18,
          0.75 + Math.random() * 0.45,
          z + Math.sin(a) * 0.18,
          Math.cos(a) * spd,
          2.8 + Math.random() * 3.4 * power,
          Math.sin(a) * spd,
          (0.14 + Math.random() * 0.12) * power,
          0.34 + Math.random() * 0.24,
          col,
        );
        spawnThread(
          x,
          0.85 + Math.random() * 0.3,
          z,
          Math.cos(a) * spd * 1.45,
          2.2 + Math.random() * 3.5 * power,
          Math.sin(a) * spd * 1.45,
          0.42 * power,
          0.055 * power,
          0.26 + Math.random() * 0.16,
          i % 2 === 0 ? color : '#ffe999',
        );
      }
      spawnRing(x, 0.14, z, 0.35, 1.85 * power, 0.28, color);
    };

    const emitLootBurst = (x: number, z: number) => {
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.25;
        const spd = 2.0 + Math.random() * 2.4;
        const col = i % 2 === 0 ? '#ffd44e' : '#fff8cf';
        spawnPuff(
          x,
          0.65,
          z,
          Math.cos(a) * spd,
          3.4 + Math.random() * 2.6,
          Math.sin(a) * spd,
          0.14 + Math.random() * 0.08,
          0.44 + Math.random() * 0.18,
          col,
          8.5,
        );
        if (i % 2 === 0) {
          spawnThread(
            x,
            0.7,
            z,
            Math.cos(a) * spd * 1.15,
            4.2 + Math.random() * 2.0,
            Math.sin(a) * spd * 1.15,
            0.38,
            0.05,
            0.34,
            '#ffcf4d',
          );
        }
      }
      spawnRing(x, 0.14, z, 0.28, 1.9, 0.34, '#ffdf6b');
    };

    const emitJumpRing = (x: number, z: number, color: string, takeoff: boolean) => {
      const count = takeoff ? 10 : 7;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const spd = (takeoff ? 2.4 : 1.8) + Math.random() * 1.3;
        spawnPuff(
          x + Math.cos(a) * 0.22,
          0.16,
          z + Math.sin(a) * 0.22,
          Math.cos(a) * spd,
          takeoff ? 1.5 + Math.random() * 1.2 : 0.9 + Math.random() * 0.7,
          Math.sin(a) * spd,
          takeoff ? 0.17 : 0.14,
          takeoff ? 0.34 : 0.28,
          i % 2 === 0 ? '#fff7e0' : color,
          7,
        );
      }
      spawnRing(x, 0.11, z, 0.32, takeoff ? 1.75 : 1.35, 0.26, takeoff ? color : '#fff5d6');
    };

    const emitHazardClimax = (zonesList: Zone[], chapter: number) => {
      const baseColor = CHAPTER_HAZARD_COLORS[chapter] || '#ff4545';
      for (const z of zonesList) {
        const cosA = Math.cos(z.angle);
        const sinA = Math.sin(z.angle);
        const sampleCount = Math.min(14, Math.max(6, Math.round((z.width + z.depth) * 0.75)));
        for (let i = 0; i < sampleCount; i++) {
          const lx = (Math.random() - 0.5) * z.width * 0.92;
          const lz = (Math.random() - 0.5) * z.depth * 0.92;
          const wx = z.x + lx * cosA + lz * sinA;
          const wz = z.z - lx * sinA + lz * cosA;
          const col = i % 3 === 0 ? '#fff5dc' : baseColor;
          spawnPuff(
            wx,
            0.22,
            wz,
            (Math.random() - 0.5) * 3.2,
            2.4 + Math.random() * 3.2,
            (Math.random() - 0.5) * 3.2,
            0.2 + Math.random() * 0.14,
            0.38 + Math.random() * 0.22,
            col,
            10,
          );
          if (i % 2 === 0) {
            spawnThread(
              wx,
              0.3,
              wz,
              (Math.random() - 0.5) * 4.5,
              3.5 + Math.random() * 3.0,
              (Math.random() - 0.5) * 4.5,
              0.5,
              0.06,
              0.28,
              baseColor,
            );
          }
        }
        spawnRing(z.x, 0.14, z.z, 0.5, Math.min(3.5, Math.max(z.width, z.depth) * 0.42), 0.3, baseColor);
      }
      addCameraShake(feedbackRef.current, 0.17);
    };

    // Detect room/mode/world reset to avoid false diff triggers
    const worldChanged = prev.world !== g.world;
    const resetContext =
      !prev.init ||
      worldChanged ||
      prev.chapter !== g.chapter ||
      prev.stage !== g.stage ||
      prev.arcade !== g.arcade ||
      (!prev.playing && g.playing);

    if (resetContext) {
      if (worldChanged || prev.chapter !== g.chapter || prev.stage !== g.stage || prev.arcade !== g.arcade) {
        for (let i = 0; i < MAX_PUFFS; i++) puffs[i].active = false;
        for (let i = 0; i < MAX_THREADS; i++) threads[i].active = false;
        for (let i = 0; i < MAX_TRAILS; i++) trails[i].active = false;
        for (let i = 0; i < MAX_RINGS; i++) rings[i].active = false;
      }
      prev.init = true;
      prev.world = g.world;
      prev.chapter = g.chapter;
      prev.stage = g.stage;
      prev.arcade = g.arcade;
      prev.playing = g.playing;
      prev.hp = g.hp;
      prev.earned = g.earned;
      prev.dash = g.dash;
      prev.attack = g.attack;
      prev.turret = g.turret;
      prev.role = g.role;
      prev.enemies.clear();
      for (const e of g.enemies) prev.enemies.set(e.body.handle, { x: e.x, z: e.z, hp: e.hp, max: e.max, shield: e.shield, kind: e.kind });
      prev.coins = g.coins.map((c) => ({ x: c.x, z: c.z }));
      prev.danger = g.danger.slice();
    } else if (g.playing) {
      const roleColor = colors[g.role];

      // 1) Role switch burst
      if (prev.role !== g.role) {
        emitJumpRing(g.pos.x, g.pos.z, roleColor, true);
      }

      // 2) Jump takeoff, airborne dash yarn trail, and landing puff
      if (prev.dash <= 0.01 && g.dash > 0.05) {
        emitJumpRing(g.pos.x, g.pos.z, roleColor, true);
      }
      if (g.dash > 0.08) {
        timers.dashTrail += dt;
        if (timers.dashTrail >= 0.022) {
          timers.dashTrail = 0;
          const jumpY = 0.48 + Math.sin(g.dash * Math.PI) * 1.25;
          spawnTrail(g.pos.x, jumpY, g.pos.z, 0.28 + g.dash * 0.1, 0.24, roleColor);
          spawnTrail(
            g.pos.x + (Math.random() - 0.5) * 0.22,
            jumpY - 0.16,
            g.pos.z + (Math.random() - 0.5) * 0.22,
            0.16,
            0.2,
            '#fff8dc',
          );
        }
      } else if (prev.dash > 0.02 && g.dash <= 0.01) {
        emitJumpRing(g.pos.x, g.pos.z, roleColor, false);
      }

      // 3) Subtle knit dust footsteps when running
      if (g.speed > 0.35 && g.dash <= 0.01) {
        timers.step += dt;
        if (timers.step >= 0.16) {
          timers.step = 0;
          spawnPuff(
            g.pos.x - Math.sin(g.yaw) * 0.35 + (Math.random() - 0.5) * 0.22,
            0.14,
            g.pos.z - Math.cos(g.yaw) * 0.35 + (Math.random() - 0.5) * 0.22,
            -Math.sin(g.yaw) * 0.6 + (Math.random() - 0.5) * 0.6,
            0.7 + Math.random() * 0.45,
            -Math.cos(g.yaw) * 0.6 + (Math.random() - 0.5) * 0.6,
            0.11,
            0.26,
            '#fff6de',
            5,
          );
        }
      }

      // 4) Attack start bursts (Cool wide whip, Wise shot muzzle, Engineer turret deploy)
      if (g.attack > prev.attack + 0.35) {
        if (g.role === 0) {
          for (let i = 0; i < 14; i++) {
            const a = g.yaw + (i / 14) * Math.PI * 2;
            spawnThread(
              g.pos.x + Math.sin(a) * 0.9,
              0.7,
              g.pos.z + Math.cos(a) * 0.9,
              Math.sin(a) * 6.2,
              1.1 + Math.random() * 1.4,
              Math.cos(a) * 6.2,
              0.55,
              0.065,
              0.22,
              i % 2 === 0 ? '#ff815e' : '#ffec89',
            );
          }
          spawnRing(g.pos.x, 0.13, g.pos.z, 0.5, 3.25, 0.26, '#ffec89');
          addCameraShake(feedbackRef.current, 0.08);
        } else if (g.role === 1) {
          const mx = g.pos.x + Math.sin(g.yaw) * 0.7;
          const mz = g.pos.z + Math.cos(g.yaw) * 0.7;
          for (let i = 0; i < 6; i++) {
            const spread = g.yaw + (Math.random() - 0.5) * 0.9;
            spawnThread(mx, 0.95, mz, Math.sin(spread) * 5, 1.2, Math.cos(spread) * 5, 0.34, 0.045, 0.18, '#64dcf5');
          }
          spawnRing(g.pos.x, 0.13, g.pos.z, 0.4, 1.75, 0.22, '#64dcf5');
        } else if (g.role === 2) {
          emitHitBurst(g.device.x, g.device.z, '#ffcf4d', 8, 0.85);
        }
      }

      // 5) Player took damage
      if (g.hp < prev.hp) {
        emitHitBurst(g.pos.x, g.pos.z, '#ff3b3b', 14, 1.15);
        spawnRing(g.pos.x, 0.15, g.pos.z, 0.4, 2.5, 0.34, '#ff4545');
        addCameraShake(feedbackRef.current, 0.32);
      }

      // 6) Enemy hit, shield shatter, Phase 2 & defeat detection
      const nextEnemyMap = new Map<number, EnemySnap>();
      for (const e of g.enemies) {
        nextEnemyMap.set(e.body.handle, { x: e.x, z: e.z, hp: e.hp, max: e.max, shield: e.shield, kind: e.kind });
        const old = prev.enemies.get(e.body.handle);
        if (old && old.shield > 0 && e.shield === 0) {
          emitHitBurst(e.x, e.z, '#6ef7ff', 14, 1.25);
          spawnRing(e.x, 0.16, e.z, 0.4, 2.8, 0.34, '#6ef7ff');
          addCameraShake(feedbackRef.current, 0.22);
          addCameraZoom(feedbackRef.current, 0.065);
        }
        if (old && e.kind === 'boss' && old.hp > old.max / 2 && e.hp <= e.max / 2) {
          addCameraZoom(feedbackRef.current, 0.085);
          addCameraShake(feedbackRef.current, 0.26);
        }
        if (old && e.hp < old.hp) {
          const isBoss = e.kind === 'boss';
          emitHitBurst(e.x, e.z, roleColor, isBoss ? 12 : 8, isBoss ? 1.25 : 0.95);
          addCameraShake(feedbackRef.current, isBoss ? 0.16 : 0.11);
        }
      }
      for (const [handle, old] of prev.enemies) {
        if (!nextEnemyMap.has(handle)) {
          // Enemy defeated -> rich knitted unraveling burst!
          const isBoss = old.kind === 'boss';
          const count = isBoss ? 28 : 16;
          for (let i = 0; i < count; i++) {
            const a = (Math.PI * 2 * i) / count + Math.random() * 0.35;
            const spd = (isBoss ? 4.4 : 3.2) + Math.random() * 3.8;
            const col = KNIT_PALETTE[i % KNIT_PALETTE.length];
            spawnPuff(
              old.x,
              0.9 + Math.random() * 0.5,
              old.z,
              Math.cos(a) * spd,
              3.5 + Math.random() * 4.2,
              Math.sin(a) * spd,
              (isBoss ? 0.28 : 0.19) + Math.random() * 0.1,
              0.46 + Math.random() * 0.28,
              col,
            );
            spawnThread(
              old.x,
              0.9,
              old.z,
              Math.cos(a) * spd * 1.4,
              3.2 + Math.random() * 3.5,
              Math.sin(a) * spd * 1.4,
              isBoss ? 0.72 : 0.5,
              isBoss ? 0.08 : 0.06,
              0.36 + Math.random() * 0.16,
              i % 2 === 0 ? roleColor : '#ffcf4d',
            );
          }
          spawnRing(old.x, 0.14, old.z, 0.4, isBoss ? 4.4 : 2.6, 0.38, '#fff4b8');
          spawnRing(old.x, 0.16, old.z, 0.25, isBoss ? 3.2 : 1.9, 0.3, roleColor);
          addCameraShake(feedbackRef.current, isBoss ? 0.38 : 0.22);
          if (isBoss) addCameraZoom(feedbackRef.current, 0.105);
        }
      }
      prev.enemies = nextEnemyMap;

      // 7) Coin / Yarn pickup detection
      if (g.earned > prev.earned) {
        // Find coin(s) from previous frame that are no longer present
        let matched = false;
        for (const oc of prev.coins) {
          const stillThere = g.coins.some((c) => Math.abs(c.x - oc.x) < 0.05 && Math.abs(c.z - oc.z) < 0.05);
          if (!stillThere) {
            emitLootBurst(oc.x, oc.z);
            matched = true;
          }
        }
        if (!matched) emitLootBurst(g.pos.x, g.pos.z);
      }
      prev.coins = g.coins.map((c) => ({ x: c.x, z: c.z }));

      // 8) Hazard climax detection (danger zones cleared right on impact while enemies remain)
      if (prev.danger.length > 0 && g.danger.length === 0 && g.enemies.length > 0) {
        emitHazardClimax(prev.danger, g.chapter);
      }
      prev.danger = g.danger.slice();

      // 9) Projectile trails
      timers.shotTrail += dt;
      if (timers.shotTrail >= 0.032 && g.shots.length > 0) {
        timers.shotTrail = 0;
        const limitShots = Math.min(g.shots.length, 24);
        for (let i = 0; i < limitShots; i++) {
          const s = g.shots[i];
          spawnTrail(s.x, 0.92, s.z, s.ally ? 0.17 : 0.15, 0.18, s.ally ? '#6ef7ff' : '#ff3d5a');
        }
      }

      prev.hp = g.hp;
      prev.earned = g.earned;
      prev.dash = g.dash;
      prev.attack = g.attack;
      prev.turret = g.turret;
      prev.role = g.role;
      prev.playing = g.playing;
    } else {
      prev.playing = g.playing;
    }

    // --- Simulate & upload Puff InstancedMesh ---
    const puffMesh = puffMeshRef.current;
    if (puffMesh) {
      let anyPuff = false;
      for (let i = 0; i < MAX_PUFFS; i++) {
        const p = puffs[i];
        if (!p.active) {
          puffMesh.setMatrixAt(i, _zeroMat);
          continue;
        }
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          puffMesh.setMatrixAt(i, _zeroMat);
          continue;
        }
        anyPuff = true;
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < p.size * 0.5) {
          p.y = p.size * 0.5;
          p.vy = Math.abs(p.vy) * 0.42;
          p.vx *= 0.72;
          p.vz *= 0.72;
        }
        p.rot += p.rotSpeed * dt;
        const u = p.age / p.life;
        const pop = u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82;
        const s = Math.max(0.001, p.size * pop);
        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(p.rot, p.rot * 0.7, 0);
        _dummy.scale.set(s, s * (0.85 + Math.abs(p.vy) * 0.05), s);
        _dummy.updateMatrix();
        puffMesh.setMatrixAt(i, _dummy.matrix);
        puffMesh.setColorAt(i, p.color);
      }
      puffMesh.instanceMatrix.needsUpdate = true;
      if (anyPuff && puffMesh.instanceColor) puffMesh.instanceColor.needsUpdate = true;
    }

    // --- Simulate & upload Thread Sparks InstancedMesh ---
    const threadMesh = threadMeshRef.current;
    if (threadMesh) {
      let anyThread = false;
      for (let i = 0; i < MAX_THREADS; i++) {
        const th = threads[i];
        if (!th.active) {
          threadMesh.setMatrixAt(i, _zeroMat);
          continue;
        }
        th.age += dt;
        if (th.age >= th.life) {
          th.active = false;
          threadMesh.setMatrixAt(i, _zeroMat);
          continue;
        }
        anyThread = true;
        th.vy -= 12 * dt;
        th.x += th.vx * dt;
        th.y = Math.max(0.08, th.y + th.vy * dt);
        th.z += th.vz * dt;
        const u = th.age / th.life;
        const fade = 1 - u;
        _dir.set(th.vx, th.vy, th.vz);
        if (_dir.lengthSq() > 0.0001) {
          _dir.normalize();
          _quat.setFromUnitVectors(_up, _dir);
        } else {
          _quat.identity();
        }
        _dummy.position.set(th.x, th.y, th.z);
        _dummy.quaternion.copy(_quat);
        _dummy.scale.set(th.thick * fade, th.len * (0.4 + fade * 0.8), th.thick * fade);
        _dummy.updateMatrix();
        threadMesh.setMatrixAt(i, _dummy.matrix);
        threadMesh.setColorAt(i, th.color);
      }
      threadMesh.instanceMatrix.needsUpdate = true;
      if (anyThread && threadMesh.instanceColor) threadMesh.instanceColor.needsUpdate = true;
    }

    // --- Simulate & upload Trail Beads InstancedMesh ---
    const trailMesh = trailMeshRef.current;
    if (trailMesh) {
      let anyTrail = false;
      for (let i = 0; i < MAX_TRAILS; i++) {
        const tr = trails[i];
        if (!tr.active) {
          trailMesh.setMatrixAt(i, _zeroMat);
          continue;
        }
        tr.age += dt;
        if (tr.age >= tr.life) {
          tr.active = false;
          trailMesh.setMatrixAt(i, _zeroMat);
          continue;
        }
        anyTrail = true;
        const fade = 1 - tr.age / tr.life;
        const s = Math.max(0.001, tr.size * fade);
        _dummy.position.set(tr.x, tr.y, tr.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        trailMesh.setMatrixAt(i, _dummy.matrix);
        trailMesh.setColorAt(i, tr.color);
      }
      trailMesh.instanceMatrix.needsUpdate = true;
      if (anyTrail && trailMesh.instanceColor) trailMesh.instanceColor.needsUpdate = true;
    }

    // --- Simulate & upload Shockwave Rings (pooled + g.fx) ---
    const ringMesh = ringMeshRef.current;
    if (ringMesh) {
      let writeIdx = 0;
      for (let i = 0; i < MAX_RINGS; i++) {
        const rg = rings[i];
        if (!rg.active) continue;
        rg.age += dt;
        if (rg.age >= rg.life) {
          rg.active = false;
          continue;
        }
        const u = rg.age / rg.life;
        const ease = 1 - (1 - u) * (1 - u);
        const r = rg.r0 + (rg.r1 - rg.r0) * ease;
        _dummy.position.set(rg.x, rg.y, rg.z);
        _dummy.rotation.set(-Math.PI / 2, 0, 0);
        _dummy.scale.set(r, r, 1);
        _dummy.updateMatrix();
        ringMesh.setMatrixAt(writeIdx, _dummy.matrix);
        _tmpColor.copy(rg.color).lerp(_white, (1 - u) * 0.25);
        ringMesh.setColorAt(writeIdx, _tmpColor);
        writeIdx++;
      }
      // Also reflect engine g.fx bursts if slots remain
      for (let i = 0; i < g.fx.length && writeIdx < MAX_RINGS; i++) {
        const f = g.fx[i];
        const r = Math.max(0.2, 0.35 + (0.36 - f.life) * 3.8);
        _dummy.position.set(f.x, 0.13, f.z);
        _dummy.rotation.set(-Math.PI / 2, 0, 0);
        _dummy.scale.set(r, r, 1);
        _dummy.updateMatrix();
        ringMesh.setMatrixAt(writeIdx, _dummy.matrix);
        _tmpColor.set(f.color);
        ringMesh.setColorAt(writeIdx, _tmpColor);
        writeIdx++;
      }
      for (let i = writeIdx; i < MAX_RINGS; i++) {
        ringMesh.setMatrixAt(i, _zeroMat);
      }
      ringMesh.instanceMatrix.needsUpdate = true;
      if (writeIdx > 0 && ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group name="EffectsLayer">
      <instancedMesh
        ref={puffMeshRef}
        args={[geoms.icosahedron, undefined, MAX_PUFFS]}
        frustumCulled={false}
        dispose={null}
      >
        <meshStandardMaterial roughness={0.85} metalness={0.05} />
      </instancedMesh>
      <instancedMesh
        ref={threadMeshRef}
        args={[geoms.box, undefined, MAX_THREADS]}
        frustumCulled={false}
        dispose={null}
      >
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh
        ref={trailMeshRef}
        args={[geoms.sphereLow, undefined, MAX_TRAILS]}
        frustumCulled={false}
        dispose={null}
      >
        <meshBasicMaterial transparent opacity={0.72} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <instancedMesh
        ref={ringMeshRef}
        args={[geoms.ringMedium, undefined, MAX_RINGS]}
        frustumCulled={false}
        dispose={null}
      >
        <meshBasicMaterial transparent opacity={0.84} depthWrite={false} toneMapped={false} side={T.DoubleSide} />
      </instancedMesh>
    </group>
  );
});

const _white = new T.Color('#ffffff');
