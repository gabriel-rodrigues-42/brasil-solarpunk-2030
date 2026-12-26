import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getArchitecturalMaterial, getTextileMaterial, getUnitBoxGeometry } from '../materials';
import {
  DioramaBase,
  InstancedBoxes,
  InstancedCones,
  InstancedCylinders,
} from '../primitives';
import { getTexture } from '../textures';
import type { ChapterSceneProps, InstanceItem } from '../types';

const FloodedStreetStatic: React.FC = React.memo(() => {
  const cobbleTex = useMemo(() => getTexture('wetCobble', 5, 4), []);

  const sidewalkMat = useMemo(
    () => getArchitecturalMaterial('flood:sidewalk', { color: '#c4ccd4', texture: 'stuccoWall', repeatX: 4, repeatY: 1, roughness: 0.76 }),
    [],
  );
  const roofMat = useMemo(
    () => getArchitecturalMaterial('flood:roof', { color: '#e26a48', texture: 'clayRoof', repeatX: 2, repeatY: 1, roughness: 0.65 }),
    [],
  );
  const trimMat = useMemo(
    () => getTextileMaterial('flood:trim', { color: '#fff4df', roughness: 0.72, bump: 'linen' }),
    [],
  );
  const aoStripMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#102436',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    [],
  );
  const windowMat = useMemo(
    () =>
      getArchitecturalMaterial('flood:window', {
        color: '#ffffff',
        texture: 'litWindow',
        roughness: 0.16,
        metalness: 0.14,
        emissive: '#ffb84d',
        emissiveIntensity: 0.52,
      }),
    [],
  );
  const houseCoral = useMemo(
    () => getArchitecturalMaterial('flood:coral', { color: '#f3846f', texture: 'stuccoWall', roughness: 0.76 }),
    [],
  );
  const houseOchre = useMemo(
    () => getArchitecturalMaterial('flood:ochre', { color: '#f0bc2e', texture: 'stuccoWall', roughness: 0.76 }),
    [],
  );
  const houseMint = useMemo(
    () => getArchitecturalMaterial('flood:mint', { color: '#6ee7b7', texture: 'stuccoWall', roughness: 0.76 }),
    [],
  );
  const houseBlue = useMemo(
    () => getArchitecturalMaterial('flood:blue', { color: '#64a8f8', texture: 'stuccoWall', roughness: 0.76 }),
    [],
  );
  const housePink = useMemo(
    () => getArchitecturalMaterial('flood:pink', { color: '#f47bb9', texture: 'stuccoWall', roughness: 0.76 }),
    [],
  );
  const roundBox = useMemo(() => getUnitBoxGeometry(), []);
  const poleMat = useMemo(
    () => getTextileMaterial('flood:pole', { color: '#9ca3af', roughness: 0.72, bump: 'felt' }),
    [],
  );
  const carMat = useMemo(
    () => getTextileMaterial('flood:car', { color: '#14b8a6', roughness: 0.24, metalness: 0.28, bump: 'none' }),
    [],
  );

  // Batched wooden pallet walkways (flush y<=0.022), warm glowing sobrado windows, stacked plastic boteco chairs, curbs
  const batchedBoxes = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];

    // 1) Flat wooden pallet stepping boardwalks across the wet street (completely flush & traversable)
    const pallets: [number, number, number][] = [
      [-5.2, 0.012, -2.2],
      [-2.2, 0.012, -1.6],
      [1.0, 0.012, -2.0],
      [4.2, 0.012, -1.2],
      [-4.0, 0.012, 2.4],
      [-0.6, 0.012, 2.8],
      [2.8, 0.012, 2.2],
    ];
    for (const [px, py, pz] of pallets) {
      items.push({ position: [px, py, pz], scale: [2.1, 0.024, 1.45], color: '#a87444' });
      items.push({ position: [px, py + 0.008, pz - 0.42], scale: [2.05, 0.012, 0.2], color: '#8f5f34' });
      items.push({ position: [px, py + 0.008, pz + 0.42], scale: [2.05, 0.012, 0.2], color: '#8f5f34' });
    }

    // 2) Warm glowing shuttered windows across the North & West Brazilian sobrados
    const northWindows: [number, number, number][] = [
      [-7.4, 2.8, -7.84],
      [-5.8, 2.8, -7.84],
      [-7.4, 1.35, -7.84],
      [-2.6, 3.15, -7.84],
      [-1.0, 3.15, -7.84],
      [-2.6, 1.55, -7.84],
      [1.6, 2.65, -7.84],
      [3.0, 2.65, -7.84],
    ];
    for (const [wx, wy, wz] of northWindows) {
      items.push({ position: [wx - 0.46, wy, wz + 0.02], scale: [0.22, 0.98, 0.1], color: '#1d4ed8' });
      items.push({ position: [wx + 0.46, wy, wz + 0.02], scale: [0.22, 0.98, 0.1], color: '#1d4ed8' });
    }

    // West sobrado shutter accents facing East
    const westWindows: [number, number, number][] = [
      [-9.34, 2.75, -4.4],
      [-9.34, 2.75, -2.8],
      [-9.34, 2.6, 0.4],
      [-9.34, 2.6, 2.0],
      [-9.34, 1.45, 2.0],
    ];
    for (const [wx, wy, wz] of westWindows) {
      items.push({ position: [wx, wy, wz - 0.44], scale: [0.1, 0.94, 0.18], color: '#1d4ed8' });
      items.push({ position: [wx, wy, wz + 0.44], scale: [0.1, 0.94, 0.18], color: '#1d4ed8' });
    }

    // 3) Striped red-and-white boteco awning slats at x = 2.3, z = -7.2
    for (let s = 0; s < 6; s++) {
      items.push({
        position: [1.05 + s * 0.5, 2.05, -7.28],
        rotation: [0.35, 0, 0],
        scale: [0.5, 0.08, 1.25],
        color: s % 2 === 0 ? '#dc2626' : '#f8fafc',
      });
    }

    // 4) Iconic stacked white plastic monoblock chairs saved on the dry boteco porch
    for (let st = 0; st < 4; st++) {
      items.push({
        position: [3.85, 0.58 + st * 0.18, -7.1],
        scale: [0.46, 0.14, 0.46],
        color: '#f1f5f9',
      });
    }

    // 5) Low wet storm drain grate & curb stones along South & East rim
    for (let i = 0; i < 10; i++) {
      items.push({
        position: [-7.4 + i * 1.64, 0.07, 6.7],
        scale: [1.5, 0.14, 0.3],
        color: '#64748b',
      });
    }

    return items;
  }, []);

  // Colorful tilted umbrellas tucked along the stoops
  const umbrellas = useMemo<InstanceItem[]>(
    () => [
      { position: [-4.4, 1.15, -7.0], rotation: [0.22, 0, 0.18], scale: [1.2, 0.42, 1.2], color: '#facc15' },
      { position: [-8.65, 1.15, -1.2], rotation: [0.15, 0, -0.24], scale: [1.15, 0.4, 1.15], color: '#fb7185' },
      { position: [-8.65, 1.12, 3.8], rotation: [-0.15, 0, -0.2], scale: [1.15, 0.4, 1.15], color: '#38bdf8' },
    ],
    [],
  );

  // Utility pole, streetlamp, and bus shelter supports
  const cylinders = useMemo<InstanceItem[]>(
    () => [
      { position: [-4.6, 2.5, -7.35], scale: [0.24, 5.0, 0.24], color: '#94a3b8' },
      { position: [5.2, 1.5, -7.8], scale: [0.12, 3.0, 0.12], color: '#475569' },
      { position: [7.6, 1.5, -7.8], scale: [0.12, 3.0, 0.12], color: '#475569' },
      { position: [8.3, 2.3, -7.2], scale: [0.16, 4.6, 0.16], color: '#64748b' },
    ],
    [],
  );

  return (
    <group name="chapter-3-flood-static">
      <DioramaBase
        floorTexture={cobbleTex}
        floorColor="#cfdbe6"
        floorRoughness={0.42}
        apronColor="#1e3a4c"
        trimColor="#335c75"
        terraceColor="#2a7b8f"
        stitchColor="#7dd3fc"
        playBorderColor="#38bdf8"
        tagColor="#facc15"
      />

      {/* Shallow glistening turquoise rainwater sheen across outer gutters & low puddles (y = 0.005) */}
      <mesh position={[0, 0.005, 0.15]} receiveShadow>
        <boxGeometry args={[15.7, 0.008, 11.7]} />
        <meshStandardMaterial
          color="#22a6b3"
          roughness={0.14}
          metalness={0.12}
          transparent
          opacity={0.44}
        />
      </mesh>

      {/* Raised dry North & West Sidewalks */}
      <mesh position={[-1.4, 0.2, -7.6]} receiveShadow material={sidewalkMat}>
        <boxGeometry args={[19.2, 0.4, 2.6]} />
      </mesh>
      <mesh position={[-9.6, 0.2, -0.6]} receiveShadow material={sidewalkMat}>
        <boxGeometry args={[2.8, 0.4, 13.4]} />
      </mesh>

      {/* === ROW OF COLORFUL BRAZILIAN SOBRADOS ALONG NORTH (z = -9.2) === */}
      {/* Ground contact AO along north & west building bases */}
      <mesh position={[-2.2, 0.415, -7.75]} rotation={[-Math.PI / 2, 0, 0]} material={aoStripMat}>
        <planeGeometry args={[13.6, 0.95]} />
      </mesh>
      <mesh position={[-9.25, 0.415, -1.1]} rotation={[-Math.PI / 2, 0, 0]} material={aoStripMat}>
        <planeGeometry args={[0.95, 10.6]} />
      </mesh>

      {/* Sobrado 1: Warm Coral */}
      <group position={[-6.6, 0.4, -9.1]}>
        <mesh position={[0, 1.85, 0]} scale={[3.7, 3.7, 2.4]} geometry={roundBox} castShadow receiveShadow material={houseCoral} />
        <mesh position={[0, 3.66, 0.08]} scale={[3.82, 0.16, 2.52]} geometry={roundBox} castShadow material={trimMat} />
        <mesh position={[0, 3.92, 0.12]} rotation={[0.18, 0, 0]} scale={[4.05, 0.36, 2.8]} geometry={roundBox} castShadow material={roofMat} />
        {[-0.8, 0.8].map((wx) => (
          <mesh key={wx} position={[wx, 2.4, 1.21]} material={windowMat}>
            <planeGeometry args={[0.74, 0.92]} />
          </mesh>
        ))}
        <mesh position={[-0.8, 0.95, 1.21]} material={windowMat}>
          <planeGeometry args={[0.74, 0.92]} />
        </mesh>
      </group>

      {/* Sobrado 2: Sunny Mustard Ochre */}
      <group position={[-1.8, 0.4, -9.15]}>
        <mesh position={[0, 2.15, 0]} scale={[4.4, 4.3, 2.5]} geometry={roundBox} castShadow receiveShadow material={houseOchre} />
        <mesh position={[0, 4.26, 0.08]} scale={[4.52, 0.16, 2.62]} geometry={roundBox} castShadow material={trimMat} />
        <mesh position={[0, 4.52, 0.12]} rotation={[0.18, 0, 0]} scale={[4.75, 0.38, 2.9]} geometry={roundBox} castShadow material={roofMat} />
        {[-0.8, 0.8].map((wx) => (
          <mesh key={wx} position={[wx, 2.75, 1.26]} material={windowMat}>
            <planeGeometry args={[0.76, 0.94]} />
          </mesh>
        ))}
        <mesh position={[-0.8, 1.15, 1.26]} material={windowMat}>
          <planeGeometry args={[0.76, 0.94]} />
        </mesh>
      </group>

      {/* Sobrado 3: Mint Corner Boteco */}
      <group position={[2.3, 0.4, -9.1]}>
        <mesh position={[0, 1.75, 0]} scale={[3.4, 3.5, 2.4]} geometry={roundBox} castShadow receiveShadow material={houseMint} />
        <mesh position={[0, 3.46, 0.08]} scale={[3.52, 0.16, 2.52]} geometry={roundBox} castShadow material={trimMat} />
        <mesh position={[0, 3.72, 0.12]} rotation={[0.18, 0, 0]} scale={[3.75, 0.36, 2.8]} geometry={roundBox} castShadow material={roofMat} />
        {[-0.7, 0.7].map((wx) => (
          <mesh key={wx} position={[wx, 2.25, 1.21]} material={windowMat}>
            <planeGeometry args={[0.74, 0.9]} />
          </mesh>
        ))}
      </group>

      {/* === WEST COLORFUL SOBRADOS (x = -10.5) === */}
      <group position={[-10.45, 0.4, -3.6]}>
        <mesh position={[0, 1.85, 0]} scale={[2.1, 3.7, 4.4]} geometry={roundBox} castShadow receiveShadow material={houseBlue} />
        <mesh position={[0.06, 3.66, 0]} scale={[2.22, 0.16, 4.52]} geometry={roundBox} castShadow material={trimMat} />
        <mesh position={[0.12, 3.92, 0]} rotation={[0, 0, -0.18]} scale={[2.55, 0.36, 4.75]} geometry={roundBox} castShadow material={roofMat} />
        {[-0.8, 0.8].map((wz) => (
          <mesh key={wz} position={[1.07, 2.35, wz]} rotation={[0, Math.PI / 2, 0]} material={windowMat}>
            <planeGeometry args={[0.74, 0.92]} />
          </mesh>
        ))}
      </group>
      <group position={[-10.45, 0.4, 1.3]}>
        <mesh position={[0, 1.7, 0]} scale={[2.1, 3.4, 4.4]} geometry={roundBox} castShadow receiveShadow material={housePink} />
        <mesh position={[0.06, 3.36, 0]} scale={[2.22, 0.16, 4.52]} geometry={roundBox} castShadow material={trimMat} />
        <mesh position={[0.12, 3.62, 0]} rotation={[0, 0, -0.18]} scale={[2.55, 0.36, 4.75]} geometry={roundBox} castShadow material={roofMat} />
        {[-0.8, 0.8].map((wz) => (
          <mesh key={wz} position={[1.09, 2.2, wz]} rotation={[0, Math.PI / 2, 0]} material={windowMat}>
            <planeGeometry args={[0.74, 0.92]} />
          </mesh>
        ))}
        <mesh position={[1.09, 1.05, 0.7]} rotation={[0, Math.PI / 2, 0]} material={windowMat}>
          <planeGeometry args={[0.74, 0.92]} />
        </mesh>
      </group>

      {/* Utility Pole Transformer Box */}
      <mesh position={[-4.6, 4.15, -7.35]} castShadow material={poleMat}>
        <boxGeometry args={[1.35, 0.22, 0.22]} />
      </mesh>
      <mesh position={[-4.95, 3.65, -7.1]} castShadow>
        <cylinderGeometry args={[0.26, 0.26, 0.65, 12]} />
        <meshStandardMaterial color="#64748b" roughness={0.7} />
      </mesh>

      {/* === BUS STOP SHELTER & SUBMERGED VINTAGE BEETLE ROOF AT NE === */}
      <group position={[6.4, 0.4, -8.3]}>
        <mesh position={[0, 2.55, 0.45]} rotation={[0.1, 0, 0]} castShadow>
          <boxGeometry args={[3.0, 0.14, 1.6]} />
          <meshStandardMaterial color="#334155" roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.55, 0.25]} castShadow>
          <boxGeometry args={[2.2, 0.18, 0.52]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.75} />
        </mesh>
      </group>

      {/* Cute Turquoise Vintage Car Roof peeking out of the NE flooded gutter (x = 6.2, z = -6.7) */}
      <group position={[6.2, 0.18, -6.7]} rotation={[0.06, -0.35, -0.05]}>
        <mesh position={[0, 0.28, 0]} castShadow material={carMat}>
          <boxGeometry args={[2.1, 0.52, 1.25]} />
        </mesh>
        <mesh position={[-0.08, 0.66, 0]} castShadow material={carMat}>
          <sphereGeometry args={[0.68, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        </mesh>
        {/* Tiny headlights */}
        <mesh position={[1.05, 0.34, 0.38]}>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.8} />
        </mesh>
        <mesh position={[1.05, 0.34, -0.38]}>
          <sphereGeometry args={[0.11, 10, 10]} />
          <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={0.8} />
        </mesh>
      </group>

      {/* Glowing Amber Streetlamp Globe at NE */}
      <mesh position={[8.3, 4.65, -7.2]}>
        <sphereGeometry args={[0.3, 12, 12]} />
        <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={1.1} />
      </mesh>

      <InstancedBoxes items={batchedBoxes} finish="linen" />
      <InstancedCones items={umbrellas} finish="felt" />
      <InstancedCylinders items={cylinders} finish="metal" />
    </group>
  );
});
FloodedStreetStatic.displayName = 'FloodedStreetStatic';

