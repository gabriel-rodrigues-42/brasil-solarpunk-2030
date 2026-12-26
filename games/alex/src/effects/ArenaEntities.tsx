import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { Foe } from '../actors';
import { colors, hubs, type Game } from '../engine';
import {
  BOSS_PLAY_SCALE,
  MINION_PLAY_SCALE,
  clamp,
  createBeaconLabelTexture,
  getSharedGeometries,
  getSoftShadowTexture,
} from './shared';

const MAX_COINS = 16;
const MAX_SHOTS = 48;

const _dummy = new T.Object3D();
const _zeroMat = new T.Matrix4().makeScale(0, 0, 0);
const _color = new T.Color();
const _white = new T.Color('#ffffff');
const _amber = new T.Color('#ffae00');
const _crimson = new T.Color('#ff1c35');
const _hpGood = new T.Color('#ff7357');
const _hpLow = new T.Color('#ff2e4c');

const HUB_COLORS = ['#ffd44e', '#ff997e', '#65deff', '#87f7c4', '#fff4cf'] as const;

// ---------------------------------------------------------------------------
// Player Aura, Dynamic Shadow, Cool Melee Sweep, Wise Reflect Dome, Invuln
// ---------------------------------------------------------------------------
export const PlayerAura = memo(function PlayerAura({ game: g }: { game: Game }) {
  const geoms = getSharedGeometries();
  const shadowTex = useMemo(() => getSoftShadowTexture(), []);
  const rootRef = useRef<T.Group>(null!);
  const shadowRef = useRef<T.Mesh>(null!);
  const roleRingRef = useRef<T.Mesh>(null!);
  const roleMatRef = useRef<T.MeshBasicMaterial>(null!);
  const arrowRef = useRef<T.Mesh>(null!);
  const arrowMatRef = useRef<T.MeshBasicMaterial>(null!);
  const ultRingRef = useRef<T.Mesh>(null!);
  const ultMatRef = useRef<T.MeshBasicMaterial>(null!);
  const meleeRef = useRef<T.Mesh>(null!);
  const meleeMatRef = useRef<T.MeshBasicMaterial>(null!);
  const barrierRef = useRef<T.Group>(null!);
  const barrierDomeMatRef = useRef<T.MeshStandardMaterial>(null!);
  const barrierRingMatRef = useRef<T.MeshBasicMaterial>(null!);
  const hurtRingRef = useRef<T.Mesh>(null!);
  const hurtMatRef = useRef<T.MeshBasicMaterial>(null!);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const roleHex = colors[g.role];

    rootRef.current.position.set(g.pos.x, 0, g.pos.z);

    // Shadow shrinks softly when Alex leaps into the air
    const jumpArc = Math.sin(g.dash * Math.PI);
    const shScale = 1.9 * (1 - jumpArc * 0.34);
    shadowRef.current.scale.set(shScale, shScale, 1);

    // Role ground ring & facing chevron
    const ringPulse = 1.06 + Math.sin(t * 4.5) * 0.03;
    roleRingRef.current.scale.set(ringPulse, ringPulse, 1);
    roleMatRef.current.color.set(roleHex);

    arrowRef.current.position.set(Math.sin(g.yaw) * 1.24, 0.112, Math.cos(g.yaw) * 1.24);
    arrowRef.current.rotation.set(0, g.yaw, 0);
    arrowMatRef.current.color.set(roleHex);

    // Ultimate ready golden halo (or Troca Esperta swap bonus glow)
    const ultReady = g.chapter > 0 && g.charge >= 100;
    const swapReady = g.swapBonus > 0 && g.enemies.length > 0;
    ultRingRef.current.visible = ultReady || swapReady;
    if (ultReady || swapReady) {
      const uScale = (ultReady ? 1.38 : 1.24) + Math.sin(t * (ultReady ? 7.5 : 11)) * 0.1;
      ultRingRef.current.scale.set(uScale, uScale, 1);
      ultMatRef.current.color.set(ultReady ? '#ffe45e' : '#87f7c4');
      ultMatRef.current.opacity = 0.52 + 0.32 * Math.sin(t * 8);
    }

    // Cool 3-hit directional elastic yarn-arc slash (alternates sweep & bursts bigger/coral on Whip!)
    const showMelee = g.attack > 0.06 && g.role === 0;
    meleeRef.current.visible = showMelee;
    if (showMelee) {
      const prog = 1 - g.attack;
      const isWhip = g.combo === 3;
      const r = (isWhip ? 1.45 : 1.1) + prog * (isWhip ? 2.65 : 2.25);
      const dirSign = g.combo === 2 ? -1 : 1;
      meleeRef.current.scale.set(r * dirSign, 1, r);
      meleeRef.current.rotation.set(0, g.yaw + dirSign * (prog - 0.5) * (isWhip ? 1.25 : 0.9), 0);
      meleeMatRef.current.color.set(isWhip ? '#ff9b54' : '#ffec89');
      meleeMatRef.current.opacity = clamp(g.attack * 1.2, 0, 0.95);
    }

    // Wise reflect barrier dome
    const showBarrier = g.barrier > 0 || g.reflect > 0;
    barrierRef.current.visible = showBarrier;
    if (showBarrier) {
      const isUlt = g.barrier > 0;
      const pulse = 1 + Math.sin(t * 14) * 0.04;
      barrierRef.current.scale.setScalar(pulse);
      barrierRef.current.rotation.y = t * (isUlt ? 2.4 : 5.5);
      barrierDomeMatRef.current.color.set(isUlt ? '#7afcff' : '#b8ffff');
      barrierDomeMatRef.current.opacity = isUlt ? 0.32 + Math.sin(t * 10) * 0.06 : 0.48;
      barrierRingMatRef.current.color.set(isUlt ? '#ffef85' : '#6ef7ff');
    }

    // Invulnerability / hurt pulse ring
    const showHurt = g.inv > 0.1;
    hurtRingRef.current.visible = showHurt;
    if (showHurt) {
      const freshHit = g.inv > 0.85;
      const r = freshHit ? 1.45 + (1.15 - g.inv) * 1.4 : 1.24;
      hurtRingRef.current.scale.set(r, r, 1);
      hurtMatRef.current.opacity = freshHit ? 0.9 : 0.25 + 0.22 * Math.sin(t * 24);
    }
  });

  return (
    <group ref={rootRef} name="PlayerAura">
      <mesh ref={shadowRef} position-y={0.036} rotation-x={-Math.PI / 2} geometry={geoms.plane} dispose={null}>
        <meshBasicMaterial
          color="#ffffff"
          map={shadowTex ?? undefined}
          transparent
          opacity={shadowTex ? 0.9 : 0.24}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={roleRingRef} position-y={0.105} rotation-x={-Math.PI / 2} geometry={geoms.ringThin} dispose={null}>
        <meshBasicMaterial ref={roleMatRef} color={colors[0]} transparent opacity={0.62} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={arrowRef} scale={[0.38, 1, 0.38]} geometry={geoms.arrow} dispose={null}>
        <meshBasicMaterial ref={arrowMatRef} color={colors[0]} toneMapped={false} side={T.DoubleSide} />
      </mesh>
      <mesh
        ref={ultRingRef}
        visible={false}
        position-y={0.092}
        rotation-x={-Math.PI / 2}
        geometry={geoms.ringMedium}
        dispose={null}
      >
        <meshBasicMaterial ref={ultMatRef} color="#ffe45e" transparent opacity={0.7} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh
        ref={meleeRef}
        visible={false}
        position-y={0.68}
        geometry={geoms.slashArc}
        dispose={null}
      >
        <meshBasicMaterial ref={meleeMatRef} color="#ffec89" transparent opacity={0.9} depthWrite={false} toneMapped={false} side={T.DoubleSide} />
      </mesh>
      <group ref={barrierRef} visible={false} position-y={1.18}>
        <mesh scale={[1.65, 1.55, 1.65]} geometry={geoms.icosahedron} dispose={null}>
          <meshStandardMaterial
            ref={barrierDomeMatRef}
            color="#59faff"
            emissive="#22d3ee"
            emissiveIntensity={0.45}
            transparent
            opacity={0.34}
            depthWrite={false}
            roughness={0.2}
          />
        </mesh>
        <mesh position-y={-1.06} rotation-x={-Math.PI / 2} scale={[1.7, 1.7, 1]} geometry={geoms.ringThin} dispose={null}>
          <meshBasicMaterial ref={barrierRingMatRef} color="#6ef7ff" toneMapped={false} />
        </mesh>
      </group>
      <mesh
        ref={hurtRingRef}
        visible={false}
        position-y={0.118}
        rotation-x={-Math.PI / 2}
        geometry={geoms.ringMedium}
        dispose={null}
      >
        <meshBasicMaterial ref={hurtMatRef} color="#ff3b47" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
});

