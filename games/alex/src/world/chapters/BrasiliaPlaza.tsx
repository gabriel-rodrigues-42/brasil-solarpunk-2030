import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getArchitecturalMaterial, getTextileMaterial } from '../materials';
import {
  DioramaBase,
  FeltTree,
  InstancedBoxes,
  InstancedCylinders,
} from '../primitives';
import { getTexture } from '../textures';
import type { ChapterSceneProps, InstanceItem } from '../types';

const BrasiliaPlazaStatic: React.FC = React.memo(() => {
  const floorTex = useMemo(() => getTexture('brasiliaTravertine', 4, 3), []);
  const athosTex = useMemo(() => getTexture('athosMural', 3, 2), []);

  const marbleMat = useMemo(
    () => getArchitecturalMaterial('bsb:marble', { color: '#faf7f0', texture: 'stuccoWall', repeatX: 2, repeatY: 1, roughness: 0.54 }),
    [],
  );
  const alabasterMat = useMemo(
    () => getArchitecturalMaterial('bsb:alabaster', { color: '#efe8d8', texture: 'stuccoWall', repeatX: 2, repeatY: 1, roughness: 0.62 }),
    [],
  );
  const towerGlassMat = useMemo(
    () => getArchitecturalMaterial('bsb:glass', { color: '#58cbff', texture: 'litWindow', repeatX: 2, repeatY: 4, roughness: 0.16, metalness: 0.42, emissive: '#0ea5e9', emissiveIntensity: 0.24 }),
    [],
  );
  const lawnMat = useMemo(
    () => getTextileMaterial('bsb:lawn', { color: '#22c55e', roughness: 0.9, bump: 'felt' }),
    [],
  );
  const poolMat = useMemo(
    () => getTextileMaterial('bsb:pool', { color: '#0284c7', roughness: 0.1, metalness: 0.28, bump: 'none' }),
    [],
  );

  // Batched geometric basalt compass inlays (flush y=0.01), modernist Alvorada colonnade arches, steps, curbs
  const batchedBoxes = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];

    // 1) Flush dark basalt modernist compass lines on the Praça dos Três Poderes floor
    items.push({ position: [0, 0.008, 0], scale: [14.6, 0.01, 0.18], color: '#475569' });
    items.push({ position: [0, 0.008, 0], scale: [0.18, 0.01, 10.6], color: '#475569' });
    items.push({ position: [0, 0.008, 0], rotation: [0, Math.PI / 4, 0], scale: [10.4, 0.01, 0.12], color: '#64748b' });
    items.push({ position: [0, 0.008, 0], rotation: [0, -Math.PI / 4, 0], scale: [10.4, 0.01, 0.12], color: '#64748b' });

    // 2) Modernist Niemeyer Colonnade Pillars (Palácio da Alvorada silhouette) along West (x = -9.35)
    for (let i = 0; i < 6; i++) {
      const az = -5.4 + i * 2.1;
      // Lower tapered V-strut pair
      items.push({
        position: [-9.25, 0.72, az - 0.36],
        rotation: [0.32, 0, 0],
        scale: [0.28, 1.55, 0.24],
        color: '#faf8f2',
      });
      items.push({
        position: [-9.25, 0.72, az + 0.36],
        rotation: [-0.32, 0, 0],
        scale: [0.28, 1.55, 0.24],
        color: '#faf8f2',
      });
      // Upper sweeping curved arch legs
      items.push({
        position: [-9.25, 2.25, az - 0.38],
        rotation: [-0.34, 0, 0],
        scale: [0.28, 1.72, 0.24],
        color: '#faf8f2',
      });
      items.push({
        position: [-9.25, 2.25, az + 0.38],
        rotation: [0.34, 0, 0],
        scale: [0.28, 1.72, 0.24],
        color: '#faf8f2',
      });
    }

    // 3) Horizontal facade louvers on the Congresso Twin Secretariat Towers
    for (let lv = 0; lv < 7; lv++) {
      const y = 2.0 + lv * 0.45;
      items.push({ position: [-0.72, y, -8.56], scale: [0.98, 0.08, 0.12], color: '#e2e8f0' });
      items.push({ position: [0.72, y, -8.56], scale: [0.98, 0.08, 0.12], color: '#e2e8f0' });
    }

    // 4) Low sunlit travertine plaza rim stones along South & East edges (y <= 0.16)
    for (let i = 0; i < 10; i++) {
      items.push({
        position: [-7.4 + i * 1.64, 0.07, 6.72],
        scale: [1.5, 0.14, 0.28],
        color: '#e6decb',
      });
    }
    for (let i = 0; i < 8; i++) {
      items.push({
        position: [8.72, 0.07, -5.3 + i * 1.56],
        scale: [0.28, 0.14, 1.4],
        color: '#e6decb',
      });
    }

    return items;
  }, []);

  // Subtle monumental plaza lamps & ceremonial flagpole base
  const cylinders = useMemo<InstanceItem[]>(
    () => [
      { position: [7.6, 2.8, -7.2], scale: [0.14, 5.6, 0.14], color: '#f8fafc' },
      { position: [7.6, 0.14, -7.2], scale: [0.85, 0.28, 0.85], color: '#ebe4d4' },
      { position: [-6.8, 1.4, -6.5], scale: [0.12, 2.8, 0.12], color: '#e2e8f0' },
      { position: [5.4, 1.4, -6.5], scale: [0.12, 2.8, 0.12], color: '#e2e8f0' },
    ],
    [],
  );

  return (
    <group name="chapter-6-brasilia-static">
      <DioramaBase
        floorTexture={floorTex}
        floorColor="#ffffff"
        floorRoughness={0.76}
        apronColor="#14532d"
        trimColor="#d6ccb5"
        terraceColor="#22c55e"
        stitchColor="#facc15"
        playBorderColor="#0284c7"
        tagColor="#16a34a"
      />

      {/* Flush geometric center travertine sunburst medallion on playable floor */}
      <mesh position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[1.65, 2.1, 32]} />
        <meshStandardMaterial color="#d4c7ac" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.92, 28]} />
        <meshStandardMaterial color="#f5f0e3" roughness={0.8} />
      </mesh>

      {/* Lush Emerald Stitched Cerrado Lawn flanking North & West */}
      <mesh position={[-1.2, 0.02, -8.8]} receiveShadow material={lawnMat}>
        <boxGeometry args={[20.6, 0.06, 4.6]} />
      </mesh>

      {/* Shimmering Reflecting Pool (Espelho d'Água) in front of the Congresso */}
      <group position={[-0.4, 0.05, -7.05]}>
        <mesh receiveShadow material={alabasterMat}>
          <boxGeometry args={[11.6, 0.12, 1.38]} />
        </mesh>
        <mesh position={[0, 0.065, 0]} receiveShadow material={poolMat}>
          <boxGeometry args={[11.1, 0.03, 1.02]} />
        </mesh>
      </group>

      {/* === ICONIC MINIATURE CONGRESSO NACIONAL (North z = -9.1) === */}
      <group position={[0, 0.06, -9.1]} name="congresso-nacional">
        {/* Wide horizontal white marble-linen Esplanada platform */}
        <mesh position={[0, 0.62, 0]} castShadow receiveShadow material={marbleMat}>
          <boxGeometry args={[11.2, 1.24, 2.55]} />
        </mesh>
        {/* Ceremonial white ramp leading up from the reflecting pool */}
        <mesh position={[0, 0.36, 1.5]} rotation={[0.38, 0, 0]} castShadow receiveShadow material={alabasterMat}>
          <boxGeometry args={[2.4, 0.14, 1.4]} />
        </mesh>

        {/* Twin H-Shaped Secretariat Towers + Connecting Skybridge */}
        <mesh position={[-0.72, 3.15, -0.05]} castShadow receiveShadow material={marbleMat}>
          <boxGeometry args={[1.1, 4.2, 1.15]} />
        </mesh>
        <mesh position={[-0.72, 3.15, 0.54]} material={towerGlassMat}>
          <boxGeometry args={[0.88, 3.85, 0.04]} />
        </mesh>
        <mesh position={[0.72, 3.15, -0.05]} castShadow receiveShadow material={marbleMat}>
          <boxGeometry args={[1.1, 4.2, 1.15]} />
        </mesh>
        <mesh position={[0.72, 3.15, 0.54]} material={towerGlassMat}>
          <boxGeometry args={[0.88, 3.85, 0.04]} />
        </mesh>
        {/* Elevated Skybridge uniting the two towers */}
        <mesh position={[0, 3.05, -0.05]} castShadow material={marbleMat}>
          <boxGeometry args={[0.68, 0.56, 0.85]} />
        </mesh>

        {/* Left: Upturned Cupola Bowl (Câmara dos Deputados) */}
        <mesh position={[-3.35, 1.85, 0.1]} rotation={[Math.PI, 0, 0]} castShadow receiveShadow material={marbleMat}>
          <sphereGeometry args={[1.45, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.48]} />
        </mesh>
        <mesh position={[-3.35, 1.38, 0.1]} castShadow material={alabasterMat}>
          <cylinderGeometry args={[0.68, 0.92, 0.34, 18]} />
        </mesh>

        {/* Right: Inverted Dome (Senado Federal) */}
        <mesh position={[3.35, 1.24, 0.1]} castShadow receiveShadow material={marbleMat}>
          <sphereGeometry args={[1.38, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        </mesh>
      </group>

      {/* === WEST PALÁCIO DA ALVORADA ARCHES & ATHOS BULCÃO MURAL === */}
      <group position={[-10.1, 0, -0.2]} name="alvorada-colonnade">
        {/* Marble terrace & modernist floating cornice roof */}
        <mesh position={[0.4, 0.12, 0]} receiveShadow material={alabasterMat}>
          <boxGeometry args={[2.1, 0.24, 12.8]} />
        </mesh>
        <mesh position={[0.45, 3.18, 0]} castShadow receiveShadow material={marbleMat}>
          <boxGeometry args={[2.25, 0.24, 13.0]} />
        </mesh>
        {/* Vibrant Athos Bulcão Geometric Azulejo Mural Wall behind the arches */}
        <mesh position={[-0.42, 1.65, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.42, 3.05, 12.6]} />
          <meshStandardMaterial map={athosTex ?? undefined} roughness={0.55} />
        </mesh>
      </group>

      {/* Plaza lamp globes */}
      <mesh position={[-6.8, 2.95, -6.5]}>
        <sphereGeometry args={[0.24, 12, 12]} />
        <meshStandardMaterial color="#fef9c3" emissive="#fde047" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[5.4, 2.95, -6.5]}>
        <sphereGeometry args={[0.24, 12, 12]} />
        <meshStandardMaterial color="#fef9c3" emissive="#fde047" emissiveIntensity={0.6} />
      </mesh>

      <InstancedBoxes items={batchedBoxes} finish="linen" />
      <InstancedCylinders items={cylinders} finish="linen" />
    </group>
  );
});
BrasiliaPlazaStatic.displayName = 'BrasiliaPlazaStatic';

