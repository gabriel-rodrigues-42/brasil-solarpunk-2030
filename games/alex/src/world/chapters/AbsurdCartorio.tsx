import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getArchitecturalMaterial, getTextileMaterial } from '../materials';
import {
  DioramaBase,
  InstancedBoxes,
  InstancedCylinders,
} from '../primitives';
import { getTexture } from '../textures';
import type { ChapterSceneProps, InstanceItem } from '../types';

const AbsurdCartorioStatic: React.FC = React.memo(() => {
  const floorTex = useMemo(() => getTexture('granilite', 4, 3), []);
  const queueTex = useMemo(() => getTexture('queueSign', 1, 1), []);

  const sageWallMat = useMemo(
    () => getArchitecturalMaterial('cart:sage', { color: '#d4ddd0', texture: 'stuccoWall', repeatX: 3, repeatY: 1, roughness: 0.78 }),
    [],
  );
  const mahoganyMat = useMemo(
    () => getArchitecturalMaterial('cart:mahogany', { color: '#875032', texture: 'woodPlank', repeatX: 2, repeatY: 1, roughness: 0.56 }),
    [],
  );
  const brassMat = useMemo(
    () => getTextileMaterial('cart:brass', { color: '#e6c24c', roughness: 0.24, metalness: 0.78, bump: 'none' }),
    [],
  );
  const glassMat = useMemo(
    () =>
      getTextileMaterial('cart:glass', {
        color: '#e0f2fe',
        roughness: 0.25,
        transparent: true,
        opacity: 0.48,
        bump: 'none',
      }),
    [],
  );
  const cabinetMat = useMemo(
    () => getTextileMaterial('cart:cabinet', { color: '#587467', roughness: 0.68, bump: 'linen' }),
    [],
  );
  const velvetMat = useMemo(
    () => getTextileMaterial('cart:velvet', { color: '#991b1b', roughness: 0.92, bump: 'felt' }),
    [],
  );

  // Absurd leaning towers of bureaucratic folders (processos), drawers, desk blotters, floor wax seals
  const batchedBoxes = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];
    const folderColors = ['#f5e6c8', '#fde68a', '#fecaca', '#bfdbfe', '#d9f99d', '#e9d5ff'];

    // 5 towering slightly tilted stacks of processos along NW and West edges
    const towers: { x: number; z: number; count: number; lean: number }[] = [
      { x: -7.8, z: -7.5, count: 16, lean: 0.04 },
      { x: -6.5, z: -7.9, count: 12, lean: -0.05 },
      { x: -9.3, z: -4.2, count: 15, lean: 0.05 },
      { x: -9.4, z: -2.6, count: 11, lean: -0.04 },
      { x: -9.3, z: 3.4, count: 13, lean: 0.045 },
      { x: 7.4, z: -7.4, count: 14, lean: -0.04 },
    ];

    for (const tw of towers) {
      for (let i = 0; i < tw.count; i++) {
        const yaw = Math.sin(i * 1.7 + tw.x) * 0.22;
        const driftX = Math.sin(i * 0.28) * tw.lean * i;
        const driftZ = Math.cos(i * 0.22) * tw.lean * i * 0.5;
        items.push({
          position: [tw.x + driftX, 0.12 + i * 0.21, tw.z + driftZ],
          rotation: [0, yaw, tw.lean * 0.6],
          scale: [1.02, 0.17, 0.78],
          color: folderColors[(i + Math.abs(Math.floor(tw.x))) % folderColors.length],
        });
      }
    }

    // Pulled-out filing cabinet drawers overflowing with paper stacks on West wall (x=-9.6, z=0.4)
    for (let c = 0; c < 3; c++) {
      const cz = -0.7 + c * 1.18;
      // Cabinet body
      items.push({ position: [-10.0, 1.35, cz], scale: [1.2, 2.7, 1.05], color: '#587467' });
      // Partially open drawer with white paper stack
      const pull = c === 1 ? 0.55 : 0.22;
      items.push({ position: [-9.4 + pull, 1.85, cz], scale: [0.85, 0.48, 0.92], color: '#476155' });
      items.push({ position: [-9.25 + pull, 2.15, cz], scale: [0.68, 0.24, 0.78], color: '#fef9c3' });
    }

    // Numbered brass guichê plaques above the 3 north windows
    [-3.2, -0.4, 2.4].forEach((gx) => {
      items.push({ position: [gx, 3.05, -7.25], scale: [0.92, 0.34, 0.08], color: '#d4af37' });
      items.push({ position: [gx, 3.05, -7.2], scale: [0.76, 0.22, 0.06], color: '#1f2937' });
    });

    // Low dark mahogany molding trim on South & East outer plinth
    for (let i = 0; i < 10; i++) {
      items.push({
        position: [-7.4 + i * 1.64, 0.07, 6.72],
        scale: [1.52, 0.14, 0.26],
        color: '#6b3e26',
      });
    }

    return items;
  }, []);

  // Brass queue stanchion posts & crimson floor wax-seal medallions
  const batchedCylinders = useMemo<InstanceItem[]>(() => {
    const items: InstanceItem[] = [];
    // Brass stanchion posts outside West & NE edges
    const posts: [number, number][] = [
      [-8.45, -5.6],
      [-8.45, -3.2],
      [-8.45, -0.8],
      [-8.45, 1.6],
      [-8.45, 4.0],
      [4.2, -6.5],
      [6.4, -6.5],
    ];
    for (const [px, pz] of posts) {
      items.push({ position: [px, 0.05, pz], scale: [0.38, 0.1, 0.38], color: '#d4af37' });
      items.push({ position: [px, 0.62, pz], scale: [0.1, 1.12, 0.1], color: '#d4af37' });
    }

    // Flush crimson wax-seal floor stamps inside playable area (y = 0.012, completely walkable!)
    items.push({ position: [-3.4, 0.012, -1.6], scale: [1.65, 0.018, 1.65], color: '#b91c1c' });
    items.push({ position: [-3.4, 0.018, -1.6], scale: [1.22, 0.014, 1.22], color: '#dc2626' });
    items.push({ position: [3.8, 0.012, 2.1], scale: [1.45, 0.018, 1.45], color: '#b91c1c' });
    items.push({ position: [3.8, 0.018, 2.1], scale: [1.05, 0.014, 1.05], color: '#dc2626' });

    return items;
  }, []);

  return (
    <group name="chapter-2-cartorio-static">
      <DioramaBase
        floorTexture={floorTex}
        floorColor="#ffffff"
        floorRoughness={0.68}
        apronColor="#3f2719"
        trimColor="#6b3e26"
        terraceColor="#c7c1b0"
        stitchColor="#d4af37"
        playBorderColor="#991b1b"
        tagColor="#b91c1c"
      />

      {/* Flush crimson felt runner carpet leading straight to the service windows */}
      <mesh position={[-0.4, 0.01, -0.2]} receiveShadow>
        <boxGeometry args={[2.6, 0.018, 11.4]} />
        <meshStandardMaterial color="#991b1b" roughness={0.94} />
      </mesh>
      <mesh position={[-0.4, 0.015, -0.2]} receiveShadow>
        <boxGeometry args={[2.22, 0.014, 11.1]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.94} />
      </mesh>

      {/* === GRAND NORTH BUREAUCRATIC SERVICE COUNTER & GUICHÊS === */}
      <group position={[-0.4, 0, -7.8]} name="cartorio-guiches">
        {/* Back institutional wall */}
        <mesh position={[0, 2.25, -1.6]} castShadow receiveShadow material={sageWallMat}>
          <boxGeometry args={[14.5, 4.5, 0.45]} />
        </mesh>
        {/* Mahogany dado wainscoting */}
        <mesh position={[0, 0.8, -1.34]} receiveShadow material={mahoganyMat}>
          <boxGeometry args={[14.4, 1.6, 0.1]} />
        </mesh>
        {/* Main mahogany counter base */}
        <mesh position={[0, 0.65, 0.35]} castShadow receiveShadow material={mahoganyMat}>
          <boxGeometry args={[9.4, 1.3, 1.15]} />
        </mesh>
        {/* Polished counter ledge */}
        <mesh position={[0, 1.35, 0.42]} castShadow receiveShadow material={mahoganyMat}>
          <boxGeometry args={[9.8, 0.16, 1.38]} />
        </mesh>
        {/* Overhead wooden transom fascia */}
        <mesh position={[0, 3.05, 0.35]} castShadow material={mahoganyMat}>
          <boxGeometry args={[9.8, 0.62, 0.42]} />
        </mesh>
        {/* 4 vertical mahogany dividers creating 3 guichê windows */}
        {[-4.5, -1.7, 1.1, 3.9].map((dx) => (
          <mesh key={dx} position={[dx, 2.2, 0.35]} castShadow material={mahoganyMat}>
            <boxGeometry args={[0.26, 1.65, 0.28]} />
          </mesh>
        ))}
        {/* Frosted glass teller partitions with pass-through slots */}
        {[-3.1, -0.3, 2.5].map((gx) => (
          <mesh key={gx} position={[gx, 2.32, 0.35]} material={glassMat}>
            <boxGeometry args={[2.5, 1.18, 0.06]} />
          </mesh>
        ))}
        {/* Giant Crimson Wax Seal Emblem mounted on the back wall */}
        <mesh position={[0, 3.7, -1.3]} rotation={[Math.PI / 2, 0, 0]} castShadow material={velvetMat}>
          <cylinderGeometry args={[0.72, 0.78, 0.16, 20]} />
        </mesh>
        <mesh position={[0, 3.7, -1.21]} rotation={[Math.PI / 2, 0, 0]} material={brassMat}>
          <cylinderGeometry args={[0.48, 0.48, 0.06, 18]} />
        </mesh>
      </group>

      {/* Hanging Red LED Queue Display (SENHA 4092) */}
      <group position={[-4.5, 3.9, -7.25]}>
        <mesh castShadow>
          <boxGeometry args={[2.15, 1.25, 0.24]} />
          <meshStandardMaterial color="#1f2937" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.13]}>
          <planeGeometry args={[1.95, 1.08]} />
          <meshStandardMaterial
            map={queueTex ?? undefined}
            emissive="#ef4444"
            emissiveMap={queueTex ?? undefined}
            emissiveIntensity={0.65}
            roughness={0.25}
          />
        </mesh>
      </group>

      {/* West Wall & Vintage Filing Area */}
      <mesh position={[-10.9, 2.1, -1.6]} castShadow receiveShadow material={sageWallMat}>
        <boxGeometry args={[0.45, 4.2, 16.0]} />
      </mesh>
      <mesh position={[-10.65, 0.78, -1.6]} receiveShadow material={mahoganyMat}>
        <boxGeometry args={[0.1, 1.56, 15.8]} />
      </mesh>

      {/* Draped velvet stanchion ropes along West edge */}
      {[-4.4, -2.0, 0.4, 2.8].map((rz) => (
        <mesh key={rz} position={[-8.45, 0.92, rz]} rotation={[Math.PI / 2, 0, 0]} material={velvetMat}>
          <cylinderGeometry args={[0.06, 0.06, 2.3, 8]} />
        </mesh>
      ))}

      {/* Giant Ink Pad Pedestal at North-East (x = 5.5, z = -7.8) for the animated monumental stamp */}
      <group position={[5.5, 0, -7.8]}>
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow material={cabinetMat}>
          <boxGeometry args={[2.3, 0.7, 1.85]} />
        </mesh>
        <mesh position={[0, 0.76, 0]} receiveShadow>
          <boxGeometry args={[1.95, 0.14, 1.48]} />
          <meshStandardMaterial color="#991b1b" roughness={0.95} />
        </mesh>
      </group>

      <InstancedBoxes items={batchedBoxes} finish="linen" />
      <InstancedCylinders items={batchedCylinders} finish="metal" />
    </group>
  );
});
AbsurdCartorioStatic.displayName = 'AbsurdCartorioStatic';

