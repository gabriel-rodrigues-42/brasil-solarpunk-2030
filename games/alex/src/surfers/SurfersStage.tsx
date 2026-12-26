import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import * as T from 'three';
import { Alex, Foe, type AlexPersona } from '../actors';
import { ChapterLighting } from '../effects/ChapterLighting';
import type { SockSkinId } from '../skins';
import {
  getArchitecturalMaterial,
  getTextileMaterial,
  getUnitBoxGeometry,
  type ArchitecturalTexture,
} from '../world/materials';
import { getTexture } from '../world/textures';
import { LANE_WIDTH, type SurfersRun } from './surfersEngine';
import type { ItemKind, SurfersMapConfig, SurfersMapId } from './types';

const MAX_TRAINS = 14;
const MAX_BARRICADES = 14;
const MAX_OVERHEADS = 10;
const MAX_LOWS = 10;
const MAX_YARNS = 56;
const MAX_SPECIALS = 16;
const MAX_PROJECTILES = 8;
const MAX_PARTICLES = 64;
const SCENERY_COUNT = 12;
const SCENERY_SPACING = 13.5;
const SCENERY_SPAN = SCENERY_COUNT * SCENERY_SPACING;
const SLEEPER_COUNT = 26;
const SLEEPER_SPACING = 4.6;
const SLEEPER_SPAN = SLEEPER_COUNT * SLEEPER_SPACING;

const _dummy = new T.Object3D();
const _color = new T.Color();

function wrapScrollZ(baseZ: number, scroll: number, span: number, maxZ: number): number {
  let z = (baseZ + scroll) % span;
  if (z > maxZ) z -= span;
  if (z < maxZ - span) z += span;
  return z;
}

function hideUnusedPoolItems(refs: (T.Object3D | null)[], startIndex: number, max: number): void {
  for (let i = startIndex; i < max; i++) {
    const obj = refs[i];
    if (obj) obj.visible = false;
  }
}

function getSpecialItemIndex(kind: ItemKind): number {
  switch (kind) {
    case 'ammo':
      return 0;
    case 'magnet':
      return 1;
    case 'board':
      return 2;
    default:
      return 3;
  }
}

function getHorizonSunColor(mapId: SurfersMapId): string {
  switch (mapId) {
    case 0:
      return '#fff5c2';
    case 1:
      return '#9ec9de';
    case 2:
      return '#ffdf73';
  }
}

function getTreeFoliageColor(mapId: SurfersMapId): string {
  switch (mapId) {
    case 0:
      return '#58b368';
    case 1:
      return '#3ba87a';
    case 2:
      return '#ffd23f';
  }
}

function getBarricadeTexture(mapId: SurfersMapId): ArchitecturalTexture {
  switch (mapId) {
    case 0:
      return 'brickFacade';
    case 1:
      return 'woodPlank';
    case 2:
      return 'stuccoWall';
  }
}

function getChaserTargetZ(over: boolean, chasing: boolean, closeness: number): number {
  if (over) return 1.45;
  if (chasing) return 2.45 + (1 - closeness) * 2.2;
  return 11.0;
}

function getSockPitch(rolling: boolean, throwing: boolean, active: boolean): number {
  if (rolling) return -0.45;
  if (throwing) return -0.22;
  return active ? 0.14 : 0;
}

function getSockStretch(rolling: boolean, grounded: boolean, active: boolean, elapsed: number): [number, number] {
  if (rolling) return [1.24, 0.48];
  if (!grounded) return [0.88, 1.18];
  const bounce = active ? Math.sin(elapsed * 30) * 0.045 : 0;
  return [1, 1 + bounce];
}

const SurfersCameraRig = memo(function SurfersCameraRig({
  run,
  enableShadows,
}: {
  run: SurfersRun;
  enableShadows: boolean;
}) {
  const { camera, gl } = useThree();
  const camXRef = useRef(0);
  const camYRef = useRef(5.1);

  useEffect(() => {
    gl.shadowMap.enabled = enableShadows;
  }, [gl, enableShadows]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const cam = camera as T.PerspectiveCamera;
    const t = clock.elapsedTime;

    const targetX = run.x * 0.44;
    const targetY = 4.95 + run.y * 0.46;
    camXRef.current += (targetX - camXRef.current) * Math.min(1, dt * 10);
    camYRef.current += (targetY - camYRef.current) * Math.min(1, dt * 8);

    const shake = run.cameraShake;
    const sx = shake > 0.01 ? Math.sin(t * 62) * shake * 0.36 : 0;
    const sy = shake > 0.01 ? Math.cos(t * 70) * shake * 0.24 : 0;

    cam.position.set(camXRef.current + sx, camYRef.current + sy, 8.2);
    cam.lookAt(camXRef.current * 0.55, 1.45 + run.y * 0.28, -16.5);

    const speedNorm = Math.max(0, Math.min(1, (run.speed - run.map.baseSpeed) / 14));
    const desiredFov = 57 + speedNorm * 8 + (run.boardTimer > 0 ? 2.5 : 0);
    if (Math.abs(cam.fov - desiredFov) > 0.08) {
      cam.fov += (desiredFov - cam.fov) * Math.min(1, dt * 6);
      cam.updateProjectionMatrix();
    }
  });

  return null;
});

const SurfersBossChaser = memo(function SurfersBossChaser({ run }: { run: SurfersRun }) {
  const ref = useRef<T.Group>(null!);
  const xRef = useRef(0);
  const zRef = useRef(3.2);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const active = !run.paused && !run.over;
    const chasing = run.chaserTimer > 0;
    const closeness = chasing ? Math.min(1, run.chaserTimer / 2.2) : 0;
    const targetZ = getChaserTargetZ(run.over, chasing, closeness);

    xRef.current += (run.x - xRef.current) * Math.min(1, dt * 6.5);
    zRef.current += (targetZ - zRef.current) * Math.min(1, dt * (chasing ? 5.5 : 2.8));

    g.visible = zRef.current < 9.5;
    if (!g.visible) return;
    const bob = active ? Math.abs(Math.sin(t * 13.5)) * 0.22 : 0;
    g.position.set(xRef.current, bob, zRef.current);
    g.rotation.set(0.18, Math.PI, Math.sin(t * 13.5) * 0.08);
  });

  return (
    <group ref={ref} scale={0.72}>
      <Foe chapter={run.map.lightChapter} kind="boss" hurt={false} windup={true} />
    </group>
  );
});

