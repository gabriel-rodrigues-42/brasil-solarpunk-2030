import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getArchitecturalMaterial, getTextileMaterial } from '../materials';
import {
  DioramaBase,
  InstancedBoxes,
  InstancedCylinders,
  InstancedSpheres,
  ThreadSpool,
} from '../primitives';
import { getTexture } from '../textures';
import type { ChapterSceneProps, InstanceItem } from '../types';

const LaundryHubStatic: React.FC = React.memo(() => {
  const floorTex = useMemo(() => getTexture('azulejoMint', 4, 3), []);
  const caquinhoTex = useMemo(() => getTexture('caquinhoTerracotta', 5, 4), []);
  const tvTex = useMemo(() => getTexture('tvBars', 1, 1), []);

  const wallMat = useMemo(
    () => getArchitecturalMaterial('hub:wall', { color: '#fbf4e6', texture: 'stuccoWall', repeatX: 3, repeatY: 1, roughness: 0.78 }),
    [],
  );
  const wainscotMat = useMemo(
    () => getArchitecturalMaterial('hub:wainscot', { color: '#9cd0c0', texture: 'stuccoWall', repeatX: 3, repeatY: 1, roughness: 0.62 }),
    [],
  );
  const washerBodyMat = useMemo(
    () => getTextileMaterial('hub:washerBody', { color: '#f8f5ee', roughness: 0.34, metalness: 0.14, bump: 'none' }),
    [],
  );
  const washerTrimMat = useMemo(
    () => getTextileMaterial('hub:washerTrim', { color: '#3b82f6', roughness: 0.42, metalness: 0.12, bump: 'none' }),
    [],
  );
  const chromeMat = useMemo(
    () => getTextileMaterial('hub:chrome', { color: '#dce4ee', roughness: 0.18, metalness: 0.82, bump: 'none' }),
    [],
  );
  const woodMat = useMemo(
    () => getArchitecturalMaterial('hub:wood', { color: '#cc905c', texture: 'woodPlank', repeatX: 1, repeatY: 1, roughness: 0.7 }),
    [],
  );
  const tvCaseMat = useMemo(
    () => getArchitecturalMaterial('hub:tvCase', { color: '#9c5d3a', texture: 'woodPlank', roughness: 0.64 }),
    [],
  );
  const concreteMat = useMemo(
    () => getArchitecturalMaterial('hub:concrete', { color: '#d4dadf', texture: 'stuccoWall', repeatX: 2, repeatY: 1, roughness: 0.8 }),
    [],
  );
  const terracottaMat = useMemo(
    () => getArchitecturalMaterial('hub:terracotta', { color: '#d96b48', texture: 'clayRoof', roughness: 0.68 }),
    [],
  );
  const bucketMat = useMemo(
    () => getTextileMaterial('hub:bucket', { color: '#2563eb', roughness: 0.52, bump: 'none' }),
    [],
  );
  const basketMat = useMemo(
    () => getTextileMaterial('hub:basket', { color: '#e2b578', roughness: 0.92, bump: 'linen' }),
    [],
  );

  // Batched wooden/laundry props, tiles, buttons, folded towels, snake-plant leaves, pegs
  const batchedBoxes = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];

    // Colorful folded felt towel stacks on top of the washing machine (around x=0, z=-7, y=4.35)
    const towelStack = [
      { x: -1.15, y: 4.42, z: -7.1, w: 0.95, h: 0.2, d: 0.75, c: '#f97316' },
      { x: -1.12, y: 4.63, z: -7.08, w: 0.9, h: 0.2, d: 0.72, c: '#facc15' },
      { x: -1.16, y: 4.83, z: -7.12, w: 0.84, h: 0.18, d: 0.68, c: '#38bdf8' },
      // Blue Brazilian sabão em pedra & soap box on top right of washer
      { x: 1.15, y: 4.46, z: -6.95, w: 0.56, h: 0.28, d: 0.34, c: '#2563eb' },
      { x: 1.35, y: 4.68, z: -7.45, w: 0.62, h: 0.72, d: 0.36, c: '#fb7185' },
    ];
    for (const t of towelStack) {
      items.push({ position: [t.x, t.y, t.z], scale: [t.w, t.h, t.d], color: t.c });
    }

    // Washer control buttons (colorful tactile pads on upper front face z ≈ -6.04)
    const btnColors = ['#ef4444', '#facc15', '#22c55e', '#38bdf8'];
    btnColors.forEach((c, idx) => {
      items.push({
        position: [0.45 + idx * 0.34, 3.85, -6.04],
        scale: [0.22, 0.2, 0.1],
        color: c,
      });
    });

    // Concrete washboard ribs on the West tanque (x = -9.4, z = -2.2)
    for (let i = 0; i < 6; i++) {
      items.push({
        position: [-9.22, 0.95 + i * 0.1, -2.55 + i * 0.06],
        rotation: [0.42, 0, 0],
        scale: [0.75, 0.05, 0.08],
        color: '#b5bec6',
      });
    }

    // Ironing board folded laundry stack at West (x = -9.5, z = 1.8)
    const ironStack = ['#fda4af', '#fde047', '#6ee7b7', '#a5b4fc'];
    ironStack.forEach((c, i) => {
      items.push({
        position: [-9.55, 1.38 + i * 0.15, 2.55],
        rotation: [0, (i - 1.5) * 0.08, 0],
        scale: [0.75, 0.13, 0.62],
        color: c,
      });
    });

    // Espada-de-São-Jorge (Brazilian snake plant blades) in West terracotta pot (-9.5, z = 4.6)
    const leafAngles = [-0.22, -0.08, 0.06, 0.18, -0.15, 0.12];
    leafAngles.forEach((ang, i) => {
      items.push({
        position: [-9.5 + (i % 3 - 1) * 0.16, 1.35 + (i % 2) * 0.18, 4.6 + (Math.floor(i / 3) - 0.5) * 0.18],
        rotation: [ang * 0.5, i * 0.55, ang],
        scale: [0.18, 1.1 + (i % 3) * 0.24, 0.05],
        color: i % 2 === 0 ? '#15803d' : '#4ade80',
      });
    });

    // Clothesline wooden clothespins (pregadores) along the back-east clothesline
    for (let i = 0; i < 7; i++) {
      const px = 3.2 + i * 0.82;
      const pz = -8.35 + Math.sin(i * 0.4) * 0.15;
      items.push({
        position: [px, 3.68, pz],
        scale: [0.09, 0.28, 0.09],
        color: '#eab308',
      });
    }

    // Low decorative terracotta curb stones along South & East rim (stays <= 0.22 tall!)
    for (let x = -8.2; x <= 8.2; x += 1.64) {
      items.push({
        position: [x, 0.08, 6.72],
        scale: [1.45, 0.16, 0.34],
        color: '#c96244',
      });
    }
    for (let z = -6.0; z <= 6.2; z += 1.55) {
      items.push({
        position: [8.72, 0.08, z],
        scale: [0.34, 0.16, 1.38],
        color: '#c96244',
      });
    }

    return items;
  }, []);

  // Batched felt puffs: overflowing socks in baskets, soap foam clusters, decorative buttons
  const batchedSpheres = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];
    // Overflowing colorful laundry puffs inside NE basket (x = 5.4, z = -7.2)
    const sockColors = ['#fb7185', '#facc15', '#38bdf8', '#a78bfa', '#34d399', '#fb923c'];
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const r = 0.22 + (i % 3) * 0.16;
      items.push({
        position: [5.4 + Math.cos(ang) * r, 1.05 + (i % 3) * 0.16, -7.2 + Math.sin(ang) * r],
        scale: [0.48, 0.36, 0.44],
        color: sockColors[i % sockColors.length],
      });
    }
    // Second laundry basket puffs at x = 7.4, z = -7.6
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      items.push({
        position: [7.4 + Math.cos(ang) * 0.3, 0.92 + (i % 2) * 0.18, -7.6 + Math.sin(ang) * 0.3],
        scale: [0.42, 0.34, 0.42],
        color: sockColors[(i + 2) % sockColors.length],
      });
    }
    return items;
  }, []);

  // Batched cylinders: clothesline posts, ironing board legs, stray floor buttons outside rim
  const batchedCylinders = useMemo<InstanceItem[]>(() => {
    return [
      // Clothesline poles (NE & far North)
      { position: [2.7, 2.0, -8.4], scale: [0.18, 4.0, 0.18], color: '#78716c' },
      { position: [8.4, 2.0, -8.3], scale: [0.18, 4.0, 0.18], color: '#78716c' },
      // Tanque support legs
      { position: [-9.9, 0.5, -2.9], scale: [0.22, 1.0, 0.22], color: '#b4bcc4' },
      { position: [-9.9, 0.5, -1.5], scale: [0.22, 1.0, 0.22], color: '#b4bcc4' },
      { position: [-8.9, 0.5, -2.9], scale: [0.22, 1.0, 0.22], color: '#b4bcc4' },
      { position: [-8.9, 0.5, -1.5], scale: [0.22, 1.0, 0.22], color: '#b4bcc4' },
      // Giant decorative sewing buttons resting flat on outer South-East rim
      { position: [8.6, 0.04, 5.2], scale: [0.62, 0.08, 0.62], color: '#f43f5e' },
      { position: [7.8, 0.04, 6.7], scale: [0.52, 0.08, 0.52], color: '#facc15' },
      { position: [-6.4, 0.04, 6.7], scale: [0.56, 0.08, 0.56], color: '#38bdf8' },
    ];
  }, []);

  return (
    <group name="chapter-0-laundry-static">
      <DioramaBase
        floorTexture={floorTex}
        floorColor="#ffffff"
        floorRoughness={0.82}
        apronColor="#5a3928"
        trimColor="#c45b3d"
        terraceColor="#d4956a"
        stitchColor="#fde68a"
        playBorderColor="#d97757"
        tagColor="#0ea5e9"
      />

      {/* Terracotta caquinho outer patio strips outside the playable tile square */}
      <mesh position={[-1.2, -0.005, -8.7]} receiveShadow>
        <boxGeometry args={[20.8, 0.02, 5.1]} />
        <meshStandardMaterial map={caquinhoTex ?? undefined} roughness={0.88} />
      </mesh>
      <mesh position={[-9.9, -0.005, -0.2]} receiveShadow>
        <boxGeometry args={[3.4, 0.02, 12.6]} />
        <meshStandardMaterial map={caquinhoTex ?? undefined} roughness={0.88} />
      </mesh>

      {/* Flush braided cotton oval rug inside playable hub (y <= 0.022, completely walkable!) */}
      <group position={[0, 0.012, 0.4]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[3.15, 36]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[2.55, 36]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.95, 36]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[1.25, 32]} />
          <meshStandardMaterial color="#fb7185" roughness={0.95} />
        </mesh>
      </group>

      {/* Cozy North & West Brazilian quintal backdrop half-walls */}
      <group position={[0, 0, -9.85]}>
        <mesh position={[-6.4, 1.9, 0]} castShadow receiveShadow material={wallMat}>
          <boxGeometry args={[8.6, 3.8, 0.45]} />
        </mesh>
        <mesh position={[-6.4, 0.65, 0.24]} receiveShadow material={wainscotMat}>
          <boxGeometry args={[8.6, 1.3, 0.08]} />
        </mesh>
        <mesh position={[5.6, 1.7, 0]} castShadow receiveShadow material={wallMat}>
          <boxGeometry args={[6.8, 3.4, 0.45]} />
        </mesh>
        <mesh position={[5.6, 0.65, 0.24]} receiveShadow material={wainscotMat}>
          <boxGeometry args={[6.8, 1.3, 0.08]} />
        </mesh>
        {/* Terracotta roof coping along back wall */}
        <mesh position={[-6.4, 3.9, 0.05]} castShadow material={terracottaMat}>
          <boxGeometry args={[8.9, 0.24, 0.72]} />
        </mesh>
        <mesh position={[5.6, 3.5, 0.05]} castShadow material={terracottaMat}>
          <boxGeometry args={[7.1, 0.24, 0.72]} />
        </mesh>
      </group>

      {/* West garden wall */}
      <group position={[-10.9, 0, -1.6]}>
        <mesh position={[0, 1.75, 0]} castShadow receiveShadow material={wallMat}>
          <boxGeometry args={[0.45, 3.5, 16.2]} />
        </mesh>
        <mesh position={[0.24, 0.65, 0]} receiveShadow material={wainscotMat}>
          <boxGeometry args={[0.08, 1.3, 16.0]} />
        </mesh>
        <mesh position={[0.05, 3.6, 0]} castShadow material={terracottaMat}>
          <boxGeometry args={[0.72, 0.24, 16.4]} />
        </mesh>
      </group>

      {/* === ICONIC GIANT PORTAL WASHING MACHINE at x = 0, z = -7 === */}
      <group position={[0, 0, -7]} name="portal-washing-machine">
        {/* Rubber leveling feet */}
        {[-1.55, 1.55].map((fx) =>
          [-0.72, 0.72].map((fz) => (
            <mesh key={`${fx}-${fz}`} position={[fx, 0.14, fz]} castShadow material={concreteMat}>
              <cylinderGeometry args={[0.22, 0.26, 0.28, 12]} />
            </mesh>
          )),
        )}
        {/* Main enameled cabinet (depth 1.88 -> front strictly at z = -6.06, outside playable edge) */}
        <mesh position={[0, 2.24, 0]} castShadow receiveShadow material={washerBodyMat}>
          <boxGeometry args={[3.9, 4.05, 1.88]} />
        </mesh>
        {/* Top wooden textile countertop */}
        <mesh position={[0, 4.3, 0.0]} castShadow receiveShadow material={woodMat}>
          <boxGeometry args={[4.08, 0.16, 1.98]} />
        </mesh>
        {/* Blue stitched control fascia strip */}
        <mesh position={[0, 3.84, 0.95]} castShadow material={washerTrimMat}>
          <boxGeometry args={[3.72, 0.62, 0.08]} />
        </mesh>
        {/* Soap dispenser drawer on upper left */}
        <mesh position={[-1.2, 3.84, 1.0]} castShadow material={washerBodyMat}>
          <boxGeometry args={[1.05, 0.42, 0.1]} />
        </mesh>
        <mesh position={[-1.2, 3.74, 1.06]} material={chromeMat}>
          <boxGeometry args={[0.56, 0.08, 0.05]} />
        </mesh>
        {/* Center rotary cycle dial */}
        <mesh position={[-0.12, 3.84, 1.01]} rotation={[Math.PI / 2, 0, 0]} material={chromeMat}>
          <cylinderGeometry args={[0.26, 0.28, 0.14, 18]} />
        </mesh>
        {/* Giant Portal Door Outer Chrome Ring */}
        <mesh position={[0, 1.98, 0.96]} castShadow material={chromeMat}>
          <torusGeometry args={[1.38, 0.18, 16, 36]} />
        </mesh>
        {/* Inner Rubber Gasket */}
        <mesh position={[0, 1.98, 0.94]}>
          <torusGeometry args={[1.18, 0.1, 12, 32]} />
          <meshStandardMaterial color="#334155" roughness={0.9} />
        </mesh>
        {/* Door Hinge & Latch Handle */}
        <mesh position={[-1.54, 1.98, 0.98]} material={chromeMat}>
          <boxGeometry args={[0.24, 0.56, 0.16]} />
        </mesh>
        <mesh position={[1.48, 1.98, 1.04]} material={washerTrimMat}>
          <boxGeometry args={[0.22, 0.68, 0.14]} />
        </mesh>
        {/* Low welcome mat right in front of washing machine (flush y = 0.015) */}
        <mesh position={[0, 0.015, 1.38]} receiveShadow>
          <boxGeometry args={[3.2, 0.03, 0.72]} />
          <meshStandardMaterial color="#0284c7" roughness={0.92} />
        </mesh>
      </group>

      {/* === RETRO BRAZILIAN CRT TELEVISION (NW at x=-5.6, z=-7.4) === */}
      <group position={[-5.6, 0, -7.4]} rotation={[0, 0.32, 0]} name="retro-crt-tv">
        {/* Retro wooden rack / aparador */}
        <mesh position={[0, 0.56, 0]} castShadow receiveShadow material={woodMat}>
          <boxGeometry args={[2.3, 1.12, 1.45]} />
        </mesh>
        {/* Crocheted lace doily (toalhinha de crochê) draping on top */}
        <mesh position={[0, 1.135, 0.08]} receiveShadow>
          <boxGeometry args={[2.0, 0.03, 1.25]} />
          <meshStandardMaterial color="#fffbeb" roughness={0.95} />
        </mesh>
        {/* CRT Cabinet */}
        <mesh position={[0, 1.92, -0.05]} castShadow receiveShadow material={tvCaseMat}>
          <boxGeometry args={[1.95, 1.52, 1.32]} />
        </mesh>
        {/* Screen Bezel */}
        <mesh position={[-0.14, 1.94, 0.62]}>
          <boxGeometry args={[1.42, 1.18, 0.08]} />
          <meshStandardMaterial color="#1f2937" roughness={0.7} />
        </mesh>
        {/* Glowing Color-Bars CRT Screen */}
        <mesh position={[-0.14, 1.94, 0.67]}>
          <planeGeometry args={[1.26, 1.02]} />
          <meshStandardMaterial
            map={tvTex ?? undefined}
            emissive="#ffffff"
            emissiveMap={tvTex ?? undefined}
            emissiveIntensity={0.48}
            roughness={0.22}
          />
        </mesh>
        {/* Side Channel Knobs & Speaker Grille */}
        <mesh position={[0.74, 2.22, 0.65]} rotation={[Math.PI / 2, 0, 0]} material={chromeMat}>
          <cylinderGeometry args={[0.11, 0.11, 0.1, 14]} />
        </mesh>
        <mesh position={[0.74, 1.9, 0.65]} rotation={[Math.PI / 2, 0, 0]} material={chromeMat}>
          <cylinderGeometry args={[0.11, 0.11, 0.1, 14]} />
        </mesh>
        {/* Rabbit-ear V-antenna */}
        <mesh position={[0, 2.75, 0]} material={chromeMat}>
          <cylinderGeometry args={[0.12, 0.16, 0.16, 10]} />
        </mesh>
        <mesh position={[-0.36, 3.22, 0]} rotation={[0, 0, 0.42]} material={chromeMat}>
          <cylinderGeometry args={[0.025, 0.025, 1.05, 8]} />
        </mesh>
        <mesh position={[0.38, 3.22, 0]} rotation={[0, 0, -0.42]} material={chromeMat}>
          <cylinderGeometry args={[0.025, 0.025, 1.05, 8]} />
        </mesh>
        {/* Iconic Brazilian Bombril steel-wool tuft perched on the antenna tip */}
        <mesh position={[0.59, 3.7, 0]} castShadow>
          <sphereGeometry args={[0.16, 10, 10]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.95} />
        </mesh>
      </group>

      {/* === WEST LAUNDRY PROPS: Tanque, Bucket, Ironing Board, Snake Plant === */}
      {/* Concrete Brazilian Tanque (x = -9.4, z = -2.2) */}
      <group position={[-9.4, 0, -2.2]}>
        <mesh position={[0, 1.15, 0]} castShadow receiveShadow material={concreteMat}>
          <boxGeometry args={[1.28, 0.56, 1.85]} />
        </mesh>
        {/* Inner soapy water basin */}
        <mesh position={[0.06, 1.44, 0.35]}>
          <boxGeometry args={[0.92, 0.05, 0.78]} />
          <meshStandardMaterial color="#7dd3fc" roughness={0.25} />
        </mesh>
        {/* Brass wall faucet */}
        <mesh position={[-0.42, 1.72, 0.35]} rotation={[0, 0, Math.PI / 2]} material={chromeMat}>
          <cylinderGeometry args={[0.06, 0.06, 0.42, 10]} />
        </mesh>
      </group>

      {/* Blue Laundry Bucket (Balde Azul) */}
      <mesh position={[-9.1, 0.44, -0.4]} castShadow receiveShadow material={bucketMat}>
        <cylinderGeometry args={[0.46, 0.34, 0.88, 16]} />
      </mesh>

      {/* Wooden Ironing Board + Stitched Retro Iron (x = -9.5, z = 2.0) */}
      <group position={[-9.5, 0, 2.0]}>
        <mesh position={[0, 1.24, 0]} castShadow receiveShadow material={wallMat}>
          <boxGeometry args={[0.95, 0.14, 2.55]} />
        </mesh>
        <mesh position={[0, 0.62, -0.65]} rotation={[0.35, 0, 0]} castShadow material={woodMat}>
          <boxGeometry args={[0.1, 1.35, 0.1]} />
        </mesh>
        <mesh position={[0, 0.62, 0.65]} rotation={[-0.35, 0, 0]} castShadow material={woodMat}>
          <boxGeometry args={[0.1, 1.35, 0.1]} />
        </mesh>
        {/* Miniature teal iron */}
        <mesh position={[0.05, 1.44, -0.55]} castShadow>
          <boxGeometry args={[0.38, 0.22, 0.62]} />
          <meshStandardMaterial color="#14b8a6" roughness={0.45} />
        </mesh>
      </group>

      {/* Terracotta Pot for Espada-de-São-Jorge (x = -9.5, z = 4.6) */}
      <mesh position={[-9.5, 0.46, 4.6]} castShadow receiveShadow material={terracottaMat}>
        <cylinderGeometry args={[0.54, 0.38, 0.92, 14]} />
      </mesh>

      {/* === NORTH-EAST LAUNDRY BASKETS & THREAD SPOOLS === */}
      <mesh position={[5.4, 0.52, -7.2]} castShadow receiveShadow material={basketMat}>
        <cylinderGeometry args={[0.85, 0.68, 1.04, 16]} />
      </mesh>
      <mesh position={[7.4, 0.46, -7.6]} castShadow receiveShadow material={basketMat}>
        <cylinderGeometry args={[0.7, 0.56, 0.92, 16]} />
      </mesh>
      <ThreadSpool position={[3.4, 0, -7.2]} radius={0.52} height={1.15} threadColor="#ec4899" />
      <ThreadSpool position={[-8.8, 0, -6.9]} radius={0.58} height={1.35} threadColor="#facc15" />

      {/* Clothesline string spanning NE */}
      <mesh position={[5.55, 3.72, -8.35]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.022, 5.7, 6]} />
        <meshStandardMaterial color="#fef3c7" roughness={0.9} />
      </mesh>

      <InstancedBoxes items={batchedBoxes} finish="felt" />
      <InstancedSpheres items={batchedSpheres} finish="felt" />
      <InstancedCylinders items={batchedCylinders} finish="linen" />
    </group>
  );
});
LaundryHubStatic.displayName = 'LaundryHubStatic';