// ---------------------------------------------------------------------------
// Engineer Turret (imperative visibility, aiming head, radial duration ring)
// ---------------------------------------------------------------------------
export const TurretMesh = memo(function TurretMesh({ game: g }: { game: Game }) {
  const geoms = getSharedGeometries();
  const shadowTex = useMemo(() => getSoftShadowTexture(), []);
  const rootRef = useRef<T.Group>(null!);
  const headRef = useRef<T.Group>(null!);
  const gearRef = useRef<T.Mesh>(null!);
  const timerRingRef = useRef<T.Mesh>(null!);

  useFrame(({ clock }) => {
    const active = g.turret > 0;
    rootRef.current.visible = active;
    if (!active) return;

    const t = clock.elapsedTime;
    rootRef.current.position.set(g.device.x, 0, g.device.z);

    const aim = g.auto(g.device);
    headRef.current.rotation.y = aim;
    gearRef.current.rotation.y = t * (g.overdrive > 0 ? 7.5 : 3);

    const ratio = clamp(g.turret / (g.overdrive > 0 ? 6.5 : 4.5), 0.15, 1);
    const ringScale = 0.72 + ratio * 0.45;
    timerRingRef.current.scale.set(ringScale, ringScale, 1);
  });

  return (
    <group ref={rootRef} visible={false} name="EngineerTurret">
      <mesh position-y={0.036} rotation-x={-Math.PI / 2} scale={[1.85, 1.85, 1]} geometry={geoms.plane} dispose={null}>
        <meshBasicMaterial color="#ffffff" map={shadowTex ?? undefined} transparent opacity={shadowTex ? 0.85 : 0.24} depthWrite={false} />
      </mesh>
      <mesh ref={timerRingRef} position-y={0.095} rotation-x={-Math.PI / 2} geometry={geoms.ringThin} dispose={null}>
        <meshBasicMaterial color="#ffcf4d" toneMapped={false} />
      </mesh>
      {/* Crafted wooden/amber base */}
      <mesh position-y={0.44} scale={[0.92, 0.88, 0.92]} geometry={geoms.box} dispose={null}>
        <meshStandardMaterial color="#ec9a24" roughness={0.62} />
      </mesh>
      {/* Spinning brass gear collar */}
      <mesh ref={gearRef} position-y={0.92} rotation-x={Math.PI / 2} scale={[0.42, 0.42, 0.42]} geometry={geoms.torusThin} dispose={null}>
        <meshStandardMaterial color="#ffe066" metalness={0.4} roughness={0.35} />
      </mesh>
      {/* Aiming turret head & barrel */}
      <group ref={headRef} position-y={1.18}>
        <mesh scale={[0.38, 0.36, 0.38]} geometry={geoms.sphereLow} dispose={null}>
          <meshStandardMaterial color="#0e6a73" roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.02, 0.38]} rotation-x={Math.PI / 2} scale={[0.22, 0.56, 0.22]} geometry={geoms.cylinder} dispose={null}>
          <meshStandardMaterial color="#56f7ff" emissive="#0ea5e9" emissiveIntensity={0.5} roughness={0.25} />
        </mesh>
      </group>
    </group>
  );
});