const SurfersHero = memo(function SurfersHero({
  run,
  persona,
  skin,
}: {
  run: SurfersRun;
  persona: AlexPersona;
  skin: SockSkinId;
}) {
  const groupRef = useRef<T.Group>(null!);
  const sockRef = useRef<T.Group>(null!);
  const boardRef = useRef<T.Group>(null!);
  const magnetRef = useRef<T.Mesh>(null!);
  const springRef = useRef<T.Mesh>(null!);
  const shadowRef = useRef<T.Mesh>(null!);
  const [rigState, setRigState] = useState({ moving: true, attack: 0, hurt: false });
  const prevRef = useRef(rigState);

  const boxGeo = useMemo(() => getUnitBoxGeometry(), []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const g = groupRef.current;
    const sock = sockRef.current;
    if (!g || !sock) return;

    const active = !run.paused && !run.over;
    const rolling = run.rollTimer > 0;
    const onBoard = run.boardTimer > 0;
    const runBob = active && run.grounded && !rolling ? Math.abs(Math.sin(t * 15)) * 0.16 : 0;
    const boardLift = onBoard ? 0.22 + Math.sin(t * 9) * 0.05 : 0;

    g.position.set(run.x, run.y + boardLift, 0);

    // Invulnerability visibility blink after Hoverboard crash save
    if (run.invulnTimer > 0) {
      g.visible = Math.floor(t * 22) % 2 === 0;
    } else {
      g.visible = true;
    }

    // Elastic sock body orientation & squash/stretch
    sock.position.set(0, runBob, 0);
    sock.rotation.set(
      getSockPitch(rolling, run.throwAnim > 0, active),
      Math.PI - run.bankAngle * 0.75,
      -run.bankAngle * 0.85,
    );

    const [stretchXZ, stretchY] = getSockStretch(rolling, run.grounded, active, t);
    sock.scale.set(0.86 * stretchXZ, 0.86 * stretchY, 0.86 * stretchXZ);

    // Hoverboard (Tábua de Passar!)
    if (boardRef.current) {
      boardRef.current.visible = onBoard;
      boardRef.current.rotation.z = -run.bankAngle * 0.95;
      boardRef.current.rotation.x = Math.sin(t * 8) * 0.05;
    }

    // Magnet aura ring
    if (magnetRef.current) {
      magnetRef.current.visible = run.magnetTimer > 0;
      magnetRef.current.rotation.z = t * 4.5;
      const pulse = 1 + Math.sin(t * 10) * 0.08;
      magnetRef.current.scale.set(pulse, pulse, 1);
    }

    // Spring aura ring
    if (springRef.current) {
      springRef.current.visible = run.springTimer > 0;
      springRef.current.rotation.z = -t * 5;
      const sp = 0.95 + Math.sin(t * 14) * 0.12;
      springRef.current.scale.set(sp, sp, 1);
    }

    // Grounded contact shadow follows player X and stays on support surface (groundY)
    if (shadowRef.current) {
      const heightAbove = Math.max(0, run.y - run.groundY);
      const sScale = Math.max(0.45, 1 - heightAbove * 0.14);
      shadowRef.current.position.set(run.x, run.groundY + 0.03, 0);
      shadowRef.current.scale.set(sScale, sScale, 1);
    }

    const nextMoving = active && !rolling;
    const nextAttack = run.throwAnim > 0 ? Math.min(1, run.throwAnim * 3.5) : 0;
    const nextHurt = run.hurtFlash > 0;
    const prev = prevRef.current;
    if (prev.moving !== nextMoving || Math.abs(prev.attack - nextAttack) > 0.08 || prev.hurt !== nextHurt) {
      prevRef.current = { moving: nextMoving, attack: nextAttack, hurt: nextHurt };
      setRigState(prevRef.current);
    }
  });

  return (
    <>
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.78, 20]} />
        <meshBasicMaterial color="#0f2233" transparent opacity={0.34} depthWrite={false} />
      </mesh>
      <group ref={groupRef}>
        <group ref={sockRef}>
          <Alex
            persona={persona}
            skin={skin}
            moving={rigState.moving}
            attack={rigState.attack}
            hurt={rigState.hurt}
          />
        </group>

        {/* 3D Ironing-Board Hoverboard (Tábua de Passar) */}
        <group ref={boardRef} visible={false} position={[0, -0.05, 0]}>
          <mesh geometry={boxGeo} scale={[0.92, 0.12, 2.25]} castShadow>
            <meshStandardMaterial color="#57e6ff" roughness={0.35} metalness={0.2} emissive="#25b8db" emissiveIntensity={0.35} />
          </mesh>
          <mesh geometry={boxGeo} position={[0, 0.04, 0]} scale={[0.68, 0.07, 1.92]}>
            <meshStandardMaterial color="#ffdf5c" roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.08, 0.95]}>
            <sphereGeometry args={[0.26, 10, 8]} />
            <meshBasicMaterial color="#8affff" transparent opacity={0.8} />
          </mesh>
        </group>

        {/* Magnet Halo */}
        <mesh ref={magnetRef} visible={false} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.85, 0]}>
          <torusGeometry args={[1.05, 0.06, 8, 24]} />
          <meshBasicMaterial color="#ffda55" transparent opacity={0.78} />
        </mesh>

        {/* Super Spring Halo */}
        <mesh ref={springRef} visible={false} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.18, 0]}>
          <torusGeometry args={[0.88, 0.07, 8, 20]} />
          <meshBasicMaterial color="#7aff6b" transparent opacity={0.85} />
        </mesh>
      </group>
    </>
  );
});