export const AbsurdCartorio: React.FC<ChapterSceneProps> = ({ time }) => {
  const stampRef = useRef<THREE.Group>(null);
  const pendulumRef = useRef<THREE.Group>(null);
  const ledPulseRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + time;
    if (stampRef.current) {
      // Rhythmic bureaucratic stamp: hold up, drop firmly, pause, lift
      const phase = (t * 0.75) % 1;
      let y = 2.0;
      if (phase < 0.14) {
        y = 2.0 - (phase / 0.14) * 1.15;
      } else if (phase < 0.34) {
        y = 0.85;
      } else if (phase < 0.62) {
        y = 0.85 + ((phase - 0.34) / 0.28) * 1.15;
      }
      stampRef.current.position.y = y;
    }
    if (pendulumRef.current) {
      pendulumRef.current.rotation.z = Math.sin(t * 2.2) * 0.28;
    }
    if (ledPulseRef.current) {
      const blink = Math.sin(t * 5.0) > 0 ? 1 : 0.2;
      ledPulseRef.current.scale.setScalar(blink);
    }
  });

  return (
    <group name="chapter-2-absurd-cartorio">
      <AbsurdCartorioStatic />

      {/* Monumental Wooden Rubber Stamp (Carimbo Gigante) at NE (x=5.5, z=-7.8) */}
      <group position={[5.5, 2.0, -7.8]} ref={stampRef}>
        {/* Rubber die pad */}
        <mesh position={[0, 0.08, 0]} castShadow>
          <boxGeometry args={[1.55, 0.16, 1.15]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.85} />
        </mesh>
        {/* Wooden base block */}
        <mesh position={[0, 0.34, 0]} castShadow>
          <boxGeometry args={[1.65, 0.38, 1.24]} />
          <meshStandardMaterial color="#854d27" roughness={0.74} />
        </mesh>
        {/* Turned wood handle shaft */}
        <mesh position={[0, 1.05, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.34, 1.12, 16]} />
          <meshStandardMaterial color="#9a5b30" roughness={0.7} />
        </mesh>
        {/* Rounded knob */}
        <mesh position={[0, 1.72, 0]} castShadow>
          <sphereGeometry args={[0.42, 14, 12]} />
          <meshStandardMaterial color="#7c3f1d" roughness={0.68} />
        </mesh>
      </group>

      {/* Whimsical Bureaucratic Pendulum Wall Clock on West wall */}
      <group position={[-10.55, 3.25, -3.4]} rotation={[0, Math.PI / 2, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.68, 0.68, 0.22, 20]} />
          <meshStandardMaterial color="#6b3e26" roughness={0.72} />
        </mesh>
        <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.56, 0.56, 0.04, 20]} />
          <meshStandardMaterial color="#fef9c3" roughness={0.85} />
        </mesh>
        <group position={[0, -0.55, 0.08]} ref={pendulumRef}>
          <mesh position={[0, -0.42, 0]}>
            <boxGeometry args={[0.06, 0.85, 0.04]} />
            <meshStandardMaterial color="#d4af37" roughness={0.35} metalness={0.65} />
          </mesh>
          <mesh position={[0, -0.88, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.06, 14]} />
            <meshStandardMaterial color="#d4af37" roughness={0.32} metalness={0.7} />
          </mesh>
        </group>
      </group>

      {/* Blinking red status LED beside the queue sign */}
      <mesh ref={ledPulseRef} position={[-3.25, 4.35, -7.12]}>
        <sphereGeometry args={[0.1, 10, 10]} />
        <meshBasicMaterial color="#ef4444" />
      </mesh>
    </group>
  );
};
