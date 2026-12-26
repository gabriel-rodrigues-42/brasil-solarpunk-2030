import { memo, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import type { Game } from '../engine';
import type { ArenaProp, PropVisual } from '../props';
import { getSharedGeometries, getSoftShadowTexture } from './shared';
import { getTexture } from '../world/textures';

const PropVisualMesh = memo(function PropVisualMesh({ kind, breakable }: { kind: PropVisual; breakable: boolean }) {
  const geoms = getSharedGeometries();
  const brickTex = useMemo(() => getTexture('brickFacade', 1, 1), []);
  const woodTex = useMemo(() => getTexture('woodPlank', 1, 1), []);
  const stuccoTex = useMemo(() => getTexture('stuccoWall', 1, 1), []);
  switch (kind) {
    case 'brick':
      return (
        <group>
          <mesh position={[-0.22, 0.25, 0]} scale={[0.56, 0.5, 0.72]} geometry={geoms.box} castShadow receiveShadow dispose={null}>
            <meshStandardMaterial color="#e0744e" map={brickTex ?? undefined} roughness={0.8} />
          </mesh>
          <mesh position={[0.25, 0.38, -0.05]} scale={[0.52, 0.76, 0.68]} geometry={geoms.box} castShadow receiveShadow dispose={null}>
            <meshStandardMaterial color="#cf6340" map={brickTex ?? undefined} roughness={0.8} />
          </mesh>
          <mesh position={[0.02, 0.94, 0.04]} scale={[0.36, 0.55, 0.36]} geometry={geoms.cone} castShadow dispose={null}>
            <meshStandardMaterial color="#f97316" roughness={0.42} metalness={0.05} />
          </mesh>
        </group>
      );
    case 'fileStack':
      return (
        <group>
          <mesh position={[0, 0.24, 0]} scale={[0.92, 0.44, 0.78]} geometry={geoms.box} dispose={null}>
            <meshStandardMaterial color="#f3e6c8" roughness={0.85} />
          </mesh>
          <mesh position={[0.04, 0.64, -0.02]} rotation-y={0.14} scale={[0.82, 0.38, 0.72]} geometry={geoms.box} dispose={null}>
            <meshStandardMaterial color="#ebd7b2" roughness={0.85} />
          </mesh>
          <mesh position={[-0.03, 0.98, 0.03]} rotation-y={-0.12} scale={[0.74, 0.3, 0.66]} geometry={geoms.box} dispose={null}>
            <meshStandardMaterial color="#fff3d9" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.62, 0]} scale={[0.96, 0.08, 0.14]} geometry={geoms.box} dispose={null}>
            <meshStandardMaterial color="#c93545" roughness={0.5} />
          </mesh>
        </group>
      );
    case 'sandbag':
      return (
        <group>
          <mesh position={[-0.24, 0.24, 0.12]} scale={[0.52, 0.26, 0.32]} geometry={geoms.sphereLow} dispose={null}>
            <meshStandardMaterial color="#d4b98c" roughness={0.94} />
          </mesh>
          <mesh position={[0.24, 0.24, -0.1]} scale={[0.52, 0.26, 0.32]} geometry={geoms.sphereLow} dispose={null}>
            <meshStandardMaterial color="#c7aa7c" roughness={0.94} />
          </mesh>
          <mesh position={[0, 0.56, 0]} scale={[0.58, 0.28, 0.34]} geometry={geoms.sphereLow} dispose={null}>
            <meshStandardMaterial color="#dfc69b" roughness={0.94} />
          </mesh>
        </group>
      );
    case 'tripod':
      return (
        <group>
          <mesh position={[0, 0.55, 0]} scale={[0.14, 1.1, 0.14]} geometry={geoms.cylinder} dispose={null}>
            <meshStandardMaterial color="#27364a" roughness={0.4} metalness={0.5} />
          </mesh>
          <mesh position={[0, 1.28, 0]} scale={[0.48, 0.48, 0.48]} geometry={geoms.torusThin} dispose={null}>
            <meshStandardMaterial color="#ff56b2" emissive="#ec4899" emissiveIntensity={0.6} roughness={0.25} />
          </mesh>
        </group>
      );
    case 'pallet':
      return (
        <group>
          <mesh position={[0, 0.22, 0]} scale={[1.05, 0.44, 0.92]} geometry={geoms.box} castShadow receiveShadow dispose={null}>
            <meshStandardMaterial color="#c48a54" map={woodTex ?? undefined} roughness={0.76} />
          </mesh>
          <mesh position={[-0.22, 0.72, 0]} scale={[0.38, 0.58, 0.38]} geometry={geoms.cylinder} castShadow dispose={null}>
            <meshStandardMaterial color="#ea580c" roughness={0.38} metalness={0.18} />
          </mesh>
          <mesh position={[0.26, 0.66, 0.08]} scale={[0.42, 0.46, 0.42]} geometry={geoms.box} castShadow dispose={null}>
            <meshStandardMaterial color="#fbbf24" map={woodTex ?? undefined} roughness={0.62} />
          </mesh>
        </group>
      );
    case 'pillar':
      return (
        <group>
          <mesh position={[0, 0.14, 0]} scale={[0.96, 0.28, 0.96]} geometry={geoms.box} castShadow receiveShadow dispose={null}>
            <meshStandardMaterial color="#ede9df" map={stuccoTex ?? undefined} roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.74, 0]} scale={[0.62, 1.0, 0.62]} geometry={geoms.cylinder} castShadow receiveShadow dispose={null}>
            <meshStandardMaterial color="#f8f6ef" map={stuccoTex ?? undefined} roughness={0.44} />
          </mesh>
          <mesh position={[0, 1.28, 0]} scale={[0.84, 0.16, 0.84]} geometry={geoms.box} castShadow dispose={null}>
            <meshStandardMaterial color="#eab308" metalness={0.52} roughness={0.3} />
          </mesh>
        </group>
      );
    default: {
      // Breakable themed crates/coolers/boxes with beveled wood/stucco PBR texture & bright golden stripe
      const bodyColor =
        kind === 'cooler'
          ? '#22a6f2'
          : kind === 'merchBox'
            ? '#f472b6'
            : kind === 'stampBox'
              ? '#dca262'
              : kind === 'coffeeCrate'
                ? '#965d3b'
                : kind === 'dossierBox'
                  ? '#eab308'
                  : '#d49046';
      const trimColor = breakable ? '#ffe45e' : '#fff4d6';
      const tex = kind === 'cooler' || kind === 'merchBox' ? stuccoTex : woodTex;
      return (
        <group>
          <mesh position={[0, 0.42, 0]} scale={[0.82, 0.8, 0.82]} geometry={geoms.box} castShadow receiveShadow dispose={null}>
            <meshStandardMaterial color={bodyColor} map={tex ?? undefined} roughness={kind === 'cooler' ? 0.35 : 0.66} />
          </mesh>
          <mesh position={[0, 0.44, 0]} scale={[0.88, 0.16, 0.88]} geometry={geoms.box} castShadow dispose={null}>
            <meshStandardMaterial color={trimColor} emissive="#d97706" emissiveIntensity={0.25} roughness={0.38} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0.86, 0]} scale={[0.24, 0.24, 0.24]} geometry={geoms.octahedron} dispose={null}>
            <meshBasicMaterial color="#fff8d6" toneMapped={false} />
          </mesh>
        </group>
      );
    }
  }
});

