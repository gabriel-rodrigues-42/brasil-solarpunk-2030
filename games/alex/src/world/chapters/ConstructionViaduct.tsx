import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getArchitecturalMaterial, getTextileMaterial } from '../materials';
import {
  DioramaBase,
  InstancedBoxes,
  InstancedCones,
  InstancedCylinders,
  InstancedSpheres,
} from '../primitives';
import { getTexture } from '../textures';
import type { ChapterSceneProps, InstanceItem } from '../types';

const ConstructionViaductStatic: React.FC = React.memo(() => {
  const floorTex = useMemo(() => getTexture('dirtConcrete', 4, 3), []);

  const concreteMat = useMemo(
    () => getArchitecturalMaterial('obra:concrete', { color: '#b4bcc6', texture: 'stuccoWall', repeatX: 2, repeatY: 1, roughness: 0.82 }),
    [],
  );
  const darkConcreteMat = useMemo(
    () => getArchitecturalMaterial('obra:darkConcrete', { color: '#8f98a6', texture: 'stuccoWall', repeatX: 2, repeatY: 1, roughness: 0.84 }),
    [],
  );
  const yellowMat = useMemo(
    () => getTextileMaterial('obra:yellow', { color: '#f0b81c', roughness: 0.45, metalness: 0.22, bump: 'linen' }),
    [],
  );
  const orangeMat = useMemo(
    () => getTextileMaterial('obra:orange', { color: '#f97316', roughness: 0.48, metalness: 0.14, bump: 'linen' }),
    [],
  );
  const zincMat = useMemo(
    () => getTextileMaterial('obra:zinc', { color: '#dbe4ee', roughness: 0.3, metalness: 0.72, bump: 'none' }),
    [],
  );
  const shackWoodMat = useMemo(
    () => getArchitecturalMaterial('obra:shackWood', { color: '#ba7848', texture: 'woodPlank', repeatX: 2, repeatY: 1, roughness: 0.76 }),
    [],
  );

  // Batched boxes: bricks (tijolo baiano), crane lattice segments, rebar stubs, sawhorse stripes, wooden planks
  const batchedBoxes = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];

    // 1) Neat pallet of Brazilian tijolo baiano (hollow terracotta clay bricks) on West side
    for (let layer = 0; layer < 4; layer++) {
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          items.push({
            position: [-9.85 + col * 0.42, 0.14 + layer * 0.24, 0.8 + row * 0.34],
            scale: [0.36, 0.2, 0.28],
            color: (layer + col) % 2 === 0 ? '#c85a32' : '#b84e2a',
          });
        }
      }
    }

    // 2) Tower crane vertical lattice mast struts at NW (-8.5, -8.5)
    for (let lv = 0; lv < 7; lv++) {
      const y = 0.6 + lv * 0.85;
      // 4 vertical corner posts
      items.push({ position: [-8.82, y, -8.82], scale: [0.1, 0.85, 0.1], color: '#eab308' });
      items.push({ position: [-8.18, y, -8.82], scale: [0.1, 0.85, 0.1], color: '#eab308' });
      items.push({ position: [-8.82, y, -8.18], scale: [0.1, 0.85, 0.1], color: '#eab308' });
      items.push({ position: [-8.18, y, -8.18], scale: [0.1, 0.85, 0.1], color: '#eab308' });
      // Cross-brace bars
      items.push({
        position: [-8.5, y, -8.18],
        rotation: [0, 0, lv % 2 === 0 ? 0.68 : -0.68],
        scale: [0.85, 0.08, 0.08],
        color: '#ca8a04',
      });
      items.push({
        position: [-8.18, y, -8.5],
        rotation: [lv % 2 === 0 ? 0.68 : -0.68, 0, 0],
        scale: [0.08, 0.08, 0.85],
        color: '#ca8a04',
      });
    }

    // 3) Exposed bent rusted rebar tufts protruding from unfinished east viaduct deck (x ≈ 5.6..7.2, z ≈ -8.2)
    for (let i = 0; i < 10; i++) {
      const zOff = -9.1 + i * 0.2;
      items.push({
        position: [6.05 + (i % 3) * 0.25, 3.08 + (i % 2) * 0.18, zOff],
        rotation: [0, (i % 3 - 1) * 0.12, (i % 2 === 0 ? 0.18 : -0.1)],
        scale: [1.45, 0.06, 0.06],
        color: '#7c2d12',
      });
    }

    // 4) Striped wooden sawhorses (cavaletes) along outer North-East & West perimeter
    const cavaletes: [number, number, number][] = [
      [5.8, 0, -6.7],
      [7.4, 0, -6.7],
      [-8.7, 0, -4.4],
      [-8.7, 0, 3.8],
    ];
    for (const [cx, , cz] of cavaletes) {
      const rotY = cx < 0 ? Math.PI / 2 : 0;
      items.push({
        position: [cx, 0.72, cz],
        rotation: [0, rotY, 0],
        scale: [1.3, 0.26, 0.1],
        color: '#f97316',
      });
      items.push({
        position: [cx, 0.72, cz],
        rotation: [0, rotY, 0],
        scale: [0.42, 0.27, 0.12],
        color: '#f8fafc',
      });
      items.push({
        position: [cx, 0.36, cz],
        rotation: [0, rotY, 0],
        scale: [1.05, 0.68, 0.08],
        color: '#78350f',
      });
    }

    // 5) Flush wooden walkway planks across playable construction deck (y <= 0.024, completely traversable!)
    for (let i = 0; i < 7; i++) {
      items.push({
        position: [-4.5 + i * 1.45, 0.012, -0.6 + Math.sin(i * 0.7) * 0.18],
        rotation: [0, (i % 2 === 0 ? 0.05 : -0.04), 0],
        scale: [1.28, 0.024, 1.35],
        color: i % 2 === 0 ? '#b68150' : '#a87444',
      });
    }

    // 6) Low white-and-orange painted curb along South & East rim (y <= 0.2)
    for (let i = 0; i < 10; i++) {
      items.push({
        position: [-7.4 + i * 1.64, 0.09, 6.72],
        scale: [1.48, 0.18, 0.32],
        color: i % 2 === 0 ? '#f97316' : '#f8fafc',
      });
    }
    for (let i = 0; i < 8; i++) {
      items.push({
        position: [8.72, 0.09, -5.3 + i * 1.56],
        scale: [0.32, 0.18, 1.4],
        color: i % 2 === 0 ? '#f8fafc' : '#f97316',
      });
    }

    return items;
  }, []);

  // Batched traffic safety cones around outer borders
  const cones = useMemo<InstanceItem[]>(
    () => [
      { position: [-7.8, 0.36, -6.55], scale: [0.48, 0.72, 0.48], color: '#f97316' },
      { position: [-3.2, 0.36, -6.55], scale: [0.48, 0.72, 0.48], color: '#f97316' },
      { position: [3.4, 0.36, -6.55], scale: [0.48, 0.72, 0.48], color: '#f97316' },
      { position: [8.4, 0.36, -6.4], scale: [0.48, 0.72, 0.48], color: '#f97316' },
      { position: [-8.5, 0.36, -1.0], scale: [0.48, 0.72, 0.48], color: '#f97316' },
      { position: [-8.5, 0.36, 5.2], scale: [0.48, 0.72, 0.48], color: '#f97316' },
    ],
    [],
  );

  // Sand & gravel felt mounds along West edge
  const mounds = useMemo<InstanceItem[]>(
    () => [
      { position: [-9.8, 0.25, 3.2], scale: [2.1, 0.95, 1.85], color: '#e2c189' },
      { position: [-10.2, 0.2, 4.4], scale: [1.55, 0.72, 1.45], color: '#94a3b8' },
      { position: [7.6, 0.18, -8.8], scale: [1.9, 0.78, 1.6], color: '#d9b47c' },
    ],
    [],
  );

  // Stacked concrete drainage pipes at NE
  const pipes = useMemo<InstanceItem[]>(
    () => [
      { position: [6.8, 0.48, -9.4], rotation: [0, 0, Math.PI / 2], scale: [0.92, 1.9, 0.92], color: '#9ca3af' },
      { position: [6.8, 0.48, -8.35], rotation: [0, 0, Math.PI / 2], scale: [0.92, 1.9, 0.92], color: '#94a3b8' },
      { position: [6.8, 1.24, -8.88], rotation: [0, 0, Math.PI / 2], scale: [0.92, 1.9, 0.92], color: '#a3adb8' },
    ],
    [],
  );

  return (
    <group name="chapter-1-viaduct-static">
      <DioramaBase
        floorTexture={floorTex}
        floorColor="#ffffff"
        floorRoughness={0.92}
        apronColor="#4b3526"
        trimColor="#8c6239"
        terraceColor="#b88e64"
        stitchColor="#facc15"
        playBorderColor="#f97316"
        tagColor="#eab308"
      />

      {/* Flush asphalt/chalk lane strip across the playable site (y <= 0.014) */}
      <mesh position={[0, 0.006, 2.2]} receiveShadow>
        <boxGeometry args={[15.2, 0.012, 2.6]} />
        <meshStandardMaterial color="#6b7280" roughness={0.94} />
      </mesh>
      {[-5.5, -2.5, 0.5, 3.5, 6.2].map((x) => (
        <mesh key={x} position={[x, 0.014, 2.2]} receiveShadow>
          <boxGeometry args={[1.45, 0.008, 0.18]} />
          <meshStandardMaterial color="#facc15" roughness={0.85} />
        </mesh>
      ))}

      {/* === MASSIVE UNFINISHED CONCRETE VIADUCT SPAN (North z = -8.4) === */}
      <group position={[-1.1, 0, -8.4]} name="unfinished-viaduct">
        {/* Three heavy sculptural concrete piers */}
        {[-5.2, -0.4, 4.4].map((px) => (
          <group key={px} position={[px, 0, 0]}>
            <mesh position={[0, 1.35, 0]} castShadow receiveShadow material={concreteMat}>
              <boxGeometry args={[1.35, 2.7, 1.75]} />
            </mesh>
            {/* Hammerhead pier cap */}
            <mesh position={[0, 2.75, 0]} castShadow receiveShadow material={darkConcreteMat}>
              <boxGeometry args={[2.1, 0.42, 2.45]} />
            </mesh>
            {/* Pier pedestal footing */}
            <mesh position={[0, 0.18, 0]} receiveShadow material={darkConcreteMat}>
              <boxGeometry args={[1.75, 0.36, 2.15]} />
            </mesh>
          </group>
        ))}

        {/* Elevated Viaduct Road Deck — abruptly terminates on the right! */}
        <mesh position={[-0.4, 3.16, 0]} castShadow receiveShadow material={concreteMat}>
          <boxGeometry args={[12.8, 0.52, 2.95]} />
        </mesh>
        {/* Jersey concrete guardrails along top of viaduct */}
        <mesh position={[-0.4, 3.66, 1.32]} castShadow material={darkConcreteMat}>
          <boxGeometry args={[12.6, 0.52, 0.24]} />
        </mesh>
        <mesh position={[-0.4, 3.66, -1.32]} castShadow material={darkConcreteMat}>
          <boxGeometry args={[12.6, 0.52, 0.24]} />
        </mesh>
        {/* Painted yellow-and-black construction warning band on viaduct side */}
        <mesh position={[-0.4, 3.16, 1.5]}>
          <boxGeometry args={[12.2, 0.16, 0.05]} />
          <meshStandardMaterial color="#facc15" roughness={0.82} />
        </mesh>
      </group>

      {/* === TOWER CRANE CAB & BASE (NW x = -8.5, z = -8.5) === */}
      <group position={[-8.5, 0, -8.5]}>
        {/* Heavy concrete counterweight base */}
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow material={darkConcreteMat}>
          <boxGeometry args={[1.8, 0.56, 1.8]} />
        </mesh>
        {/* Operator cabin */}
        <mesh position={[0.45, 6.25, 0.45]} castShadow material={yellowMat}>
          <boxGeometry args={[0.92, 0.92, 0.92]} />
        </mesh>
        <mesh position={[0.48, 6.32, 0.92]}>
          <boxGeometry args={[0.68, 0.52, 0.06]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.2} />
        </mesh>
        {/* Top apex pyramid */}
        <mesh position={[0, 7.1, 0]} castShadow material={yellowMat}>
          <coneGeometry args={[0.62, 1.0, 4]} />
        </mesh>
      </group>

      {/* === WEST SITE SHACK (Barracão de Obra) & CONCRETE MIXER FRAME === */}
      <group position={[-10.2, 0, -4.6]}>
        <mesh position={[0, 1.2, 0]} castShadow receiveShadow material={shackWoodMat}>
          <boxGeometry args={[2.1, 2.4, 2.8]} />
        </mesh>
        {/* Slanted corrugated zinc roof */}
        <mesh position={[0.08, 2.52, 0]} rotation={[0, 0, -0.14]} castShadow material={zincMat}>
          <boxGeometry args={[2.45, 0.14, 3.15]} />
        </mesh>
        {/* Classic blue-and-white "OBRA PÚBLICA" signboard */}
        <mesh position={[1.08, 1.85, 0]}>
          <boxGeometry args={[0.08, 0.65, 1.75]} />
          <meshStandardMaterial color="#2563eb" roughness={0.75} />
        </mesh>
        <mesh position={[1.13, 1.85, 0]}>
          <boxGeometry args={[0.04, 0.38, 1.48]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.85} />
        </mesh>
      </group>

      {/* Concrete mixer chassis (Betoneira base at x=-9.5, z=-1.5) */}
      <group position={[-9.5, 0, -1.5]}>
        <mesh position={[0, 0.42, 0]} castShadow material={orangeMat}>
          <boxGeometry args={[1.15, 0.16, 1.05]} />
        </mesh>
        <mesh position={[-0.45, 0.25, 0.55]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.25, 0.25, 0.12, 12]} />
          <meshStandardMaterial color="#1f2937" roughness={0.9} />
        </mesh>
        <mesh position={[-0.45, 0.25, -0.55]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.25, 0.25, 0.12, 12]} />
          <meshStandardMaterial color="#1f2937" roughness={0.9} />
        </mesh>
      </group>

      <InstancedBoxes items={batchedBoxes} finish="felt" />
      <InstancedCones items={cones} finish="satin" />
      <InstancedSpheres items={mounds} finish="felt" />
      <InstancedCylinders items={pipes} finish="felt" />
    </group>
  );
});
ConstructionViaductStatic.displayName = 'ConstructionViaductStatic';