export const BrasiliaPlaza: React.FC<ChapterSceneProps> = ({ time }) => {
  const flagTex = useMemo(() => getTexture('brazilFlag', 1, 1), []);
  const flagRef = useRef<THREE.Group>(null);
  const shimmerRef = useRef<THREE.Group>(null);
  const petalsRef = useRef<THREE.Group>(null);
  const treeARef = useRef<THREE.Group>(null);
  const treeBRef = useRef<THREE.Group>(null);
  const treeCRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + time;
    if (flagRef.current) {
      flagRef.current.rotation.y = 0.2 + Math.sin(t * 2.4) * 0.18;
      flagRef.current.rotation.z = Math.cos(t * 3.1) * 0.05;
    }
    if (shimmerRef.current) {
      shimmerRef.current.children.forEach((bar, idx) => {
        const pulse = 0.75 + Math.sin(t * 2.2 + idx * 1.1) * 0.28;
        bar.scale.x = pulse;
      });
    }
    if (petalsRef.current) {
      petalsRef.current.children.forEach((petal, idx) => {
        const fall = (t * 0.28 + idx * 0.17) % 1;
        petal.position.y = 2.9 - fall * 2.75;
        petal.position.x = (idx < 3 ? 6.8 : -7.9) + Math.sin(t * 1.4 + idx * 2.1) * 0.55;
        petal.rotation.z = t * 1.8 + idx;
      });
    }
    const swayA = Math.sin(t * 1.3) * 0.035;
    const swayB = Math.cos(t * 1.1 + 1.2) * 0.035;
    if (treeARef.current) treeARef.current.rotation.z = swayA;
    if (treeBRef.current) treeBRef.current.rotation.z = swayB;
    if (treeCRef.current) treeCRef.current.rotation.z = swayA;
  });

  return (
    <group name="chapter-6-brasilia-plaza">
      <BrasiliaPlazaStatic />

      {/* Blooming Golden Cerrado Ipê-Amarelo Felt Trees */}
      <group ref={treeARef} position={[7.2, 0.05, -9.2]}>
        <FeltTree position={[0, 0, 0]} trunkHeight={1.55} canopyColor="#facc15" accentColor="#fde047" scale={1.08} />
      </group>
      <group ref={treeBRef} position={[-8.2, 0.05, -8.9]}>
        <FeltTree position={[0, 0, 0]} trunkHeight={1.45} canopyColor="#eab308" accentColor="#fef08a" scale={0.96} />
      </group>
      <group ref={treeCRef} position={[-8.8, 0.05, 5.2]}>
        <FeltTree position={[0, 0, 0]} trunkHeight={1.1} canopyColor="#facc15" accentColor="#fde047" scale={0.78} />
      </group>

      {/* Waving Handcrafted Brazilian Textile Flag hinged at NE Ceremonial Mast */}
      <group position={[7.6, 4.95, -7.2]} ref={flagRef}>
        <mesh position={[0.92, 0, 0]} castShadow>
          <boxGeometry args={[1.82, 1.18, 0.06]} />
          <meshStandardMaterial map={flagTex ?? undefined} roughness={0.86} />
        </mesh>
      </group>

      {/* Subtle Animated Water Shimmer Highlights on the Reflecting Pool */}
      <group ref={shimmerRef}>
        {[-3.6, -1.2, 1.4, 3.6].map((sx, idx) => (
          <mesh key={idx} position={[sx, 0.135, -7.05]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.4, 0.14]} />
            <meshBasicMaterial color="#bae6fd" transparent opacity={0.5} />
          </mesh>
        ))}
      </group>

      {/* Gently Drifting Golden Ipê Blossom Petals */}
      <group ref={petalsRef}>
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <mesh key={idx} position={[idx < 3 ? 6.8 : -7.9, 2.0, idx < 3 ? -8.4 : -8.2]}>
            <boxGeometry args={[0.14, 0.06, 0.14]} />
            <meshStandardMaterial color="#fde047" roughness={0.8} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