// ---------------------------------------------------------------------------
// Pooled Coins (Yarn Balls) — 3 InstancedMeshes total, zero React rerenders
// ---------------------------------------------------------------------------
export const CoinsPool = memo(function CoinsPool({ game: g }: { game: Game }) {
  const geoms = getSharedGeometries();
  const shadowTex = useMemo(() => getSoftShadowTexture(), []);
  const coreRef = useRef<T.InstancedMesh>(null!);
  const bandARef = useRef<T.InstancedMesh>(null!);
  const bandBRef = useRef<T.InstancedMesh>(null!);
  const shadowRef = useRef<T.InstancedMesh>(null!);

  useLayoutEffect(() => {
    for (const m of [coreRef.current, bandARef.current, bandBRef.current, shadowRef.current]) {
      if (!m) continue;
      for (let i = 0; i < MAX_COINS; i++) m.setMatrixAt(i, _zeroMat);
      m.instanceMatrix.needsUpdate = true;
    }
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const coins = g.coins;
    const count = Math.min(coins.length, MAX_COINS);

    for (let i = 0; i < MAX_COINS; i++) {
      if (i >= count) {
        coreRef.current.setMatrixAt(i, _zeroMat);
        bandARef.current.setMatrixAt(i, _zeroMat);
        bandBRef.current.setMatrixAt(i, _zeroMat);
        shadowRef.current.setMatrixAt(i, _zeroMat);
        continue;
      }
      const c = coins[i];
      const bob = Math.sin(i * 1.4 + t * 4.2) * 0.14;
      const y = 0.68 + bob;
      const pulse = 0.42 + Math.sin(i + t * 6) * 0.025;

      // Core yarn sphere
      _dummy.position.set(c.x, y, c.z);
      _dummy.rotation.set(0.35, i + t * 1.8, 0.45);
      _dummy.scale.setScalar(pulse);
      _dummy.updateMatrix();
      coreRef.current.setMatrixAt(i, _dummy.matrix);

      // Crossed yarn wrap torus 1
      _dummy.rotation.set(0.7 + t * 1.4, i + t * 1.8, 0.25);
      _dummy.scale.setScalar(pulse * 1.03);
      _dummy.updateMatrix();
      bandARef.current.setMatrixAt(i, _dummy.matrix);

      // Crossed yarn wrap torus 2
      _dummy.rotation.set(-0.6 - t * 1.1, i + t * 1.8 + 1.2, 0.9);
      _dummy.scale.setScalar(pulse * 1.03);
      _dummy.updateMatrix();
      bandBRef.current.setMatrixAt(i, _dummy.matrix);

      // Soft ground shadow
      const sh = 1.05 - bob * 0.85;
      _dummy.position.set(c.x, 0.036, c.z);
      _dummy.rotation.set(-Math.PI / 2, 0, 0);
      _dummy.scale.set(sh, sh, 1);
      _dummy.updateMatrix();
      shadowRef.current.setMatrixAt(i, _dummy.matrix);
    }

    coreRef.current.instanceMatrix.needsUpdate = true;
    bandARef.current.instanceMatrix.needsUpdate = true;
    bandBRef.current.instanceMatrix.needsUpdate = true;
    shadowRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="CoinsPool">
      <instancedMesh ref={coreRef} args={[geoms.sphereLow, undefined, MAX_COINS]} frustumCulled={false} dispose={null}>
        <meshStandardMaterial color="#ffbf24" emissive="#c26b06" emissiveIntensity={0.55} roughness={0.42} />
      </instancedMesh>
      <instancedMesh ref={bandARef} args={[geoms.torusThin, undefined, MAX_COINS]} frustumCulled={false} dispose={null}>
        <meshBasicMaterial color="#fff7b8" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bandBRef} args={[geoms.torusThin, undefined, MAX_COINS]} frustumCulled={false} dispose={null}>
        <meshBasicMaterial color="#ffe47a" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={shadowRef} args={[geoms.plane, undefined, MAX_COINS]} frustumCulled={false} dispose={null}>
        <meshBasicMaterial color="#ffffff" map={shadowTex ?? undefined} transparent opacity={shadowTex ? 0.72 : 0.22} depthWrite={false} />
      </instancedMesh>
    </group>
  );
});