export const FloodedStreet: React.FC<ChapterSceneProps> = ({ time }) => {
  const ripplesRef = useRef<THREE.Group>(null);
  const boatsRef = useRef<THREE.Group>(null);
  const rainRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + time;
    if (ripplesRef.current) {
      ripplesRef.current.children.forEach((child, idx) => {
        const phase = (t * 0.65 + idx * 0.23) % 1;
        const sc = 0.25 + phase * 1.45;
        child.scale.set(sc, sc, 1);
        const mesh = child as THREE.Mesh;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - phase) * 0.55;
      });
    }
    if (boatsRef.current) {
      boatsRef.current.children.forEach((boat, idx) => {
        boat.position.y = 0.08 + Math.sin(t * 2.4 + idx * 2.1) * 0.04;
        boat.rotation.z = Math.sin(t * 1.9 + idx * 1.5) * 0.14;
        boat.rotation.y = idx * 1.2 + Math.sin(t * 0.7 + idx) * 0.25;
      });
    }
    if (rainRef.current) {
      rainRef.current.children.forEach((drop, idx) => {
        const fall = (t * 2.6 + idx * 0.19) % 1;
        drop.position.y = 5.4 - fall * 5.2;
      });
    }
  });

  const rippleCoords = useMemo<[number, number][]>(
    () => [
      [-5.6, 0.4],
      [-1.4, -3.5],
      [2.6, -0.4],
      [5.8, 3.2],
      [-2.8, 4.1],
      [1.2, 4.4],
    ],
    [],
  );

  return (
    <group name="chapter-3-flooded-street">
      <FloodedStreetStatic />

      {/* Expanding water ripple rings flush on the flooded street */}
      <group ref={ripplesRef}>
        {rippleCoords.map(([rx, rz], idx) => (
          <mesh key={idx} position={[rx, 0.018, rz]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.42, 0.52, 24]} />
            <meshBasicMaterial color="#e0f2fe" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>

      {/* Bobbing folded white paper boats (Barquinhos de papel) along the outer gutters */}
      <group ref={boatsRef}>
        {[
          [-7.2, -6.3],
          [3.6, -6.35],
          [-8.2, 4.8],
        ].map(([bx, bz], idx) => (
          <group key={idx} position={[bx, 0.08, bz]}>
            <mesh castShadow>
              <boxGeometry args={[0.56, 0.12, 0.26]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.16, 0]} castShadow>
              <coneGeometry args={[0.16, 0.28, 4]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.85} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Subtle stitched raindrop glints near perimeter lamps */}
      <group ref={rainRef}>
        {[
          [-6.2, -7.2],
          [-2.0, -7.4],
          [2.4, -7.1],
          [7.8, -6.8],
          [-8.8, -2.5],
          [-8.8, 2.2],
        ].map(([rx, rz], idx) => (
          <mesh key={idx} position={[rx, 3.0, rz]}>
            <boxGeometry args={[0.03, 0.55, 0.03]} />
            <meshBasicMaterial color="#bae6fd" transparent opacity={0.42} />
          </mesh>
        ))}
      </group>
    </group>
  );
};
