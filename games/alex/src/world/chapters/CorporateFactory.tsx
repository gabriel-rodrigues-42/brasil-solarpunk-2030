import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getArchitecturalMaterial, getTextileMaterial } from '../materials';
import {
  DioramaBase,
  InstancedBoxes,
  InstancedCylinders,
  ThreadSpool,
} from '../primitives';
import { getTexture } from '../textures';
import type { ChapterSceneProps, InstanceItem } from '../types';

const CorporateFactoryStatic: React.FC = React.memo(() => {
  const floorTex = useMemo(() => getTexture('factorySlate', 4, 3), []);
  const kpiTex = useMemo(() => getTexture('kpiChart', 1, 1), []);

  const wallMat = useMemo(
    () => getArchitecturalMaterial('fac:wall', { color: '#8c685c', texture: 'brickFacade', repeatX: 4, repeatY: 2, roughness: 0.8 }),
    [],
  );
  const steelMat = useMemo(
    () => getTextileMaterial('fac:steel', { color: '#78889c', roughness: 0.3, metalness: 0.72, bump: 'none' }),
    [],
  );
  const skylightMat = useMemo(
    () =>
      getTextileMaterial('fac:skylight', {
        color: '#bae6fd',
        emissive: '#38bdf8',
        emissiveIntensity: 0.32,
        roughness: 0.25,
        bump: 'none',
      }),
    [],
  );
  const beltMat = useMemo(
    () => getTextileMaterial('fac:belt', { color: '#1e293b', roughness: 0.9, bump: 'felt' }),
    [],
  );

  // Batched safety lane stripes (flush y=0.012), sawtooth roof ribs, conveyor rollers, bollards
  const batchedBoxes = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];

    // 1) Flush yellow-and-black woven industrial safety walkway lane inside playable area
    for (let i = 0; i < 12; i++) {
      const x = -6.8 + i * 1.24;
      const col = i % 2 === 0 ? '#facc15' : '#1e293b';
      items.push({ position: [x, 0.01, -4.65], scale: [1.15, 0.012, 0.22], color: col });
      items.push({ position: [x, 0.01, 4.65], scale: [1.15, 0.012, 0.22], color: col });
    }

    // 2) Flush recessed grated floor drains
    [-4.0, 0.0, 4.0].forEach((gx) => {
      items.push({ position: [gx, 0.008, 0.0], scale: [1.35, 0.01, 2.2], color: '#334155' });
    });

    // 3) Monumental Loom Vertical Warp Frame Columns along North (z = -7.6)
    for (let i = 0; i < 5; i++) {
      items.push({
        position: [-5.8 + i * 2.5, 2.2, -7.8],
        scale: [0.34, 4.4, 0.42],
        color: '#475569',
      });
    }

    // 4) Taut colorful yarn warp threads descending into the industrial loom
    const yarnCols = ['#ec4899', '#22d3ee', '#facc15', '#fb923c', '#a855f7', '#34d399'];
    for (let i = 0; i < 12; i++) {
      items.push({
        position: [-4.8 + i * 0.78, 2.4, -7.55],
        scale: [0.05, 3.6, 0.05],
        color: yarnCols[i % yarnCols.length],
      });
    }

    // 5) Low industrial yellow-and-slate curb along South & East rim (y <= 0.16)
    for (let i = 0; i < 10; i++) {
      items.push({
        position: [-7.4 + i * 1.64, 0.07, 6.72],
        scale: [1.5, 0.14, 0.28],
        color: i % 2 === 0 ? '#facc15' : '#334155',
      });
    }

    return items;
  }, []);

  // Batched safety bollards & industrial smokestacks
  const cylinders = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];
    // Yellow safety bollards protecting outer NW & NE machinery
    const bollards: [number, number][] = [
      [-8.4, -6.3],
      [-5.6, -6.4],
      [3.8, -6.4],
      [8.3, -6.3],
      [-8.4, 0.5],
      [-8.4, 4.6],
    ];
    for (const [bx, bz] of bollards) {
      items.push({ position: [bx, 0.45, bz], scale: [0.24, 0.9, 0.24], color: '#facc15' });
      items.push({ position: [bx, 0.72, bz], scale: [0.26, 0.14, 0.26], color: '#1e293b' });
    }
    // Twin industrial smokestacks on West-North corner
    items.push({ position: [-10.3, 3.1, -8.5], scale: [0.72, 6.2, 0.72], color: '#475569' });
    items.push({ position: [-10.3, 5.5, -8.5], scale: [0.78, 0.32, 0.78], color: '#f97316' });
    items.push({ position: [-10.3, 2.5, -6.9], scale: [0.64, 5.0, 0.64], color: '#64748b' });
    items.push({ position: [-10.3, 4.4, -6.9], scale: [0.7, 0.28, 0.7], color: '#f97316' });
    return items;
  }, []);

  return (
    <group name="chapter-5-factory-static">
      <DioramaBase
        floorTexture={floorTex}
        floorColor="#ffffff"
        floorRoughness={0.72}
        apronColor="#1e293b"
        trimColor="#475569"
        terraceColor="#3b4856"
        stitchColor="#facc15"
        playBorderColor="#facc15"
        tagColor="#06b6d4"
      />

      {/* === NORTH CORPORATE TEXTILE FACTORY WALL + SAWTOOTH ROOF === */}
      <group position={[-0.6, 0, -9.4]} name="factory-north-wall">
        <mesh position={[0, 2.3, 0]} castShadow receiveShadow material={wallMat}>
          <boxGeometry args={[18.8, 4.6, 0.55]} />
        </mesh>
        {/* Sawtooth (telhado shed) industrial roofline & glowing skylights */}
        {[-6.2, -2.0, 2.2, 6.4].map((rx) => (
          <group key={rx} position={[rx, 4.6, -0.35]}>
            <mesh position={[0, 0.52, 0]} rotation={[0, 0, -0.32]} castShadow material={steelMat}>
              <boxGeometry args={[3.9, 0.22, 1.8]} />
            </mesh>
            <mesh position={[-1.65, 0.55, 0.55]} material={skylightMat}>
              <boxGeometry args={[0.14, 0.95, 1.65]} />
            </mesh>
          </group>
        ))}
        {/* Horizontal loom crossbeam */}
        <mesh position={[-0.4, 4.1, 1.55]} castShadow material={steelMat}>
          <boxGeometry args={[10.8, 0.45, 0.65]} />
        </mesh>
      </group>

      {/* Satirical Corporate "META: 110%" KPI Wall Screen at North-East (x = 6.2, z = -8.7) */}
      <group position={[6.2, 2.8, -8.8]}>
        <mesh castShadow material={steelMat}>
          <boxGeometry args={[3.2, 2.15, 0.25]} />
        </mesh>
        <mesh position={[0, 0, 0.14]}>
          <planeGeometry args={[2.95, 1.9]} />
          <meshStandardMaterial
            map={kpiTex ?? undefined}
            emissive="#ffffff"
            emissiveMap={kpiTex ?? undefined}
            emissiveIntensity={0.45}
            roughness={0.25}
          />
        </mesh>
      </group>

      {/* Oversized Industrial Thread Spools feeding the North Loom */}
      <ThreadSpool position={[-7.6, 0, -7.2]} radius={0.72} height={1.7} threadColor="#ec4899" />
      <ThreadSpool position={[-6.0, 0, -6.9]} radius={0.62} height={1.4} threadColor="#22d3ee" />
      <ThreadSpool position={[4.6, 0, -7.0]} radius={0.68} height={1.55} threadColor="#facc15" />
      <ThreadSpool position={[6.2, 0, -7.0]} radius={0.62} height={1.35} threadColor="#fb923c" />

      {/* === WEST ELEVATED CONVEYOR BELT (x = -9.5, z = -4.5..4.5) === */}
      <group position={[-9.55, 0, 0]} name="west-conveyor">
        <mesh position={[0, 0.88, 0]} castShadow receiveShadow material={steelMat}>
          <boxGeometry args={[1.65, 0.24, 10.6]} />
        </mesh>
        <mesh position={[0, 1.03, 0]} receiveShadow material={beltMat}>
          <boxGeometry args={[1.38, 0.08, 10.4]} />
        </mesh>
        {[-4.4, -1.6, 1.4, 4.4].map((lz) => (
          <mesh key={lz} position={[0, 0.42, lz]} castShadow material={steelMat}>
            <boxGeometry args={[1.45, 0.84, 0.22]} />
          </mesh>
        ))}
      </group>

      <InstancedBoxes items={batchedBoxes} finish="linen" />
      <InstancedCylinders items={cylinders} finish="metal" />
    </group>
  );
});
CorporateFactoryStatic.displayName = 'CorporateFactoryStatic';