const PropUnit = memo(function PropUnit({ spec, game: g }: { spec: ArenaProp; game: Game }) {
  const geoms = getSharedGeometries();
  const shadowTex = useMemo(() => getSoftShadowTexture(), []);
  const rootRef = useRef<T.Group>(null!);
  const bodyRef = useRef<T.Group>(null!);
  const ringRef = useRef<T.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const live = g.props.find((p) => p.id === spec.id);
    if (!live) {
      rootRef.current.visible = false;
      return;
    }
    rootRef.current.visible = true;
    const wobble = live.hurt > 0 ? Math.sin(t * 75) * 0.11 * (live.hurt / 0.2) : 0;
    const squash = live.hurt > 0 ? 1 - (live.hurt / 0.2) * 0.16 : 1;
    bodyRef.current.position.x = wobble;
    bodyRef.current.scale.set(1 + (1 - squash) * 0.5, squash, 1 + (1 - squash) * 0.5);
    if (ringRef.current) {
      const s = spec.radius * (1.06 + Math.sin(t * 4.5 + spec.id) * 0.05);
      ringRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group ref={rootRef} position={[spec.x, 0, spec.z]}>
      <mesh
        position-y={0.036}
        rotation-x={-Math.PI / 2}
        scale={[spec.radius * 2.35, spec.radius * 2.35, 1]}
        geometry={geoms.plane}
        dispose={null}
      >
        <meshBasicMaterial color="#ffffff" map={shadowTex ?? undefined} transparent opacity={shadowTex ? 0.86 : 0.26} depthWrite={false} />
      </mesh>
      {spec.breakable && (
        <mesh ref={ringRef} position-y={0.08} rotation-x={-Math.PI / 2} geometry={geoms.ringThin} dispose={null}>
          <meshBasicMaterial color="#ffdf6b" transparent opacity={0.42} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
      <group ref={bodyRef}>
        <PropVisualMesh kind={spec.kind} breakable={spec.breakable} />
      </group>
    </group>
  );
});

const HeartsLayer = memo(function HeartsLayer({ game: g }: { game: Game }) {
  const geoms = getSharedGeometries();
  const [count, setCount] = useState(0);
  const refs = useRef<Array<T.Group | null>>([]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (g.hearts.length !== count) setCount(g.hearts.length);
    for (let i = 0; i < g.hearts.length; i++) {
      const grp = refs.current[i];
      if (!grp) continue;
      const h = g.hearts[i];
      grp.position.set(h.x, 0.72 + Math.sin(t * 5 + i) * 0.14, h.z);
      grp.rotation.y = t * 2.4 + i;
    }
  });

  return (
    <group name="HeartsLayer">
      {Array.from({ length: count }, (_, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <mesh position={[-0.14, 0.1, 0]} scale={[0.24, 0.24, 0.2]} geometry={geoms.sphereLow} dispose={null}>
            <meshStandardMaterial color="#ff5c8a" emissive="#be123c" emissiveIntensity={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0.14, 0.1, 0]} scale={[0.24, 0.24, 0.2]} geometry={geoms.sphereLow} dispose={null}>
            <meshStandardMaterial color="#ff5c8a" emissive="#be123c" emissiveIntensity={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.1, 0]} rotation-x={Math.PI} scale={[0.38, 0.36, 0.24]} geometry={geoms.cone} dispose={null}>
            <meshStandardMaterial color="#ff5c8a" emissive="#be123c" emissiveIntensity={0.5} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
});

export const ArenaPropsLayer = memo(function ArenaPropsLayer({ game: g }: { game: Game }) {
  const initialSig = useMemo(() => g.props.map((p) => p.id).join(','), [g]);
  const [specs, setSpecs] = useState<ArenaProp[]>(() => g.props.slice());
  const sigRef = useRef(initialSig);

  useFrame(() => {
    const sig = g.props.map((p) => p.id).join(',');
    if (sig === sigRef.current) return;
    sigRef.current = sig;
    setSpecs(g.props.slice());
  });

  return (
    <group name="ArenaPropsLayer">
      {specs.map((spec) => (
        <PropUnit key={spec.id} spec={spec} game={g} />
      ))}
      <HeartsLayer game={g} />
    </group>
  );
});
