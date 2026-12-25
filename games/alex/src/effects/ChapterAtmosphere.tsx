import { memo, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import { getSharedGeometries } from './shared';

const MAX_ATMOS = 36;
const _dummy = new T.Object3D();
const _color = new T.Color();
const _zeroMat = new T.Matrix4().makeScale(0, 0, 0);

interface AtmosSeed {
  x0: number;
  z0: number;
  phase: number;
  speed: number;
  size: number;
  sway: number;
  paletteIdx: number;
}

const PALETTES: readonly (readonly string[])[] = [
  ['#dcf7ff', '#ffffff', '#b8f2ff'], // Ch 0: Lavanderia soap bubbles
  ['#ffe4a3', '#f5cba0', '#fff4d6'], // Ch 1: Viaduct sunlit dust motes
  ['#fff8e6', '#f2e0b6', '#ffd2c8'], // Ch 2: Cartorio drifting paper slips
  ['#bae6fd', '#7dd3fc', '#e0f2fe'], // Ch 3: Flood diagonal rain streaks
  ['#ff56c8', '#38f6ff', '#ffe45e'], // Ch 4: Influencer floating likes/sparkles
  ['#ff7b2e', '#ffcf4d', '#ff4733'], // Ch 5: Factory 6x1 rising furnace embers
  ['#facc15', '#fde047', '#fff4b8'], // Ch 6: Brasilia golden ipe petals
];

export const ChapterAtmosphere = memo(function ChapterAtmosphere({
  chapter,
  compact,
}: {
  chapter: number;
  compact: boolean;
}) {
  const geoms = getSharedGeometries();
  const meshRef = useRef<T.InstancedMesh>(null!);
  const count = compact ? 22 : MAX_ATMOS;
  const safeCh = Math.max(0, Math.min(6, Math.round(chapter)));

  const seeds = useMemo<AtmosSeed[]>(
    () =>
      Array.from({ length: MAX_ATMOS }, (_, i) => {
        // Deterministic pseudo-random layout so chapters look balanced & reproducible
        const s1 = Math.sin(i * 12.9898 + 1.23) * 43758.5453;
        const s2 = Math.sin(i * 78.233 + 4.56) * 43758.5453;
        const s3 = Math.sin(i * 39.425 + 7.89) * 43758.5453;
        const r1 = s1 - Math.floor(s1);
        const r2 = s2 - Math.floor(s2);
        const r3 = s3 - Math.floor(s3);
        return {
          x0: (r1 - 0.5) * 18.5,
          z0: (r2 - 0.5) * 14.5,
          phase: r3,
          speed: 0.75 + r1 * 0.65,
          size: 0.75 + r2 * 0.65,
          sway: 0.4 + r3 * 0.8,
          paletteIdx: i % 3,
        };
      }),
    [],
  );

  useLayoutEffect(() => {
    const m = meshRef.current;
    if (!m) return;
    const pal = PALETTES[safeCh];
    for (let i = 0; i < MAX_ATMOS; i++) {
      m.setMatrixAt(i, _zeroMat);
      _color.set(pal[seeds[i].paletteIdx]);
      m.setColorAt(i, _color);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [safeCh, seeds]);

  useFrame(({ clock }) => {
    const m = meshRef.current;
    if (!m) return;
    const t = clock.elapsedTime;

    for (let i = 0; i < MAX_ATMOS; i++) {
      if (i >= count) {
        m.setMatrixAt(i, _zeroMat);
        continue;
      }
      const s = seeds[i];

      if (safeCh === 3) {
        // Chapter 3: Crisp slanted rain streaks
        const u = (t * 1.45 * s.speed + s.phase) % 1;
        const y = 7.4 - u * 7.3;
        const x = s.x0 - u * 1.65;
        const fade = Math.sin(u * Math.PI);
        _dummy.position.set(x, y, s.z0);
        _dummy.rotation.set(0, 0, -0.22);
        _dummy.scale.set(0.032, 0.46 * s.size * (0.4 + fade * 0.6), 0.032);
      } else if (safeCh === 0 || safeCh === 4 || safeCh === 5) {
        // Rising bubbles (0), floating neon likes (4), or glowing furnace embers (5)
        const rate = safeCh === 5 ? 0.34 : 0.22;
        const u = (t * rate * s.speed + s.phase) % 1;
        const y = 0.25 + u * 5.2;
        const x = s.x0 + Math.sin(t * 1.3 + s.phase * 12) * s.sway * 0.65;
        const z = s.z0 + Math.cos(t * 1.1 + s.phase * 9) * s.sway * 0.4;
        const pop = Math.sin(u * Math.PI);
        const sc = (safeCh === 0 ? 0.14 : safeCh === 4 ? 0.12 : 0.095) * s.size * pop;
        _dummy.position.set(x, y, z);
        _dummy.rotation.set(t * 1.4 + i, t * 2.1 + i, 0);
        _dummy.scale.set(sc, safeCh === 5 ? sc * 1.45 : sc, sc);
      } else if (safeCh === 6 || safeCh === 2) {
        // Drifting golden ipe petals (6) or bureaucratic paper slips (2)
        const u = (t * 0.16 * s.speed + s.phase) % 1;
        const y = 5.8 - u * 5.6;
        const x = s.x0 + Math.sin(t * 1.2 + s.phase * 10) * 1.1;
        const z = s.z0 + Math.cos(t * 0.9 + s.phase * 7) * 0.6;
        const fade = Math.sin(u * Math.PI);
        const sc = (safeCh === 6 ? 0.13 : 0.12) * s.size * fade;
        _dummy.position.set(x, y, z);
        _dummy.rotation.set(t * 1.8 + i, t * 1.3 + i, Math.sin(t * 2 + i) * 0.8);
        _dummy.scale.set(sc * 1.35, sc * 0.25, sc * 0.95);
      } else {
        // Chapter 1: Warm floating construction dust motes
        const u = (t * 0.14 * s.speed + s.phase) % 1;
        const x = ((s.x0 + t * 0.55 * s.speed + 10) % 20) - 10;
        const y = 0.8 + Math.sin(t * 0.9 + s.phase * 14) * 0.6 + u * 2.6;
        const pop = 0.55 + 0.45 * Math.sin(t * 2.2 + i);
        const sc = 0.08 * s.size * pop;
        _dummy.position.set(x, y, s.z0);
        _dummy.rotation.set(0, t + i, 0);
        _dummy.scale.setScalar(sc);
      }

      _dummy.updateMatrix();
      m.setMatrixAt(i, _dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  const opacity = safeCh === 3 ? 0.52 : safeCh === 0 ? 0.48 : safeCh === 1 ? 0.42 : 0.72;
  const geom = safeCh === 0 ? geoms.sphereLow : safeCh === 3 ? geoms.box : geoms.octahedron;

  return (
    <instancedMesh
      ref={meshRef}
      name="ChapterAtmosphere"
      args={[geom, undefined, MAX_ATMOS]}
      frustumCulled={false}
      dispose={null}
    >
      <meshBasicMaterial transparent opacity={opacity} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  );
});