export const LaundryHub: React.FC<ChapterSceneProps> = ({ time }) => {
  const portalTex = useMemo(() => getTexture('portalVortex', 1, 1), []);
  const vortexRef = useRef<THREE.Mesh>(null);
  const swirlGroupRef = useRef<THREE.Group>(null);
  const washerHumRef = useRef<THREE.Group>(null);
  const laundryLineRef = useRef<THREE.Group>(null);
  const bubblesRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + time;
    if (vortexRef.current) {
      vortexRef.current.rotation.z = -t * 1.45;
      const pulse = 1 + Math.sin(t * 2.6) * 0.04;
      vortexRef.current.scale.set(pulse, pulse, 1);
    }
    if (swirlGroupRef.current) {
      swirlGroupRef.current.rotation.z = t * 2.1;
    }
    if (washerHumRef.current) {
      // Gentle magical shimmer halo around the portal
      const s = 1 + Math.sin(t * 3.2) * 0.05;
      washerHumRef.current.scale.set(s, s, 1);
    }
    if (laundryLineRef.current) {
      laundryLineRef.current.children.forEach((child, idx) => {
        child.rotation.x = Math.sin(t * 2.1 + idx * 0.9) * 0.16;
        child.rotation.z = Math.cos(t * 1.5 + idx * 0.7) * 0.05;
      });
    }
    if (bubblesRef.current) {
      bubblesRef.current.children.forEach((child, idx) => {
        const cycle = (t * 0.45 + idx * 0.27) % 1;
        child.position.y = 1.55 + cycle * 1.4;
        child.position.x = -9.35 + Math.sin(t * 1.6 + idx * 1.9) * 0.22;
        const sc = Math.sin(cycle * Math.PI) * (0.14 + (idx % 3) * 0.05);
        child.scale.setScalar(Math.max(0.001, sc));
      });
    }
  });

  const hangingItems = useMemo(
    () => [
      { x: 3.35, w: 0.65, h: 0.95, color: '#fb7185' },
      { x: 4.25, w: 0.34, h: 0.62, color: '#facc15' },
      { x: 4.95, w: 0.72, h: 1.05, color: '#38bdf8' },
      { x: 5.9, w: 0.36, h: 0.66, color: '#a78bfa' },
      { x: 6.65, w: 0.68, h: 0.92, color: '#34d399' },
      { x: 7.55, w: 0.34, h: 0.6, color: '#fb923c' },
    ],
    [],
  );

  return (
    <group name="chapter-0-laundry-hub">
      <LaundryHubStatic />

      {/* Animated Portal Vortex inside the Giant Washing Machine (x = 0, z = -7) */}
      <group position={[0, 1.98, -6.04]}>
        <mesh ref={vortexRef}>
          <circleGeometry args={[1.14, 32]} />
          <meshStandardMaterial
            map={portalTex ?? undefined}
            emissive="#38bdf8"
            emissiveMap={portalTex ?? undefined}
            emissiveIntensity={0.85}
            roughness={0.2}
          />
        </mesh>

        {/* Swirling stray felt socks caught inside the washing machine vortex */}
        <group ref={swirlGroupRef} position={[0, 0, 0.06]}>
          <mesh position={[0.52, 0.15, 0]} rotation={[0, 0, 0.6]}>
            <boxGeometry args={[0.28, 0.16, 0.08]} />
            <meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={0.35} />
          </mesh>
          <mesh position={[-0.45, -0.28, 0]} rotation={[0, 0, -0.8]}>
            <boxGeometry args={[0.26, 0.15, 0.08]} />
            <meshStandardMaterial color="#fb7185" emissive="#fb7185" emissiveIntensity={0.35} />
          </mesh>
          <mesh position={[0.05, -0.56, 0]} rotation={[0, 0, 1.4]}>
            <boxGeometry args={[0.24, 0.14, 0.08]} />
            <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={0.35} />
          </mesh>
        </group>

        {/* Subtle glowing portal ring */}
        <group ref={washerHumRef} position={[0, 0, 0.08]}>
          <mesh>
            <ringGeometry args={[1.08, 1.2, 32]} />
            <meshBasicMaterial color="#7dd3fc" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </group>

      {/* Fluttering clothes & socks on the NE clothesline */}
      <group ref={laundryLineRef}>
        {hangingItems.map((item, idx) => (
          <group key={idx} position={[item.x, 3.68, -8.35]}>
            <mesh position={[0, -item.h * 0.5, 0]} castShadow>
              <boxGeometry args={[item.w, item.h, 0.07]} />
              <meshStandardMaterial color={item.color} roughness={0.92} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Rising soap bubbles over the West tanque */}
      <group ref={bubblesRef}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[-9.35, 1.6, -1.85 + (i % 2) * 0.25]}>
            <sphereGeometry args={[1, 10, 10]} />
            <meshStandardMaterial
              color="#e0f2fe"
              emissive="#bae6fd"
              emissiveIntensity={0.3}
              transparent
              opacity={0.72}
              roughness={0.15}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
};