export const ConstructionViaduct: React.FC<ChapterSceneProps> = ({ time }) => {
  const craneJibRef = useRef<THREE.Group>(null);
  const hookSwingRef = useRef<THREE.Group>(null);
  const mixerDrumRef = useRef<THREE.Group>(null);
  const tarpRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + time;
    if (craneJibRef.current) {
      craneJibRef.current.rotation.y = -0.35 + Math.sin(t * 0.35) * 0.22;
    }
    if (hookSwingRef.current) {
      hookSwingRef.current.rotation.z = Math.sin(t * 1.3) * 0.08;
      hookSwingRef.current.rotation.x = Math.cos(t * 1.05) * 0.05;
    }
    if (mixerDrumRef.current) {
      mixerDrumRef.current.rotation.y = t * 2.4;
    }
    if (tarpRef.current) {
      tarpRef.current.rotation.x = 0.08 + Math.sin(t * 2.4) * 0.06;
    }
  });

  return (
    <group name="chapter-1-construction-viaduct">
      <ConstructionViaductStatic />

      {/* Rotating Tower Crane Jib & Pendulum Load */}
      <group position={[-8.5, 6.72, -8.5]} ref={craneJibRef}>
        {/* Long horizontal jib */}
        <mesh position={[3.2, 0, 0]} castShadow>
          <boxGeometry args={[8.4, 0.42, 0.5]} />
          <meshStandardMaterial color="#eab308" roughness={0.68} />
        </mesh>
        {/* Counterweight block */}
        <mesh position={[-1.4, -0.05, 0]} castShadow>
          <boxGeometry args={[1.35, 0.72, 0.85]} />
          <meshStandardMaterial color="#64748b" roughness={0.88} />
        </mesh>
        {/* Hanging cable & fabric girder bundle */}
        <group position={[5.6, -0.2, 0]} ref={hookSwingRef}>
          <mesh position={[0, -1.15, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 2.3, 6]} />
            <meshStandardMaterial color="#334155" roughness={0.6} />
          </mesh>
          <mesh position={[0, -2.35, 0]} castShadow>
            <boxGeometry args={[1.85, 0.28, 0.42]} />
            <meshStandardMaterial color="#f97316" roughness={0.78} />
          </mesh>
        </group>
      </group>

      {/* Spinning Orange Betoneira Drum */}
      <group position={[-9.35, 1.05, -1.5]} rotation={[0, 0.5, -0.62]}>
        <group ref={mixerDrumRef}>
          <mesh castShadow>
            <cylinderGeometry args={[0.38, 0.62, 1.15, 14]} />
            <meshStandardMaterial color="#f97316" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.1, 0]}>
            <boxGeometry args={[1.18, 0.14, 0.16]} />
            <meshStandardMaterial color="#facc15" roughness={0.6} />
          </mesh>
        </group>
      </group>

      {/* Fluttering Blue Construction Tarp (Lona Azul) draped off viaduct */}
      <mesh ref={tarpRef} position={[-3.2, 2.42, -6.92]} castShadow>
        <boxGeometry args={[2.8, 1.65, 0.06]} />
        <meshStandardMaterial color="#2563eb" roughness={0.84} />
      </mesh>
    </group>
  );
};
