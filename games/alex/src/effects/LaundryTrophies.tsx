import { memo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import type { Game } from '../engine';
import { getSharedGeometries } from './shared';

// Positioned neatly around the Lavanderia perimeter, clear of all 5 hub stations
const TROPHY_SLOTS: ReadonlyArray<{ x: number; z: number; accent: string }> = [
  { x: -6.2, z: -4.8, accent: '#f59e0b' }, // Ch 1: Placa da Obra + Cone
  { x: -3.5, z: -5.4, accent: '#dc2626' }, // Ch 2: Carimbo Dourado
  { x: 3.5, z: -5.4, accent: '#38bdf8' }, // Ch 3: Guarda-Chuva
  { x: 6.2, z: -4.8, accent: '#ec4899' }, // Ch 4: Ring Light Neon
  { x: -6.8, z: 2.8, accent: '#f97316' }, // Ch 5: Relógio de Ponto
  { x: 6.8, z: 1.8, accent: '#eab308' }, // Ch 6: Engrenagem de Brasília
];

const TrophySculpt = memo(function TrophySculpt({ index }: { index: number }) {
  const geoms = getSharedGeometries();
  switch (index) {
    case 0: // Mini construction sign + traffic cone
      return (
        <group>
          <mesh position={[-0.14, 0.28, 0]} scale={[0.42, 0.28, 0.08]} geometry={geoms.box} dispose={null}>
            <meshStandardMaterial color="#facc15" emissive="#ca8a04" emissiveIntensity={0.35} roughness={0.4} />
          </mesh>
          <mesh position={[0.2, 0.22, 0.08]} scale={[0.22, 0.42, 0.22]} geometry={geoms.cone} dispose={null}>
            <meshStandardMaterial color="#f97316" roughness={0.5} />
          </mesh>
        </group>
      );
    case 1: // Golden notary stamp
      return (
        <group>
          <mesh position={[0, 0.1, 0]} scale={[0.44, 0.14, 0.44]} geometry={geoms.box} dispose={null}>
            <meshStandardMaterial color="#b91c1c" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.34, 0]} scale={[0.16, 0.36, 0.16]} geometry={geoms.cylinder} dispose={null}>
            <meshStandardMaterial color="#fbbf24" metalness={0.55} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.56, 0]} scale={[0.22, 0.18, 0.22]} geometry={geoms.sphereLow} dispose={null}>
            <meshStandardMaterial color="#fde047" metalness={0.55} roughness={0.28} />
          </mesh>
        </group>
      );
    case 2: // Colorful umbrella
      return (
        <group>
          <mesh position={[0, 0.24, 0]} scale={[0.06, 0.48, 0.06]} geometry={geoms.cylinder} dispose={null}>
            <meshStandardMaterial color="#e2e8f0" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.46, 0]} scale={[0.48, 0.22, 0.48]} geometry={geoms.cone} dispose={null}>
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.35} roughness={0.4} />
          </mesh>
        </group>
      );
    case 3: // Mini neon ring light
      return (
        <group>
          <mesh position={[0, 0.18, 0]} scale={[0.07, 0.34, 0.07]} geometry={geoms.cylinder} dispose={null}>
            <meshStandardMaterial color="#1e293b" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.48, 0]} scale={[0.28, 0.28, 0.28]} geometry={geoms.torusThin} dispose={null}>
            <meshStandardMaterial color="#ff6ac2" emissive="#ec4899" emissiveIntensity={0.75} roughness={0.25} />
          </mesh>
        </group>
      );
    case 4: // Golden time-clock punch machine
      return (
        <group>
          <mesh position={[0, 0.26, 0]} scale={[0.42, 0.5, 0.28]} geometry={geoms.box} dispose={null}>
            <meshStandardMaterial color="#f97316" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.32, 0.15]} scale={[0.16, 0.16, 0.04]} geometry={geoms.circle} dispose={null}>
            <meshBasicMaterial color="#fffbeb" toneMapped={false} />
          </mesh>
        </group>
      );
    default: // Golden civic gear of Brasília
      return (
        <group>
          <mesh position={[0, 0.34, 0]} scale={[0.32, 0.32, 0.32]} geometry={geoms.torusThin} dispose={null}>
            <meshStandardMaterial color="#fde047" emissive="#ca8a04" emissiveIntensity={0.45} metalness={0.6} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.34, 0]} scale={[0.16, 0.16, 0.16]} geometry={geoms.octahedron} dispose={null}>
            <meshStandardMaterial color="#fff7cc" emissive="#eab308" emissiveIntensity={0.5} roughness={0.25} />
          </mesh>
        </group>
      );
  }
});

export const LaundryTrophies = memo(function LaundryTrophies({ game: g }: { game: Game }) {
  const geoms = getSharedGeometries();
  const rootRef = useRef<T.Group>(null!);
  const trophyRefs = useRef<Array<T.Group | null>>([]);
  const starRefs = useRef<Array<T.Group | null>>([]);

  useFrame(({ clock }) => {
    const show = g.chapter === 0 && !g.arcade;
    rootRef.current.visible = show;
    if (!show) return;

    const t = clock.elapsedTime;
    for (let i = 0; i < TROPHY_SLOTS.length; i++) {
      const stars = g.save.stars[i] ?? 0;
      const unlocked = stars > 0;
      const tr = trophyRefs.current[i];
      if (tr) {
        tr.visible = unlocked;
        if (unlocked) {
          tr.position.y = 0.56 + Math.sin(t * 2.6 + i) * 0.06;
          tr.rotation.y = t * 0.9 + i;
        }
      }
      const st = starRefs.current[i];
      if (st) {
        st.visible = unlocked;
        for (let s = 0; s < 3; s++) {
          const child = st.children[s];
          if (child) child.visible = s < stars;
        }
      }
    }
  });

  return (
    <group ref={rootRef} name="LaundryTrophies">
      {TROPHY_SLOTS.map((slot, i) => (
        <group key={i} position={[slot.x, 0, slot.z]}>
          {/* Wooden display pedestal */}
          <mesh position-y={0.25} scale={[0.78, 0.5, 0.78]} geometry={geoms.cylinder} dispose={null}>
            <meshStandardMaterial color="#7c4a2b" roughness={0.78} />
          </mesh>
          <mesh position-y={0.51} scale={[0.86, 0.06, 0.86]} geometry={geoms.cylinder} dispose={null}>
            <meshStandardMaterial color="#d4a36a" roughness={0.62} />
          </mesh>
          {/* Floating trophy sculpture (visible once case is solved) */}
          <group
            visible={false}
            position-y={0.56}
            ref={(el) => {
              trophyRefs.current[i] = el;
            }}
          >
            <TrophySculpt index={i} />
          </group>
          {/* Star pips earned (1–3★) */}
          <group
            visible={false}
            position-y={1.38}
            ref={(el) => {
              starRefs.current[i] = el;
            }}
          >
            {[-0.22, 0, 0.22].map((ox, s) => (
              <mesh key={s} position={[ox, 0, 0]} scale={[0.08, 0.08, 0.08]} geometry={geoms.octahedron} dispose={null}>
                <meshBasicMaterial color="#ffe45e" toneMapped={false} />
              </mesh>
            ))}
          </group>
        </group>
      ))}
    </group>
  );
});
