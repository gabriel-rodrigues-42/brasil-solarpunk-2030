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

const InfluencerStudioStatic: React.FC = React.memo(() => {
  const floorTex = useMemo(() => getTexture('herringboneParquet', 4, 3), []);

  const cycMat = useMemo(
    () => getArchitecturalMaterial('inf:cyc', { color: '#fdfaf8', texture: 'stuccoWall', repeatX: 3, repeatY: 1, roughness: 0.68 }),
    [],
  );
  const pastelWallMat = useMemo(
    () => getArchitecturalMaterial('inf:pastelWall', { color: '#f6d9e8', texture: 'stuccoWall', repeatX: 2, repeatY: 1, roughness: 0.74 }),
    [],
  );
  const sofaMat = useMemo(
    () => getTextileMaterial('inf:sofa', { color: '#c084fc', roughness: 0.88, bump: 'felt' }),
    [],
  );
  const tripodMat = useMemo(
    () => getTextileMaterial('inf:tripod', { color: '#1e293b', roughness: 0.3, metalness: 0.72, bump: 'none' }),
    [],
  );
  const goldMat = useMemo(
    () => getTextileMaterial('inf:gold', { color: '#facc15', roughness: 0.2, metalness: 0.85, bump: 'none' }),
    [],
  );

  // Batched floating shelves, sneakers/boxes, gaffer-tape floor marks, hanging streetwear jackets, monstera leaves
  const batchedBoxes = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];

    // 1) Neon gaffer-tape "+" camera marks flush on playable floor (y = 0.015)
    const marks: [number, number, string][] = [
      [-4.2, -1.8, '#ec4899'],
      [4.2, -1.8, '#22d3ee'],
      [0, 3.2, '#facc15'],
    ];
    for (const [mx, mz, col] of marks) {
      items.push({ position: [mx, 0.015, mz], scale: [0.68, 0.01, 0.1], color: col });
      items.push({ position: [mx, 0.015, mz], scale: [0.1, 0.01, 0.68], color: col });
    }

    // 2) Floating pastel display shelves on North-West backdrop wall (x=-6.8..-4.2, z=-9.3)
    const shelfColors = ['#fb7185', '#38bdf8', '#facc15', '#a78bfa', '#34d399'];
    for (let row = 0; row < 2; row++) {
      const sy = 2.0 + row * 1.1;
      items.push({ position: [-6.4, sy, -9.1], scale: [2.8, 0.12, 0.45], color: '#f8fafc' });
      // Display collectibles / sneakers on shelf
      for (let i = 0; i < 4; i++) {
        items.push({
          position: [-7.4 + i * 0.65, sy + 0.24, -9.05],
          rotation: [0, (i - 1.5) * 0.18, 0],
          scale: [0.38, 0.34, 0.28],
          color: shelfColors[(i + row * 2) % shelfColors.length],
        });
      }
    }

    // 3) Hanging colorful felt jackets on West rolling clothing rack (x=-9.4, z=2.8)
    const jacketCols = ['#f43f5e', '#38bdf8', '#facc15', '#a855f7', '#10b981'];
    jacketCols.forEach((c, idx) => {
      items.push({
        position: [-9.4, 1.55, 1.7 + idx * 0.48],
        scale: [0.46, 0.92, 0.24],
        color: c,
      });
    });

    // 4) Oversized Costela-de-Adão (Monstera) tropical leaves in NE woven planter (x=7.2, z=-7.8)
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      items.push({
        position: [7.2 + Math.cos(ang) * 0.48, 1.65 + (i % 2) * 0.32, -7.8 + Math.sin(ang) * 0.48],
        rotation: [0.35, ang, 0.25],
        scale: [0.62, 0.08, 0.78],
        color: i % 2 === 0 ? '#15803d' : '#16a34a',
      });
    }

    // 5) Low minimalist blush-pink plinth border on South & East outer edges
    for (let i = 0; i < 10; i++) {
      items.push({
        position: [-7.4 + i * 1.64, 0.06, 6.7],
        scale: [1.5, 0.12, 0.24],
        color: i % 2 === 0 ? '#f472b6' : '#f8fafc',
      });
    }

    return items;
  }, []);

  // Batched acoustic foam pyramid tiles on West studio wall (x = -10.45, z = -4.5..0.5)
  const acousticPyramids = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        items.push({
          position: [-10.55, 1.45 + r * 0.56, -4.6 + c * 0.62],
          rotation: [0, 0, -Math.PI / 2],
          scale: [0.48, 0.24, 0.48],
          color: (r + c) % 2 === 0 ? '#334155' : '#475569',
        });
      }
    }
    return items;
  }, []);

  // Tripod stands, clothing rack frame, microphone booms
  const cylinders = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];
    // NW & NE ring light vertical tripods
    const poles: [number, number, number][] = [
      [-4.8, 1.55, -7.2],
      [4.8, 1.55, -7.2],
      [-9.2, 1.35, -5.8],
      // Clothing rack side poles
      [-9.4, 1.15, 1.3],
      [-9.4, 1.15, 4.1],
    ];
    for (const [x, y, z] of poles) {
      items.push({ position: [x, y, z], scale: [0.1, y * 2, 0.1], color: '#1e293b' });
    }
    // Clothing rack top bar
    items.push({
      position: [-9.4, 2.25, 2.7],
      rotation: [Math.PI / 2, 0, 0],
      scale: [0.09, 2.9, 0.09],
      color: '#cbd5e1',
    });
    // Podcast mic arms over West sofa
    items.push({ position: [-8.9, 1.45, -2.6], scale: [0.06, 1.1, 0.06], color: '#334155' });
    items.push({ position: [-8.9, 1.45, -1.2], scale: [0.06, 1.1, 0.06], color: '#334155' });
    return items;
  }, []);

  // Pastel velvet throw pillows & plushies on podcast sofa
  const pillows = useMemo<InstanceItem[]>(
    () => [
      { position: [-9.55, 1.05, -2.85], scale: [0.46, 0.44, 0.48], color: '#f472b6' },
      { position: [-9.55, 1.05, -0.95], scale: [0.46, 0.44, 0.48], color: '#38bdf8' },
      { position: [-9.55, 1.02, -1.9], scale: [0.42, 0.38, 0.42], color: '#facc15' },
    ],
    [],
  );

  return (
    <group name="chapter-4-influencer-static">
      <DioramaBase
        floorTexture={floorTex}
        floorColor="#ffffff"
        floorRoughness={0.62}
        apronColor="#312e81"
        trimColor="#ec4899"
        terraceColor="#f3e8ff"
        stitchColor="#22d3ee"
        playBorderColor="#ec4899"
        tagColor="#a855f7"
      />

      {/* Flush plush cream/pastel tufted studio rug in center (y <= 0.018) */}
      <mesh position={[0, 0.01, 0.2]} receiveShadow>
        <boxGeometry args={[9.6, 0.018, 6.4]} />
        <meshStandardMaterial color="#fdf2f8" roughness={0.96} />
      </mesh>
      <mesh position={[0, 0.014, 0.2]} receiveShadow>
        <boxGeometry args={[8.6, 0.014, 5.4]} />
        <meshStandardMaterial color="#fce7f3" roughness={0.96} />
      </mesh>

      {/* === NORTH CYCLORAMA (FUNDO INFINITO) & NEON CONTENT WALL === */}
      <group position={[0, 0, -9.4]} name="studio-cyclorama">
        <mesh position={[0, 2.25, 0]} castShadow receiveShadow material={cycMat}>
          <boxGeometry args={[17.8, 4.5, 0.45]} />
        </mesh>
        {/* Soft cove curve at base of cyclorama */}
        <mesh position={[0, 0.35, 0.48]} rotation={[0.45, 0, 0]} receiveShadow material={cycMat}>
          <boxGeometry args={[10.4, 0.85, 0.65]} />
        </mesh>
        {/* Golden "1M" Creator Play-Button Plaque centered high on back wall */}
        <mesh position={[0, 3.1, 0.28]} castShadow material={goldMat}>
          <boxGeometry args={[1.9, 1.32, 0.14]} />
        </mesh>
        <mesh position={[0.06, 3.1, 0.38]} rotation={[0, 0, -Math.PI / 2]}>
          <coneGeometry args={[0.32, 0.48, 3]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
      </group>

      {/* West Studio Wall with Pastel Backing */}
      <mesh position={[-10.9, 2.2, -1.6]} castShadow receiveShadow material={pastelWallMat}>
        <boxGeometry args={[0.45, 4.4, 16.0]} />
      </mesh>

      {/* Plush Lavender Podcast Sofa on West Side (x = -9.6, z = -1.9) */}
      <group position={[-9.6, 0, -1.9]}>
        <mesh position={[0, 0.46, 0]} castShadow receiveShadow material={sofaMat}>
          <boxGeometry args={[1.38, 0.68, 3.25]} />
        </mesh>
        <mesh position={[-0.5, 1.05, 0]} castShadow receiveShadow material={sofaMat}>
          <boxGeometry args={[0.4, 0.92, 3.25]} />
        </mesh>
        <mesh position={[0, 0.72, -1.52]} castShadow material={sofaMat}>
          <boxGeometry args={[1.38, 0.62, 0.28]} />
        </mesh>
        <mesh position={[0, 0.72, 1.52]} castShadow material={sofaMat}>
          <boxGeometry args={[1.38, 0.62, 0.28]} />
        </mesh>
      </group>

      {/* Woven Macramé Planter for NE Monstera */}
      <mesh position={[7.2, 0.58, -7.8]} castShadow receiveShadow>
        <cylinderGeometry args={[0.62, 0.48, 1.16, 16]} />
        <meshStandardMaterial color="#e7d2b5" roughness={0.92} />
      </mesh>

      {/* Cinema Camera perched on NW Studio Rig */}
      <group position={[-2.6, 2.45, -7.25]} rotation={[0.14, 0.25, 0]}>
        <mesh castShadow material={tripodMat}>
          <boxGeometry args={[0.72, 0.56, 0.92]} />
        </mesh>
        <mesh position={[0, 0, 0.56]} rotation={[Math.PI / 2, 0, 0]} material={tripodMat}>
          <cylinderGeometry args={[0.22, 0.26, 0.36, 14]} />
        </mesh>
        <mesh position={[0, -1.22, 0]} material={tripodMat}>
          <cylinderGeometry args={[0.06, 0.08, 2.44, 10]} />
        </mesh>
      </group>

      <InstancedBoxes items={batchedBoxes} finish="felt" />
      <InstancedCones items={acousticPyramids} finish="felt" segments={4} />
      <InstancedCylinders items={cylinders} finish="metal" />
      <InstancedSpheres items={pillows} finish="felt" />
    </group>
  );
});
InfluencerStudioStatic.displayName = 'InfluencerStudioStatic';