// ---------------------------------------------------------------------------
// Pooled Projectiles — 2 InstancedMeshes total, crisp ally vs foe silhouettes
// ---------------------------------------------------------------------------
export const ShotsPool = memo(function ShotsPool({ game: g }: { game: Game }) {
  const geoms = getSharedGeometries();
  const coreRef = useRef<T.InstancedMesh>(null!);
  const haloRef = useRef<T.InstancedMesh>(null!);

  useLayoutEffect(() => {
    for (const m of [coreRef.current, haloRef.current]) {
      if (!m) continue;
      for (let i = 0; i < MAX_SHOTS; i++) {
        m.setMatrixAt(i, _zeroMat);
        m.setColorAt(i, _white);
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const shots = g.shots;
    const count = Math.min(shots.length, MAX_SHOTS);

    for (let i = 0; i < MAX_SHOTS; i++) {
      if (i >= count) {
        coreRef.current.setMatrixAt(i, _zeroMat);
        haloRef.current.setMatrixAt(i, _zeroMat);
        continue;
      }
      const s = shots[i];
      const yaw = Math.atan2(s.dx, s.dz);

      // Bright high-contrast core
      _dummy.position.set(s.x, 0.94, s.z);
      _dummy.rotation.set(0, yaw, 0);
      _dummy.scale.set(s.ally ? 0.24 : 0.27, s.ally ? 0.24 : 0.27, s.ally ? 0.36 : 0.27);
      _dummy.updateMatrix();
      coreRef.current.setMatrixAt(i, _dummy.matrix);
      _color.set(s.ally ? '#e8ffff' : '#fff0c2');
      coreRef.current.setColorAt(i, _color);

      // Rotating outer silhouette shell (spiky crimson for foes, glowing cyan for ally)
      _dummy.position.set(s.x, 0.94, s.z);
      _dummy.rotation.set(t * 7 + i, yaw + t * 5, t * 4);
      _dummy.scale.setScalar(s.ally ? 0.34 : 0.39);
      _dummy.updateMatrix();
      haloRef.current.setMatrixAt(i, _dummy.matrix);
      _color.set(s.ally ? '#38f6ff' : '#ff193c');
      haloRef.current.setColorAt(i, _color);
    }

    coreRef.current.instanceMatrix.needsUpdate = true;
    haloRef.current.instanceMatrix.needsUpdate = true;
    if (count > 0) {
      if (coreRef.current.instanceColor) coreRef.current.instanceColor.needsUpdate = true;
      if (haloRef.current.instanceColor) haloRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group name="ShotsPool">
      <instancedMesh ref={coreRef} args={[geoms.sphereLow, undefined, MAX_SHOTS]} frustumCulled={false} dispose={null}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={haloRef} args={[geoms.octahedron, undefined, MAX_SHOTS]} frustumCulled={false} dispose={null}>
        <meshBasicMaterial transparent opacity={0.62} depthWrite={false} toneMapped={false} />
      </instancedMesh>
    </group>
  );
});

// ---------------------------------------------------------------------------
// Smart Non-Clipping Beacons & Labels (Hubs + Chapter Clue Markers)
// ---------------------------------------------------------------------------
interface BeaconSpec {
  key: string;
  x: number;
  z: number;
  name: string;
  color: string;
  isMarker: boolean;
}

const BeaconItem = memo(function BeaconItem({ spec, game: g }: { spec: BeaconSpec; game: Game }) {
  const geoms = getSharedGeometries();
  const labelSpec = useMemo(() => createBeaconLabelTexture(spec.name, spec.color), [spec.name, spec.color]);

  useEffect(() => () => labelSpec.texture.dispose(), [labelSpec]);

  const ringRef = useRef<T.Mesh>(null!);
  const ringMatRef = useRef<T.MeshBasicMaterial>(null!);
  const pinRef = useRef<T.Group>(null!);
  const spriteRef = useRef<T.Sprite>(null!);
  const spriteMatRef = useRef<T.SpriteMaterial>(null!);

  // Gently nudge edge beacons inward so labels never clip off portrait viewport edges
  const labelOffsetX = spec.x <= -4.2 ? 0.72 : spec.x >= 4.2 ? -0.72 : 0;

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const dist = Math.hypot(g.pos.x - spec.x, g.pos.z - spec.z);
    const locked = spec.isMarker && g.enemies.length > 0;
    const near = dist < 2.05;

    // Detect if Alex is walking right behind or inside this beacon's visual label column
    const dxPlayer = Math.abs(g.pos.x - (spec.x + labelOffsetX));
    const playerBehindLabel = g.pos.z < spec.z + 0.4 && g.pos.z > spec.z - 2.6 && dxPlayer < 1.9;

    // Ground ring pulse
    const ringScale = locked ? 0.96 : near ? 1.24 + Math.sin(t * 7) * 0.08 : 1.12 + Math.sin(t * 3.5) * 0.05;
    ringRef.current.scale.set(ringScale, ringScale, 1);
    ringMatRef.current.opacity = locked ? 0.32 : near ? 0.96 : 0.78;

    // Floating pin chevron bob
    const pinY = locked ? 0.95 : 1.2 + Math.sin(t * 4.2 + spec.x) * 0.14;
    pinRef.current.position.y = pinY;
    pinRef.current.rotation.y = t * (near ? 2.8 : 1.3);
    const pinScale = locked ? 0.68 : near ? 1.15 : 0.95;
    pinRef.current.scale.setScalar(pinScale);

    // Label anti-overlap: tuck/fade during active combat or when covering Alex, lift cleanly when near
    const targetOpacity = locked ? 0.24 : near ? 0.28 : playerBehindLabel ? 0.22 : 0.94;
    const targetY = near ? 3.25 : locked ? 2.15 : 2.65 + Math.sin(t * 3.2 + spec.z) * 0.06;
    const targetScaleMul = locked ? 0.8 : near ? 0.86 : 1;

    const lerpK = Math.min(1, dt * 11);
    spriteMatRef.current.opacity += (targetOpacity - spriteMatRef.current.opacity) * lerpK;
    spriteRef.current.position.y += (targetY - spriteRef.current.position.y) * lerpK;
    const curW = spriteRef.current.scale.x;
    const nextW = curW + (labelSpec.worldWidth * targetScaleMul - curW) * lerpK;
    const curH = spriteRef.current.scale.y;
    const nextH = curH + (labelSpec.worldHeight * targetScaleMul - curH) * lerpK;
    spriteRef.current.scale.set(nextW, nextH, 1);
  });

  return (
    <group position={[spec.x, 0, spec.z]}>
      <mesh ref={ringRef} position-y={0.095} rotation-x={-Math.PI / 2} geometry={geoms.ringThin} dispose={null}>
        <meshBasicMaterial ref={ringMatRef} color={spec.color} transparent opacity={0.8} depthWrite={false} toneMapped={false} />
      </mesh>
      <group ref={pinRef} position-y={1.2}>
        <mesh rotation-x={Math.PI} scale={[0.56, 0.56, 0.56]} geometry={geoms.cone} dispose={null}>
          <meshStandardMaterial color={spec.color} emissive={spec.color} emissiveIntensity={0.55} roughness={0.35} />
        </mesh>
        <mesh position-y={0.34} scale={[0.18, 0.18, 0.18]} geometry={geoms.octahedron} dispose={null}>
          <meshBasicMaterial color="#fff9dc" toneMapped={false} />
        </mesh>
      </group>
      <sprite
        ref={spriteRef}
        position={[labelOffsetX, 2.65, 0]}
        scale={[labelSpec.worldWidth, labelSpec.worldHeight, 1]}
        renderOrder={6}
      >
        <spriteMaterial
          ref={spriteMatRef}
          map={labelSpec.texture}
          transparent
          opacity={0.94}
          depthTest
          depthWrite={false}
          toneMapped={false}
        />
      </sprite>
    </group>
  );
});

function buildBeaconSpecs(g: Game): { sig: string; specs: BeaconSpec[] } {
  let sig = `${g.chapter}|${g.arcade ? 1 : 0}|${g.stage}|`;
  for (let i = 0; i < g.markers.length; i++) {
    sig += `${g.markers[i].x},${g.markers[i].z},${g.found[i] ? 1 : 0};`;
  }
  const specs: BeaconSpec[] = [];
  if (!g.chapter && !g.arcade) {
    hubs.forEach((h, i) => {
      specs.push({
        key: `hub-${i}`,
        x: h.x,
        z: h.z,
        name: h.name,
        color: HUB_COLORS[i],
        isMarker: false,
      });
    });
  }
  g.markers.forEach((m, i) => {
    if (!g.found[i]) {
      specs.push({
        key: `m-${g.chapter}-${g.stage}-${i}`,
        x: m.x,
        z: m.z,
        name: m.label,
        color: colors[m.role],
        isMarker: true,
      });
    }
  });
  return { sig, specs };
}

export const BeaconsLayer = memo(function BeaconsLayer({ game: g }: { game: Game }) {
  const initial = useMemo(() => buildBeaconSpecs(g), [g]);
  const [specs, setSpecs] = useState<BeaconSpec[]>(initial.specs);
  const sigRef = useRef(initial.sig);

  useFrame(() => {
    let sig = `${g.chapter}|${g.arcade ? 1 : 0}|${g.stage}|`;
    for (let i = 0; i < g.markers.length; i++) {
      sig += `${g.markers[i].x},${g.markers[i].z},${g.found[i] ? 1 : 0};`;
    }
    if (sig === sigRef.current) return;
    const built = buildBeaconSpecs(g);
    sigRef.current = built.sig;
    setSpecs(built.specs);
  });

  return (
    <group name="BeaconsLayer">
      {specs.map((spec) => (
        <BeaconItem key={spec.key} spec={spec} game={g} />
      ))}
    </group>
  );
});

// ---------------------------------------------------------------------------
// Enemy Unit & Layer — 60fps imperative motion, windup telegraphs & HP bars
// ---------------------------------------------------------------------------
interface EnemyDescriptor {
  key: string;
  handle: number;
  kind: 'paper' | 'stamp' | 'bot' | 'boss';
  chapter: number;
  maxHp: number;
}

const HP_BAR_W = 1.32;
const HP_BAR_H = 0.2;

const EnemyUnit = memo(function EnemyUnit({ desc, game: g }: { desc: EnemyDescriptor; game: Game }) {
  const geoms = getSharedGeometries();
  const shadowTex = useMemo(() => getSoftShadowTexture(), []);
  const isBoss = desc.kind === 'boss';
  const isShooter = desc.kind === 'bot' || isBoss;
  const baseScale = isBoss ? BOSS_PLAY_SCALE : MINION_PLAY_SCALE;

  // Only re-render Foe child when discrete hurt/windup booleans actually flip!
  const [rigFlags, setRigFlags] = useState({ hurt: false, windup: false });
  const flagsRef = useRef(rigFlags);

  const rootRef = useRef<T.Group>(null!);
  const modelWrapRef = useRef<T.Group>(null!);
  const windGroupRef = useRef<T.Group>(null!);
  const windRingMatRef = useRef<T.MeshBasicMaterial>(null!);
  const windFillRef = useRef<T.Mesh>(null!);
  const windFillMatRef = useRef<T.MeshBasicMaterial>(null!);
  const lungeLaneRef = useRef<T.Group>(null!);
  const lungeStripRef = useRef<T.Mesh>(null!);
  const lungeTipRef = useRef<T.Mesh>(null!);
  const lungeMatRef = useRef<T.MeshBasicMaterial>(null!);
  const alertRef = useRef<T.Group>(null!);
  const fakeShieldRef = useRef<T.Mesh>(null!);

  const hpGroupRef = useRef<T.Group>(null);
  const hpFillRef = useRef<T.Mesh>(null);
  const hpFillMatRef = useRef<T.MeshBasicMaterial>(null);
  const hpGhostRef = useRef<T.Mesh>(null);
  const ghostRatioRef = useRef(1);

  const initialPos = useMemo(() => {
    const e = g.enemies.find((it) => it.body.handle === desc.handle);
    return e ? ([e.x, 0, e.z] as [number, number, number]) : ([0, 0, 0] as [number, number, number]);
  }, [g, desc.handle]);

  useFrame(({ camera, clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const e = g.enemies.find((it) => it.body.handle === desc.handle);
    if (!e) {
      rootRef.current.visible = false;
      return;
    }
    rootRef.current.visible = true;
    rootRef.current.position.set(e.x, 0, e.z);

    // Sync discrete hurt/windup flags to Foe rig without per-frame React rerenders
    const isRushingWindup = e.rushWindup > 0;
    const nextHurt = e.hurt > 0 || e.stun > 0;
    const nextWindup = (e.cool < 0.55 && e.cool > -0.05) || isRushingWindup;
    if (flagsRef.current.hurt !== nextHurt || flagsRef.current.windup !== nextWindup) {
      flagsRef.current = { hurt: nextHurt, windup: nextWindup };
      setRigFlags(flagsRef.current);
    }

    // Smooth orientation + impactful hit squash + windup crouch/tension + stun wobble
    modelWrapRef.current.rotation.y = e.angle;
    const windProg = isRushingWindup
      ? clamp(1 - e.rushWindup / 0.72, 0, 1)
      : nextWindup
        ? clamp(1 - Math.max(0, e.cool) / 0.55, 0, 1)
        : 0;
    const hurtSquash = e.hurt > 0 ? clamp(e.hurt / 0.2, 0, 1) : 0;
    const stunWobble = e.stun > 0 ? Math.sin(t * 28) * 0.14 : 0;
    const sx = baseScale * (1 + hurtSquash * 0.22 + windProg * 0.14);
    const sy = baseScale * (1 - hurtSquash * 0.2 - windProg * 0.16);
    const sz = baseScale * (1 + hurtSquash * 0.22 + windProg * 0.14);
    modelWrapRef.current.scale.set(sx, sy, sz);
    modelWrapRef.current.rotation.z = stunWobble;
    modelWrapRef.current.position.x = hurtSquash > 0 ? Math.sin(t * 70) * 0.09 * hurtSquash : 0;

    // Progressive Windup Telegraph!
    const showTelegraph = (e.cool < 0.55 && e.cool > -0.18) || isRushingWindup;
    windGroupRef.current.visible = showTelegraph;
    if (showTelegraph) {
      const p = isRushingWindup ? clamp(1 - e.rushWindup / 0.72, 0, 1) : clamp(1 - Math.max(0, e.cool) / 0.55, 0, 1);
      const radius = isBoss ? 2.1 : 1.45;
      windGroupRef.current.scale.set(radius, 1, radius);
      _color.copy(_amber).lerp(_crimson, p);
      windRingMatRef.current.color.copy(_color);
      windRingMatRef.current.opacity = 0.55 + p * 0.45;

      // Inner expanding danger fill disc
      const fillScale = Math.max(0.08, p);
      windFillRef.current.scale.set(fillScale, fillScale, 1);
      windFillMatRef.current.color.copy(_color);
      windFillMatRef.current.opacity = 0.18 + p * 0.34;
    }

    // Directional charge lane / aim sightline (extra long crimson lane for Boss Rush attack!)
    const showLane = (e.cool < 0.55 && e.cool > -0.15) || isRushingWindup;
    lungeLaneRef.current.visible = showLane;
    if (showLane) {
      const p = isRushingWindup ? clamp(1 - e.rushWindup / 0.72, 0, 1) : clamp(1 - Math.max(0, e.cool) / 0.55, 0, 1);
      lungeLaneRef.current.rotation.y = e.angle;
      const maxLen = isRushingWindup ? 6.2 : isShooter ? (isBoss ? 3.8 : 3.2) : e.kind === 'stamp' ? 3.5 : 2.6;
      const curLen = maxLen * (0.45 + 0.55 * p);
      const laneW = isRushingWindup ? 1.55 : isShooter ? 0.52 : 0.96;
      lungeStripRef.current.position.set(0, 0, curLen * 0.5);
      lungeStripRef.current.scale.set(laneW, curLen, 1);
      lungeTipRef.current.position.set(0, 0.005, curLen + 0.28);
      lungeTipRef.current.scale.set(laneW * 1.2, 1, 0.65);
      _color.copy(isRushingWindup ? _crimson : _amber).lerp(_crimson, p);
      lungeMatRef.current.color.copy(_color);
      lungeMatRef.current.opacity = (isRushingWindup ? 0.56 : isShooter ? 0.32 : 0.46) + p * 0.38;
    }

    // Overhead "!" warning spark during windup
    alertRef.current.visible = nextWindup;
    if (nextWindup) {
      const bob = Math.sin(t * 24) * 0.08;
      alertRef.current.position.y = (isBoss ? 3.7 : 2.75) + bob;
      alertRef.current.quaternion.copy(camera.quaternion);
      const s = 0.85 + windProg * 0.45;
      alertRef.current.scale.setScalar(s);
    }

    // Fake-News shield dome
    if (fakeShieldRef.current) {
      const hasShield = e.shield > 0;
      fakeShieldRef.current.visible = hasShield;
      if (hasShield) {
        const s = (isBoss ? 2.15 : 1.28) + Math.sin(t * 8) * 0.06;
        fakeShieldRef.current.scale.setScalar(s);
        fakeShieldRef.current.rotation.y = t * 1.8;
        fakeShieldRef.current.rotation.x = Math.sin(t * 1.4) * 0.2;
      }
    }

    // Billboarded left-anchored segmented HP bar (for non-boss foes)
    if (!isBoss && hpGroupRef.current && hpFillRef.current && hpFillMatRef.current && hpGhostRef.current) {
      hpGroupRef.current.quaternion.copy(camera.quaternion);
      const ratio = clamp(e.hp / Math.max(1, e.max), 0, 1);
      ghostRatioRef.current += (ratio - ghostRatioRef.current) * Math.min(1, dt * 6.5);
      const ghost = Math.max(ratio, ghostRatioRef.current);

      const innerW = HP_BAR_W - 0.1;
      hpFillRef.current.scale.set(Math.max(0.0001, innerW * ratio), HP_BAR_H - 0.06, 1);
      hpFillRef.current.position.x = -innerW * 0.5 * (1 - ratio);

      hpGhostRef.current.scale.set(Math.max(0.0001, innerW * ghost), HP_BAR_H - 0.06, 1);
      hpGhostRef.current.position.x = -innerW * 0.5 * (1 - ghost);

      if (e.hurt > 0) {
        hpFillMatRef.current.color.copy(_white);
      } else {
        hpFillMatRef.current.color.copy(ratio <= 0.36 ? _hpLow : _hpGood);
      }
    }
  });

  // Segment divider X positions for discrete HP pips (3 or 4 segments)
  const dividers = useMemo(() => {
    if (isBoss || desc.maxHp <= 1) return [];
    const innerW = HP_BAR_W - 0.1;
    const xs: number[] = [];
    for (let i = 1; i < desc.maxHp; i++) {
      xs.push(-innerW / 2 + (innerW * i) / desc.maxHp);
    }
    return xs;
  }, [isBoss, desc.maxHp]);

  return (
    <group ref={rootRef} position={initialPos}>
      {/* Soft radial contact shadow */}
      <mesh
        position-y={0.036}
        rotation-x={-Math.PI / 2}
        scale={[isBoss ? 3.85 : 1.95, isBoss ? 3.85 : 1.95, 1]}
        geometry={geoms.plane}
        dispose={null}
      >
        <meshBasicMaterial color="#ffffff" map={shadowTex ?? undefined} transparent opacity={shadowTex ? 0.92 : 0.28} depthWrite={false} />
      </mesh>

      {/* Progressive windup ground ring + inner fill */}
      <group ref={windGroupRef} visible={false}>
        <mesh position-y={0.088} rotation-x={-Math.PI / 2} geometry={geoms.ringThin} dispose={null}>
          <meshBasicMaterial ref={windRingMatRef} color="#ffae00" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={windFillRef} position-y={0.082} rotation-x={-Math.PI / 2} geometry={geoms.circle} dispose={null}>
          <meshBasicMaterial ref={windFillMatRef} color="#ff3434" transparent opacity={0.32} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>

      {/* Directional melee lunge / ranged sightline indicator */}
      <group ref={lungeLaneRef} visible={false} position-y={0.086}>
        <mesh ref={lungeStripRef} rotation-x={-Math.PI / 2} geometry={geoms.plane} dispose={null}>
          <meshBasicMaterial ref={lungeMatRef} color="#ff3434" transparent opacity={0.45} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={lungeTipRef} geometry={geoms.arrow} dispose={null}>
          <meshBasicMaterial color="#ffe45e" transparent opacity={0.85} depthWrite={false} toneMapped={false} side={T.DoubleSide} />
        </mesh>
      </group>

      {/* Scaled Foe 3D rig */}
      <group ref={modelWrapRef} scale={baseScale}>
        <Foe chapter={desc.chapter} kind={desc.kind} hurt={rigFlags.hurt} windup={rigFlags.windup} />
      </group>

      {/* Shimmering Fake-News shield dome */}
      <mesh
        ref={fakeShieldRef}
        visible={false}
        position-y={isBoss ? 1.7 : 1.05}
        geometry={geoms.icosahedron}
        dispose={null}
      >
        <meshStandardMaterial
          color="#ff56c8"
          emissive="#c026d3"
          emissiveIntensity={0.55}
          transparent
          opacity={0.32}
          depthWrite={false}
          roughness={0.2}
        />
      </mesh>

      {/* Windup overhead exclamation spark */}
      <group ref={alertRef} visible={false} position-y={2.75}>
        <mesh position-y={0.14} scale={[0.11, 0.34, 0.05]} geometry={geoms.box} dispose={null}>
          <meshBasicMaterial color="#ffdf4d" toneMapped={false} />
        </mesh>
        <mesh position-y={-0.14} scale={[0.12, 0.12, 0.05]} geometry={geoms.box} dispose={null}>
          <meshBasicMaterial color="#ff2e4c" toneMapped={false} />
        </mesh>
      </group>

      {/* Billboarded left-anchored segmented HP bar */}
      {!isBoss && (
        <group ref={hpGroupRef} position-y={2.35} renderOrder={7}>
          {/* Outer cream rim */}
          <mesh position-z={-0.01} scale={[HP_BAR_W + 0.07, HP_BAR_H + 0.06, 1]} geometry={geoms.plane} dispose={null}>
            <meshBasicMaterial color="#fff6db" transparent opacity={0.92} depthWrite={false} toneMapped={false} />
          </mesh>
          {/* Dark plum trough */}
          <mesh position-z={0} scale={[HP_BAR_W, HP_BAR_H, 1]} geometry={geoms.plane} dispose={null}>
            <meshBasicMaterial color="#2a1426" depthWrite={false} toneMapped={false} />
          </mesh>
          {/* Delayed damage trail bar */}
          <mesh ref={hpGhostRef} position-z={0.006} geometry={geoms.plane} dispose={null}>
            <meshBasicMaterial color="#ffe57f" depthWrite={false} toneMapped={false} />
          </mesh>
          {/* Active HP bar */}
          <mesh ref={hpFillRef} position-z={0.012} geometry={geoms.plane} dispose={null}>
            <meshBasicMaterial ref={hpFillMatRef} color="#ff7357" depthWrite={false} toneMapped={false} />
          </mesh>
          {/* Segment notches */}
          {dividers.map((x, idx) => (
            <mesh key={idx} position={[x, 0, 0.018]} scale={[0.032, HP_BAR_H - 0.04, 1]} geometry={geoms.plane} dispose={null}>
              <meshBasicMaterial color="#2a1426" depthWrite={false} toneMapped={false} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
});

const worldIds = new WeakMap<object, number>();
let nextWorldId = 1;
function getWorldId(world: object | undefined): number {
  if (!world) return 0;
  let id = worldIds.get(world);
  if (!id) {
    id = nextWorldId++;
    worldIds.set(world, id);
  }
  return id;
}

function buildEnemyList(g: Game): { sig: string; list: EnemyDescriptor[] } {
  const wid = getWorldId(g.world);
  let sig = `${wid}|${g.chapter}|${g.stage}|`;
  for (let i = 0; i < g.enemies.length; i++) {
    const e = g.enemies[i];
    sig += `${e.body.handle}:${e.kind},`;
  }
  const list: EnemyDescriptor[] = g.enemies.map((e) => ({
    key: `${wid}-${e.body.handle}`,
    handle: e.body.handle,
    kind: e.kind,
    chapter: g.chapter,
    maxHp: e.max,
  }));
  return { sig, list };
}

export const EnemyLayer = memo(function EnemyLayer({ game: g }: { game: Game }) {
  const initial = useMemo(() => buildEnemyList(g), [g]);
  const [list, setList] = useState<EnemyDescriptor[]>(initial.list);
  const sigRef = useRef(initial.sig);

  useFrame(() => {
    const wid = getWorldId(g.world);
    let sig = `${wid}|${g.chapter}|${g.stage}|`;
    for (let i = 0; i < g.enemies.length; i++) {
      const e = g.enemies[i];
      sig += `${e.body.handle}:${e.kind},`;
    }
    if (sig === sigRef.current) return;
    const built = buildEnemyList(g);
    sigRef.current = built.sig;
    setList(built.list);
  });

  return (
    <group name="EnemyLayer">
      {list.map((desc) => (
        <EnemyUnit key={desc.key} desc={desc} game={g} />
      ))}
    </group>
  );
});