const SurfersTrackWorld = memo(function SurfersTrackWorld({
  run,
  map,
}: {
  run: SurfersRun;
  map: SurfersMapConfig;
}) {
  const scrollRef = useRef(0);
  const sleeperRefs = useRef<(T.Group | null)[]>([]);
  const sceneryRefs = useRef<(T.Group | null)[]>([]);
  const weatherRef = useRef<T.InstancedMesh>(null);

  const boxGeo = useMemo(() => getUnitBoxGeometry(), []);
  const groundTex = useMemo(() => {
    const tex = getTexture(map.trackTex, 4, 28);
    if (!tex) return null;
    const cloned = tex.clone();
    cloned.needsUpdate = true;
    return cloned;
  }, [map.trackTex]);

  useEffect(() => {
    return () => {
      groundTex?.dispose();
    };
  }, [groundTex]);

  const wallMatA = useMemo(
    () =>
      getArchitecturalMaterial(`surf-wall-a-${map.id}`, {
        texture: map.id === 0 ? 'brickFacade' : 'stuccoWall',
        color: map.buildingPalette[0],
        repeatX: 2,
        repeatY: 2,
      }),
    [map.id, map.buildingPalette],
  );
  const wallMatB = useMemo(
    () =>
      getArchitecturalMaterial(`surf-wall-b-${map.id}`, {
        texture: 'stuccoWall',
        color: map.buildingPalette[1],
        repeatX: 2,
        repeatY: 2,
      }),
    [map.id, map.buildingPalette],
  );
  const wallMatC = useMemo(
    () =>
      getArchitecturalMaterial(`surf-wall-c-${map.id}`, {
        texture: map.id === 2 ? 'stuccoWall' : 'brickFacade',
        color: map.buildingPalette[2],
        repeatX: 2,
        repeatY: 2,
      }),
    [map.id, map.buildingPalette],
  );
  const roofMat = useMemo(
    () =>
      getArchitecturalMaterial(`surf-roof-${map.id}`, {
        texture: 'clayRoof',
        color: map.id === 2 ? '#e3c38d' : '#c95c3c',
        repeatX: 2,
        repeatY: 2,
      }),
    [map.id],
  );
  const windowMat = useMemo(
    () =>
      getArchitecturalMaterial(`surf-win-${map.id}`, {
        texture: 'litWindow',
        color: '#fff4c8',
        emissive: map.id === 1 ? '#ffd873' : '#fff0b8',
        emissiveIntensity: map.id === 1 ? 0.9 : 0.28,
        repeatX: 1,
        repeatY: 1,
      }),
    [map.id],
  );
  const woodMat = useMemo(
    () =>
      getArchitecturalMaterial(`surf-wood-${map.id}`, {
        texture: 'woodPlank',
        color: map.id === 2 ? '#c49d68' : '#8a5d3b',
        repeatX: 2,
        repeatY: 1,
      }),
    [map.id],
  );

  const weatherDrops = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => ({
        x: ((i * 7.3) % 24) - 12,
        y: (i * 1.9) % 12,
        z: -((i * 3.1) % 58) + 4,
        speed: map.hasRain ? 18 + (i % 5) * 2.5 : 3.2 + (i % 4) * 0.7,
        phase: i * 0.9,
      })),
    [map.hasRain],
  );

  const scenerySpecs = useMemo(
    () =>
      Array.from({ length: SCENERY_COUNT }, (_, i) => ({
        baseZ: 12 - i * SCENERY_SPACING,
        leftH: 5.2 + ((i * 3) % 4) * 1.5,
        rightH: 4.8 + ((i * 5 + 1) % 4) * 1.6,
        leftW: 4.2 + (i % 2) * 1.2,
        rightW: 4.4 + ((i + 1) % 2) * 1.1,
        matLeft: i % 3,
        matRight: (i + 1) % 3,
        hasTree: map.id === 2 || i % 2 === 0,
      })),
    [map.id],
  );

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const active = !run.paused && !run.over;
    if (active) {
      scrollRef.current += run.speed * dt;
    }

    if (groundTex) {
      groundTex.offset.y = (scrollRef.current * 0.16) % 1;
    }

    for (let i = 0; i < SLEEPER_COUNT; i++) {
      const grp = sleeperRefs.current[i];
      if (grp) grp.position.z = wrapScrollZ(12 - i * SLEEPER_SPACING, scrollRef.current, SLEEPER_SPAN, 14);
    }

    for (let i = 0; i < SCENERY_COUNT; i++) {
      const grp = sceneryRefs.current[i];
      if (grp) grp.position.z = wrapScrollZ(scenerySpecs[i].baseZ, scrollRef.current, SCENERY_SPAN, 18);
    }

    // Rain streaks (Map 2) or golden Ipê petals (Map 3)
    const wm = weatherRef.current;
    if (wm && (map.hasRain || map.hasPetals)) {
      const t = clock.elapsedTime;
      for (let i = 0; i < weatherDrops.length; i++) {
        const d = weatherDrops[i];
        const y = 12 - ((d.y + t * d.speed) % 12);
        const x = d.x + (map.hasPetals ? Math.sin(t * 2.2 + d.phase) * 1.4 : -0.4);
        _dummy.position.set(x, y, d.z);
        if (map.hasRain) {
          _dummy.rotation.set(0, 0, -0.09);
          _dummy.scale.set(0.035, 0.72, 0.035);
        } else {
          _dummy.rotation.set(t * 2 + d.phase, t * 1.5, d.phase);
          _dummy.scale.set(0.18, 0.06, 0.18);
        }
        _dummy.updateMatrix();
        wm.setMatrixAt(i, _dummy.matrix);
      }
      wm.instanceMatrix.needsUpdate = true;
    }
  });

  const mats = [wallMatA, wallMatB, wallMatC];

  return (
    <group name="SurfersTrackWorld">
      {/* Wide outer city ground plane so buildings & trees never float over sky */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, -56]} receiveShadow>
        <planeGeometry args={[84, 170]} />
        <meshStandardMaterial color={map.sidewalkColor} roughness={0.9} />
      </mesh>

      {/* Main 3-lane track bed */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -56]} receiveShadow>
        <planeGeometry args={[10.8, 160]} />
        <meshStandardMaterial
          map={groundTex ?? undefined}
          color={map.id === 1 ? '#8ec0d6' : map.trackColor}
          roughness={map.id === 1 ? 0.2 : 0.85}
          metalness={map.id === 1 ? 0.25 : 0.04}
        />
      </mesh>

      {/* Raised sidewalks / curbs supporting all roadside buildings & trees */}
      {[-11.0, 11.0].map((sx) => (
        <mesh key={sx} geometry={boxGeo} position={[sx, 0.2, -56]} scale={[11.2, 0.44, 164]} receiveShadow>
          <meshStandardMaterial color={map.sidewalkColor} roughness={0.84} />
        </mesh>
      ))}
      {/* Crisp curbstone edge */}
      {[-5.55, 5.55].map((cx) => (
        <mesh key={cx} position={[cx, 0.26, -56]} receiveShadow>
          <boxGeometry args={[0.32, 0.52, 160]} />
          <meshStandardMaterial color={map.id === 2 ? '#f7f1e3' : '#e6dcc8'} roughness={0.75} />
        </mesh>
      ))}

      {/* Horizon Sky Accent (Sun / Clouds / Sunset Orb) */}
      <group position={[0, 16, -124]}>
        <mesh position={[map.id === 2 ? 0 : 14, map.id === 2 ? -2 : 6, 0]}>
          <circleGeometry args={[map.id === 2 ? 12 : 7.5, 24]} />
          <meshBasicMaterial color={getHorizonSunColor(map.id)} fog={false} />
        </mesh>
        {map.id === 2 && (
          <mesh position={[0, -14.5, 2]}>
            <sphereGeometry args={[14, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshBasicMaterial color="#f5e6cf" transparent opacity={0.45} fog={false} />
          </mesh>
        )}
      </group>

      {/* Metallic rails (Maps 1 & 3) OR glossy flooded water sheen (Map 2) */}
      {[-1, 0, 1].map((lane) => {
        const cx = lane * LANE_WIDTH;
        return map.hasRails ? (
          <group key={lane}>
            <mesh position={[cx - 0.62, 0.05, -56]}>
              <boxGeometry args={[0.1, 0.08, 154]} />
              <meshStandardMaterial color={map.railColor} metalness={0.72} roughness={0.3} />
            </mesh>
            <mesh position={[cx + 0.62, 0.05, -56]}>
              <boxGeometry args={[0.1, 0.08, 154]} />
              <meshStandardMaterial color={map.railColor} metalness={0.72} roughness={0.3} />
            </mesh>
          </group>
        ) : (
          <mesh key={lane} rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.025, -56]}>
            <planeGeometry args={[2.1, 154]} />
            <meshStandardMaterial
              color="#3d98b8"
              transparent
              opacity={0.34}
              roughness={0.08}
              metalness={0.42}
            />
          </mesh>
        );
      })}

      {/* Scrolling wooden sleepers or wet road dashes */}
      {Array.from({ length: SLEEPER_COUNT }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            sleeperRefs.current[i] = el;
          }}
          position={[0, 0.02, 12 - i * SLEEPER_SPACING]}
        >
          {map.hasRails ? (
            [-1, 0, 1].map((lane) => (
              <mesh key={lane} position={[lane * LANE_WIDTH, 0.02, 0]} material={woodMat} receiveShadow>
                <boxGeometry args={[1.65, 0.05, 0.34]} />
              </mesh>
            ))
          ) : (
            [-LANE_WIDTH * 0.5, LANE_WIDTH * 0.5].map((dx) => (
              <mesh key={dx} position={[dx, 0.03, 0]}>
                <boxGeometry args={[0.14, 0.02, 1.55]} />
                <meshBasicMaterial color="#ffe27a" transparent opacity={0.75} />
              </mesh>
            ))
          )}
        </group>
      ))}

      {/* Scrolling Brazilian roadside diorama buildings & landmarks */}
      {scenerySpecs.map((s, i) => (
        <group
          key={i}
          ref={(el) => {
            sceneryRefs.current[i] = el;
          }}
          position={[0, 0, s.baseZ]}
        >
          {/* Left building (seated firmly on raised sidewalk y=0.4) */}
          <group position={[-10.2, 0.4, 0]}>
            <mesh
              geometry={boxGeo}
              position={[0, s.leftH * 0.5, 0]}
              scale={[s.leftW, s.leftH, 8.2]}
              material={mats[s.matLeft]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={boxGeo}
              position={[0, s.leftH + 0.38, 0]}
              scale={[s.leftW + 0.5, 0.72, 8.6]}
              material={roofMat}
            />
            {/* Awning / storefront ledge */}
            <mesh geometry={boxGeo} position={[s.leftW * 0.5 + 0.28, 1.85, 0]} scale={[0.68, 0.22, 6.2]}>
              <meshStandardMaterial color={map.accentBadge} roughness={0.6} />
            </mesh>
            {/* Facing lit windows */}
            <mesh position={[s.leftW * 0.5 + 0.04, s.leftH * 0.58, 0]} rotation={[0, Math.PI / 2, 0]} material={windowMat}>
              <planeGeometry args={[5.4, Math.min(3.0, s.leftH * 0.48)]} />
            </mesh>
            {/* Golden Ipê tree (Brasília) or tropical foliage */}
            {s.hasTree && (
              <group position={[3.6, 0, 3.6]}>
                <mesh position={[0, 1.4, 0]} material={woodMat}>
                  <cylinderGeometry args={[0.14, 0.22, 2.8, 8]} />
                </mesh>
                <mesh position={[0, 3.1, 0]}>
                  <sphereGeometry args={[1.22, 10, 8]} />
                  <meshStandardMaterial color={getTreeFoliageColor(map.id)} roughness={0.85} />
                </mesh>
              </group>
            )}
          </group>

          {/* Right building (seated firmly on raised sidewalk y=0.4) */}
          <group position={[10.2, 0.4, 0]}>
            <mesh
              geometry={boxGeo}
              position={[0, s.rightH * 0.5, 0]}
              scale={[s.rightW, s.rightH, 8.2]}
              material={mats[s.matRight]}
              castShadow
              receiveShadow
            />
            <mesh
              geometry={boxGeo}
              position={[0, s.rightH + 0.38, 0]}
              scale={[s.rightW + 0.5, 0.72, 8.6]}
              material={roofMat}
            />
            <mesh geometry={boxGeo} position={[-s.rightW * 0.5 - 0.28, 1.85, 0]} scale={[0.68, 0.22, 6.2]}>
              <meshStandardMaterial color={map.vehicleTrim} roughness={0.6} />
            </mesh>
            <mesh
              position={[-s.rightW * 0.5 - 0.04, s.rightH * 0.58, 0]}
              rotation={[0, -Math.PI / 2, 0]}
              material={windowMat}
            >
              <planeGeometry args={[5.4, Math.min(3.0, s.rightH * 0.48)]} />
            </mesh>
            {map.id === 1 && (
              <group position={[-3.5, 0, -3.5]}>
                <mesh position={[0, 2.2, 0]}>
                  <cylinderGeometry args={[0.08, 0.11, 4.4, 8]} />
                  <meshStandardMaterial color="#344b5c" metalness={0.5} roughness={0.4} />
                </mesh>
                <mesh position={[-0.35, 4.3, 0]}>
                  <sphereGeometry args={[0.32, 10, 8]} />
                  <meshBasicMaterial color="#ffe484" />
                </mesh>
              </group>
            )}
          </group>
        </group>
      ))}

      {/* Atmospheric weather particles (Rain on Avenida Alagada / Golden Petals on Brasília) */}
      {(map.hasRain || map.hasPetals) && (
        <instancedMesh ref={weatherRef} args={[undefined, undefined, weatherDrops.length]}>
          <boxGeometry args={[1, 1, 1]} />
          <meshBasicMaterial
            color={map.hasRain ? '#cbefff' : '#ffd84d'}
            transparent
            opacity={map.hasRain ? 0.55 : 0.85}
          />
        </instancedMesh>
      )}
    </group>
  );
});