export const InfluencerStudio: React.FC<ChapterSceneProps> = ({ time }) => {
  const neonLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const neonRightRef = useRef<THREE.MeshStandardMaterial>(null);
  const ringLeftRef = useRef<THREE.MeshStandardMaterial>(null);
  const ringRightRef = useRef<THREE.MeshStandardMaterial>(null);
  const recDotRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + time;
    const waveA = 0.85 + Math.sin(t * 2.2) * 0.35;
    const waveB = 0.85 + Math.cos(t * 2.2) * 0.35;
    if (neonLeftRef.current) neonLeftRef.current.emissiveIntensity = waveA;
    if (neonRightRef.current) neonRightRef.current.emissiveIntensity = waveB;
    if (ringLeftRef.current) ringLeftRef.current.emissiveIntensity = 0.9 + Math.sin(t * 1.8) * 0.25;
    if (ringRightRef.current) ringRightRef.current.emissiveIntensity = 0.9 + Math.cos(t * 1.8) * 0.25;
    if (recDotRef.current) {
      recDotRef.current.visible = Math.sin(t * 4.5) > -0.15;
    }
  });

  return (
    <group name="chapter-4-influencer-studio">
      <InfluencerStudioStatic />

      {/* Giant Glowing Ring Light — North-West */}
      <group position={[-4.8, 3.15, -7.2]} rotation={[0.1, 0.32, 0]}>
        <mesh>
          <torusGeometry args={[0.78, 0.11, 12, 28]} />
          <meshStandardMaterial
            ref={ringLeftRef}
            color="#fff7ed"
            emissive="#f472b6"
            emissiveIntensity={1.0}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Giant Glowing Ring Light — North-East */}
      <group position={[4.8, 3.15, -7.2]} rotation={[0.1, -0.32, 0]}>
        <mesh>
          <torusGeometry args={[0.78, 0.11, 12, 28]} />
          <meshStandardMaterial
            ref={ringRightRef}
            color="#f0f9ff"
            emissive="#22d3ee"
            emissiveIntensity={1.0}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Vertical Glowing LED Neon Light Tubes Framing the Cyclorama */}
      <mesh position={[-3.6, 2.35, -9.12]}>
        <cylinderGeometry args={[0.075, 0.075, 3.9, 10]} />
        <meshStandardMaterial
          ref={neonLeftRef}
          color="#f472b6"
          emissive="#ec4899"
          emissiveIntensity={1.0}
        />
      </mesh>
      <mesh position={[3.6, 2.35, -9.12]}>
        <cylinderGeometry args={[0.075, 0.075, 3.9, 10]} />
        <meshStandardMaterial
          ref={neonRightRef}
          color="#22d3ee"
          emissive="#06b6d4"
          emissiveIntensity={1.0}
        />
      </mesh>
      {/* Top Horizontal Neon Accent Bar */}
      <mesh position={[0, 4.25, -9.12]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.075, 7.2, 10]} />
        <meshStandardMaterial color="#fde047" emissive="#facc15" emissiveIntensity={0.85} />
      </mesh>

      {/* Blinking Red Camera REC Tally Light */}
      <mesh ref={recDotRef} position={[-2.35, 2.75, -6.78]}>
        <sphereGeometry args={[0.085, 10, 10]} />
        <meshBasicMaterial color="#ef4444" />
      </mesh>
    </group>
  );
};