/** Helper component for a sculpted cogwheel gear built from a cylinder + 8 radial teeth */
const GearWheel: React.FC<{
  radius: number;
  thickness: number;
  color: string;
}> = React.memo(({ radius, thickness, color }) => {
  const mat = useMemo(
    () =>
      getTextileMaterial(`gear:${color}`, {
        color,
        roughness: 0.35,
        metalness: 0.65,
        bump: 'none',
      }),
    [color],
  );
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow material={mat}>
        <cylinderGeometry args={[radius, radius, thickness, 20]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[radius * 0.34, radius * 0.34, thickness + 0.06, 14]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.5} />
      </mesh>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
        const ang = (i / 8) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(ang) * (radius + 0.14), Math.sin(ang) * (radius + 0.14), 0]}
            rotation={[0, 0, ang]}
            castShadow
            material={mat}
          >
            <boxGeometry args={[0.32, 0.24, thickness]} />
          </mesh>
        );
      })}
    </group>
  );
});
GearWheel.displayName = 'GearWheel';

export const CorporateFactory: React.FC<ChapterSceneProps> = ({ time }) => {
  const gearARef = useRef<THREE.Group>(null);
  const gearBRef = useRef<THREE.Group>(null);
  const gearCRef = useRef<THREE.Group>(null);
  const shuttleRef = useRef<THREE.Mesh>(null);
  const parcelsRef = useRef<THREE.Group>(null);
  const puffsRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + time;
    if (gearARef.current) gearARef.current.rotation.z = t * 0.9;
    if (gearBRef.current) gearBRef.current.rotation.z = -t * 1.25 + 0.4;
    if (gearCRef.current) gearCRef.current.rotation.z = t * 1.05;
    if (shuttleRef.current) {
      shuttleRef.current.position.x = -0.75 + Math.sin(t * 2.6) * 3.8;
    }
    if (parcelsRef.current) {
      parcelsRef.current.children.forEach((parcel, idx) => {
        const travel = ((t * 1.15 + idx * 2.15) % 9.2) - 4.6;
        parcel.position.z = travel;
      });
    }
    if (puffsRef.current) {
      puffsRef.current.children.forEach((puff, idx) => {
        const cyc = (t * 0.4 + idx * 0.33) % 1;
        puff.position.y = (idx % 2 === 0 ? 6.25 : 5.05) + cyc * 1.6;
        puff.position.x = -10.3 + Math.sin(t * 1.2 + idx) * 0.25 + cyc * 0.4;
        const sc = Math.sin(cyc * Math.PI) * 0.72;
        puff.scale.setScalar(Math.max(0.001, sc));
      });
    }
  });

  const parcelPalette = ['#f97316', '#38bdf8', '#ec4899', '#facc15'];

  return (
    <group name="chapter-5-corporate-factory">
      <CorporateFactoryStatic />

      {/* Three Interlocking Rotating Gears on the North Factory Wall */}
      <group position={[-3.2, 2.5, -8.85]} ref={gearARef}>
        <GearWheel radius={1.08} thickness={0.28} color="#d4af37" />
      </group>
      <group position={[-1.25, 3.25, -8.85]} ref={gearBRef}>
        <GearWheel radius={0.82} thickness={0.28} color="#94a3b8" />
      </group>
      <group position={[0.45, 2.35, -8.85]} ref={gearCRef}>
        <GearWheel radius={0.96} thickness={0.28} color="#f59e0b" />
      </group>

      {/* Reciprocating Textile Loom Shuttle Bar */}
      <mesh ref={shuttleRef} position={[-0.75, 1.55, -7.45]} castShadow>
        <boxGeometry args={[1.35, 0.32, 0.46]} />
        <meshStandardMaterial color="#f97316" roughness={0.55} />
      </mesh>

      {/* Gliding Stitched Sock Parcels on the West Conveyor Belt */}
      <group ref={parcelsRef}>
        {parcelPalette.map((col, idx) => (
          <mesh key={idx} position={[-9.55, 1.38, -4 + idx * 2.2]} castShadow>
            <boxGeometry args={[0.88, 0.62, 0.92]} />
            <meshStandardMaterial color={col} roughness={0.85} />
          </mesh>
        ))}
      </group>

      {/* Bobbing Felt-Cloud Steam Puffs above the Twin Smokestacks */}
      <group ref={puffsRef}>
        {[0, 1, 2, 3].map((idx) => (
          <mesh key={idx} position={[-10.3, 6.4, idx % 2 === 0 ? -8.5 : -6.9]}>
            <sphereGeometry args={[0.7, 10, 10]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.95} transparent opacity={0.82} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