const SurfersEntitiesLayer = memo(function SurfersEntitiesLayer({
  run,
  map,
}: {
  run: SurfersRun;
  map: SurfersMapConfig;
}) {
  const trainRefs = useRef<(T.Group | null)[]>([]);
  const rampRefs = useRef<(T.Mesh | null)[]>([]);
  const beaconRefs = useRef<(T.Mesh | null)[]>([]);
  const barricadeRefs = useRef<(T.Group | null)[]>([]);
  const targetRefs = useRef<(T.Mesh | null)[]>([]);
  const overheadRefs = useRef<(T.Group | null)[]>([]);
  const lowRefs = useRef<(T.Group | null)[]>([]);
  const yarnRefs = useRef<(T.Group | null)[]>([]);
  const specialRefs = useRef<(T.Group | null)[]>([]);
  const specialKindsRef = useRef<(T.Group | null)[][]>(Array.from({ length: MAX_SPECIALS }, () => [null, null, null, null]));
  const projRefs = useRef<(T.Group | null)[]>([]);
  const particleMeshRef = useRef<T.InstancedMesh>(null);

  const boxGeo = useMemo(() => getUnitBoxGeometry(), []);
  const barricadeCoreMat = useMemo(
    () =>
      getArchitecturalMaterial(`surf-bar-core-${map.id}`, {
        texture: getBarricadeTexture(map.id),
        color: map.barricadeColor,
        repeatX: 2,
        repeatY: 1,
      }),
    [map.id, map.barricadeColor],
  );
  const yarnMat = useMemo(
    () =>
      getTextileMaterial('surf-yarn', {
        color: '#ffca44',
        emissive: '#ff9d22',
        emissiveIntensity: 0.25,
        roughness: 0.6,
      }),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    let ti = 0;
    let bi = 0;
    let oi = 0;
    let li = 0;

    for (const o of run.obstacles) {
      if (o.smashed) continue;
      const x = o.lane * LANE_WIDTH;
      if (o.kind === 'train' && ti < MAX_TRAINS) {
        const grp = trainRefs.current[ti];
        if (grp) {
          grp.visible = true;
          grp.position.set(x, 0, o.z);
        }
        const ramp = rampRefs.current[ti];
        if (ramp) {
          ramp.visible = Boolean(o.hasRamp);
        }
        const beacon = beaconRefs.current[ti];
        if (beacon) {
          const moving = Boolean(o.movingSpeed && o.movingSpeed > 0);
          beacon.visible = moving;
          if (moving) {
            const flash = 0.85 + Math.sin(t * 22 + o.id) * 0.35;
            beacon.scale.setScalar(flash);
          }
        }
        ti++;
      } else if (o.kind === 'barricade' && bi < MAX_BARRICADES) {
        const grp = barricadeRefs.current[bi];
        if (grp) {
          grp.visible = true;
          grp.position.set(x, 0, o.z);
        }
        const tgt = targetRefs.current[bi];
        if (tgt) {
          tgt.position.y = 2.35 + Math.sin(t * 7 + o.id) * 0.18;
          tgt.rotation.y = t * 3.2;
        }
        bi++;
      } else if (o.kind === 'overhead' && oi < MAX_OVERHEADS) {
        const grp = overheadRefs.current[oi];
        if (grp) {
          grp.visible = true;
          grp.position.set(x, 0, o.z);
        }
        oi++;
      } else if (o.kind === 'low' && li < MAX_LOWS) {
        const grp = lowRefs.current[li];
        if (grp) {
          grp.visible = true;
          grp.position.set(x, 0, o.z);
        }
        li++;
      }
    }

    hideUnusedPoolItems(trainRefs.current, ti, MAX_TRAINS);
    hideUnusedPoolItems(barricadeRefs.current, bi, MAX_BARRICADES);
    hideUnusedPoolItems(overheadRefs.current, oi, MAX_OVERHEADS);
    hideUnusedPoolItems(lowRefs.current, li, MAX_LOWS);

    let yi = 0;
    let si = 0;
    for (const it of run.items) {
      if (it.collected) continue;
      if (it.kind === 'yarn') {
        if (yi < MAX_YARNS) {
          const grp = yarnRefs.current[yi];
          if (grp) {
            grp.visible = true;
            grp.position.set(it.x, it.y + Math.sin(t * 5.5 + it.id) * 0.1, it.z);
            grp.rotation.y = t * 3.4 + it.id * 0.5;
          }
          yi++;
        }
      } else if (si < MAX_SPECIALS) {
        const grp = specialRefs.current[si];
        if (grp) {
          grp.visible = true;
          grp.position.set(it.x, it.y + Math.sin(t * 4.5 + it.id) * 0.16, it.z);
          grp.rotation.y = t * 2.8;
          const kindIdx = getSpecialItemIndex(it.kind);
          const sub = specialKindsRef.current[si];
          for (let k = 0; k < 4; k++) {
            if (sub[k]) sub[k]!.visible = k === kindIdx;
          }
        }
        si++;
      }
    }
    hideUnusedPoolItems(yarnRefs.current, yi, MAX_YARNS);
    hideUnusedPoolItems(specialRefs.current, si, MAX_SPECIALS);

    let pi = 0;
    for (const p of run.projectiles) {
      if (pi >= MAX_PROJECTILES) break;
      const grp = projRefs.current[pi];
      if (grp) {
        grp.visible = true;
        grp.position.set(p.x, p.y, p.z);
        grp.rotation.set(p.spin, p.spin * 0.5, 0);
      }
      pi++;
    }
    hideUnusedPoolItems(projRefs.current, pi, MAX_PROJECTILES);

    // Instanced shatter & sparkle particles
    const pm = particleMeshRef.current;
    if (pm) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const pt = run.particles[i];
        if (pt) {
          const s = pt.size * Math.max(0.1, pt.life / pt.maxLife);
          _dummy.position.set(pt.x, Math.max(0.08, pt.y), pt.z);
          _dummy.rotation.set(pt.life * 8, pt.life * 6, 0);
          _dummy.scale.set(s, s, s);
          _dummy.updateMatrix();
          pm.setMatrixAt(i, _dummy.matrix);
          _color.set(pt.color);
          pm.setColorAt(i, _color);
        } else {
          _dummy.position.set(0, -50, 0);
          _dummy.scale.set(0.001, 0.001, 0.001);
          _dummy.updateMatrix();
          pm.setMatrixAt(i, _dummy.matrix);
        }
      }
      pm.instanceMatrix.needsUpdate = true;
      if (pm.instanceColor) pm.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group name="SurfersEntitiesLayer">
      {/* Pooled Trains / Buses / Express Wagons */}
      {Array.from({ length: MAX_TRAINS }, (_, i) => (
        <group
          key={`tr-${i}`}
          ref={(el) => {
            trainRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* Main chassis */}
          <mesh geometry={boxGeo} position={[0, 1.32, 0]} scale={[2.16, 2.26, 12.1]} castShadow receiveShadow>
            <meshStandardMaterial color={map.vehicleColor} roughness={0.4} metalness={0.16} />
          </mesh>
          {/* Dark undercarriage & wheel bogies */}
          <mesh position={[0, 0.24, 0]}>
            <boxGeometry args={[1.95, 0.42, 11.4]} />
            <meshStandardMaterial color="#1f2d38" roughness={0.8} />
          </mesh>
          {/* Roof deck + AC vent pods */}
          <mesh geometry={boxGeo} position={[0, 2.46, 0]} scale={[2.02, 0.14, 11.7]} receiveShadow>
            <meshStandardMaterial color={map.vehicleTrim} roughness={0.55} />
          </mesh>
          {[-3.2, 0, 3.2].map((rz) => (
            <mesh key={rz} geometry={boxGeo} position={[0, 2.55, rz]} scale={[1.2, 0.12, 1.6]}>
              <meshStandardMaterial color="#dce4ea" roughness={0.5} />
            </mesh>
          ))}
          {/* Side accent stripe + passenger windows along both flanks */}
          <mesh position={[0, 0.96, 0]}>
            <boxGeometry args={[2.22, 0.32, 11.6]} />
            <meshStandardMaterial color={map.vehicleTrim} roughness={0.45} />
          </mesh>
          {[-1.1, 1.1].map((sx) =>
            [-3.8, -1.3, 1.3, 3.8].map((wz) => (
              <mesh key={`${sx}-${wz}`} position={[sx, 1.68, wz]}>
                <boxGeometry args={[0.06, 0.66, 1.85]} />
                <meshStandardMaterial
                  color={map.vehicleWindow}
                  emissive={map.vehicleWindow}
                  emissiveIntensity={0.28}
                  roughness={0.15}
                />
              </mesh>
            )),
          )}
          {/* Front windshield & bumper facing Alex (+z) */}
          <mesh position={[0, 1.66, 6.08]}>
            <boxGeometry args={[1.68, 0.76, 0.08]} />
            <meshStandardMaterial color={map.vehicleWindow} emissive={map.vehicleWindow} emissiveIntensity={0.4} roughness={0.15} />
          </mesh>
          <mesh geometry={boxGeo} position={[0, 0.42, 6.12]} scale={[2.16, 0.28, 0.22]}>
            <meshStandardMaterial color="#253646" roughness={0.5} metalness={0.4} />
          </mesh>
          {/* Twin glowing headlights */}
          {[-0.64, 0.64].map((hx) => (
            <mesh key={hx} position={[hx, 0.78, 6.12]}>
              <sphereGeometry args={[0.2, 10, 8]} />
              <meshBasicMaterial color="#fff3a8" />
            </mesh>
          ))}
          {/* Flashing red/orange beacon on MOVING oncoming trains! */}
          <mesh
            ref={(el) => {
              beaconRefs.current[i] = el;
            }}
            visible={false}
            position={[0, 2.78, 5.4]}
          >
            <sphereGeometry args={[0.34, 12, 10]} />
            <meshBasicMaterial color="#ff3b2f" />
          </mesh>
          {/* Optional Front Boarding Ramp (+z end) */}
          <mesh
            ref={(el) => {
              rampRefs.current[i] = el;
            }}
            geometry={boxGeo}
            visible={false}
            position={[0, 1.12, 8.2]}
            rotation={[0.49, 0, 0]}
            scale={[2.04, 0.24, 5.1]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#ffca44" roughness={0.45} emissive="#e07c1f" emissiveIntensity={0.18} />
          </mesh>
        </group>
      ))}

      {/* Pooled Breakable Barricades (Textured Core + Hazard Stripes + Target Reticle) */}
      {Array.from({ length: MAX_BARRICADES }, (_, i) => (
        <group
          key={`bar-${i}`}
          ref={(el) => {
            barricadeRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* Textured core stack */}
          <mesh
            geometry={boxGeo}
            position={[0, 0.86, 0]}
            scale={[2.18, 1.66, 1.05]}
            material={barricadeCoreMat}
            castShadow
            receiveShadow
          />
          {/* High-contrast hazard bands */}
          <mesh geometry={boxGeo} position={[0, 1.24, 0.03]} scale={[2.24, 0.28, 1.1]}>
            <meshStandardMaterial color={map.barricadeAccent} roughness={0.38} emissive={map.barricadeAccent} emissiveIntensity={0.28} />
          </mesh>
          <mesh geometry={boxGeo} position={[0, 0.56, 0.03]} scale={[2.24, 0.22, 1.1]}>
            <meshStandardMaterial color="#1b2d3c" roughness={0.55} />
          </mesh>
          {/* Twin warning cones on top */}
          {[-0.68, 0.68].map((cx) => (
            <mesh key={cx} position={[cx, 1.88, 0]} castShadow>
              <coneGeometry args={[0.22, 0.48, 8]} />
              <meshStandardMaterial color="#ff5d38" roughness={0.45} />
            </mesh>
          ))}
          {/* Floating breakable target diamond + ring above barricade */}
          <mesh
            ref={(el) => {
              targetRefs.current[i] = el;
            }}
            position={[0, 2.35, 0]}
          >
            <octahedronGeometry args={[0.3, 0]} />
            <meshStandardMaterial color="#ffdf52" emissive="#ff6b2b" emissiveIntensity={0.8} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Pooled Overhead Beams (Gantry + Downward Roll Chevrons) */}
      {Array.from({ length: MAX_OVERHEADS }, (_, i) => (
        <group
          key={`ov-${i}`}
          ref={(el) => {
            overheadRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* Sturdy side gantry posts */}
          {[-1.12, 1.12].map((px) => (
            <mesh key={px} geometry={boxGeo} position={[px, 1.55, 0]} scale={[0.24, 3.1, 0.3]} castShadow>
              <meshStandardMaterial color={map.overheadAccent} roughness={0.5} metalness={0.35} />
            </mesh>
          ))}
          {/* High banner beam with clear space underneath */}
          <mesh geometry={boxGeo} position={[0, 2.22, 0]} scale={[2.52, 1.22, 0.58]} castShadow>
            <meshStandardMaterial color={map.overheadColor} roughness={0.45} />
          </mesh>
          {/* Bottom danger edge + 3 bright downward arrows showing ROLL clearance! */}
          <mesh position={[0, 1.56, 0.04]}>
            <boxGeometry args={[2.38, 0.16, 0.62]} />
            <meshStandardMaterial color="#ff4a36" emissive="#ff2a14" emissiveIntensity={0.4} />
          </mesh>
          {[-0.68, 0, 0.68].map((ax) => (
            <mesh key={ax} position={[ax, 1.32, 0.34]} rotation={[0, 0, Math.PI]}>
              <coneGeometry args={[0.16, 0.28, 4]} />
              <meshBasicMaterial color="#ffe45e" />
            </mesh>
          ))}
        </group>
      ))}

      {/* Pooled Low Hurdles (Jump over or smash!) */}
      {Array.from({ length: MAX_LOWS }, (_, i) => (
        <group
          key={`lo-${i}`}
          ref={(el) => {
            lowRefs.current[i] = el;
          }}
          visible={false}
        >
          {[-0.86, 0.86].map((px) => (
            <mesh key={px} geometry={boxGeo} position={[px, 0.45, 0]} scale={[0.2, 0.9, 0.42]} castShadow>
              <meshStandardMaterial color="#2a3e4f" roughness={0.65} />
            </mesh>
          ))}
          <mesh geometry={boxGeo} position={[0, 0.78, 0]} scale={[2.18, 0.36, 0.34]} castShadow>
            <meshStandardMaterial color="#ff6b4a" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.78, 0.02]}>
            <boxGeometry args={[0.9, 0.38, 0.38]} />
            <meshStandardMaterial color="#fff4cf" roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Pooled Collectible Novelos (Yarn Balls) */}
      {Array.from({ length: MAX_YARNS }, (_, i) => (
        <group
          key={`yn-${i}`}
          ref={(el) => {
            yarnRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh material={yarnMat}>
            <sphereGeometry args={[0.38, 12, 10]} />
          </mesh>
          <mesh rotation={[0.6, 0.4, 0]}>
            <torusGeometry args={[0.38, 0.06, 6, 16]} />
            <meshStandardMaterial color="#fff2b2" roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Pooled Special Pickups: 0=Ammo, 1=Magnet, 2=Hoverboard, 3=Spring */}
      {Array.from({ length: MAX_SPECIALS }, (_, i) => (
        <group
          key={`sp-${i}`}
          ref={(el) => {
            specialRefs.current[i] = el;
          }}
          visible={false}
        >
          {/* 0: Throwable Ammo (Glowing Carimbo / Novelo Turbinado) */}
          <group
            ref={(el) => {
              specialKindsRef.current[i][0] = el;
            }}
            visible={false}
          >
            <mesh position={[0, -0.08, 0]}>
              <cylinderGeometry args={[0.42, 0.46, 0.3, 12]} />
              <meshStandardMaterial color="#ff5938" emissive="#ff3814" emissiveIntensity={0.45} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.16, 0.22, 0.42, 10]} />
              <meshStandardMaterial color="#ffdf66" roughness={0.4} />
            </mesh>
          </group>

          {/* 1: Ímã de Novelos (Horseshoe Magnet) */}
          <group
            ref={(el) => {
              specialKindsRef.current[i][1] = el;
            }}
            visible={false}
          >
            <mesh rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.42, 0.14, 8, 16, Math.PI]} />
              <meshStandardMaterial color="#e63946" emissive="#b5172e" emissiveIntensity={0.4} roughness={0.35} />
            </mesh>
            {[-0.42, 0.42].map((mx) => (
              <mesh key={mx} position={[mx, 0.15, 0]}>
                <boxGeometry args={[0.24, 0.28, 0.24]} />
                <meshStandardMaterial color="#edf2f4" metalness={0.65} roughness={0.25} />
              </mesh>
            ))}
          </group>

          {/* 2: Tábua de Passar (Hoverboard Pickup) */}
          <group
            ref={(el) => {
              specialKindsRef.current[i][2] = el;
            }}
            visible={false}
            rotation={[0.35, 0.3, 0.25]}
          >
            <mesh geometry={boxGeo} scale={[0.56, 0.12, 1.28]}>
              <meshStandardMaterial color="#4de8ff" emissive="#12b8d6" emissiveIntensity={0.55} roughness={0.25} />
            </mesh>
            <mesh geometry={boxGeo} position={[0, 0.05, 0]} scale={[0.36, 0.06, 1.0]}>
              <meshStandardMaterial color="#ffdf5c" roughness={0.4} />
            </mesh>
          </group>

          {/* 3: Mola de Meia (Super Jump Spring) */}
          <group
            ref={(el) => {
              specialKindsRef.current[i][3] = el;
            }}
            visible={false}
          >
            {[-0.22, 0, 0.22].map((sy) => (
              <mesh key={sy} position={[0, sy, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.36, 0.08, 8, 16]} />
                <meshStandardMaterial color="#5be86b" emissive="#25b83b" emissiveIntensity={0.45} roughness={0.3} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* Pooled Flying Throwable Projectiles */}
      {Array.from({ length: MAX_PROJECTILES }, (_, i) => (
        <group
          key={`pr-${i}`}
          ref={(el) => {
            projRefs.current[i] = el;
          }}
          visible={false}
        >
          <mesh>
            <sphereGeometry args={[0.38, 12, 10]} />
            <meshStandardMaterial color="#ff5e3a" emissive="#ff9c24" emissiveIntensity={0.8} roughness={0.3} />
          </mesh>
          <mesh>
            <torusGeometry args={[0.46, 0.08, 6, 14]} />
            <meshBasicMaterial color="#ffe466" />
          </mesh>
        </group>
      ))}

      {/* Instanced Shatter & Sparkle Particles */}
      <instancedMesh ref={particleMeshRef} args={[undefined, undefined, MAX_PARTICLES]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.6} />
      </instancedMesh>
    </group>
  );
});

export function SurfersStage({
  run,
  persona,
  skin,
  quality,
}: {
  run: SurfersRun;
  persona: AlexPersona;
  skin: SockSkinId;
  quality: 'auto' | 'high' | 'low';
}) {
  const [compact, setCompact] = useState(() => (typeof window !== 'undefined' ? window.innerWidth <= 760 : false));

  useEffect(() => {
    const sync = () => setCompact(window.innerWidth <= 760);
    window.addEventListener('resize', sync, { passive: true });
    return () => window.removeEventListener('resize', sync);
  }, []);

  const highQuality = quality === 'high' || (quality === 'auto' && !compact);
  const enableShadows = highQuality || !compact;

  return (
    <div className="stage surfersStage">
      <Canvas
        shadows
        dpr={highQuality ? [1, 2] : [1, 1.35]}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
          toneMapping: T.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
        }}
        camera={{ fov: 58, near: 0.1, far: 145, position: [0, 5.0, 7.8] }}
      >
        <color attach="background" args={[run.map.skyBottom]} />
        <fog attach="fog" args={[run.map.fogColor, 46, 128]} />
        <SurfersCameraRig run={run} enableShadows={enableShadows} />
        <ChapterLighting
          chapter={run.map.lightChapter}
          cover={false}
          enableShadows={enableShadows}
          highQuality={highQuality}
        />
        <SurfersTrackWorld run={run} map={run.map} />
        <SurfersEntitiesLayer run={run} map={run.map} />
        <SurfersHero run={run} persona={persona} skin={skin} />
        <SurfersBossChaser run={run} />
      </Canvas>
    </div>
  );
}
