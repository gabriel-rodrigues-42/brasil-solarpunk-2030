import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  getInstancedFeltMaterial,
  getInstancedLinenMaterial,
  getInstancedMetalMaterial,
  getInstancedSatinMaterial,
  getTextileMaterial,
  getUnitBoxGeometry,
  getUnitConeGeometry,
  getUnitCylinderGeometry,
  getUnitSphereGeometry,
} from './materials';
import {
  PLAY_DEPTH,
  PLAY_MAX_X,
  PLAY_MAX_Z,
  PLAY_MIN_X,
  PLAY_MIN_Z,
  PLAY_WIDTH,
  type InstanceItem,
} from './types';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export interface InstancedBatchProps {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  items: readonly InstanceItem[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export const InstancedBatch: React.FC<InstancedBatchProps> = React.memo(
  ({ geometry, material, items, castShadow = true, receiveShadow = true }) => {
    const meshRef = useRef<THREE.InstancedMesh>(null);

    useLayoutEffect(() => {
      const mesh = meshRef.current;
      if (!mesh) return;
      let hasColor = false;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        _dummy.position.set(it.position[0], it.position[1], it.position[2]);
        if (it.rotation) {
          _dummy.rotation.set(it.rotation[0], it.rotation[1], it.rotation[2]);
        } else {
          _dummy.rotation.set(0, 0, 0);
        }
        if (typeof it.scale === 'number') {
          _dummy.scale.set(it.scale, it.scale, it.scale);
        } else if (it.scale) {
          _dummy.scale.set(it.scale[0], it.scale[1], it.scale[2]);
        } else {
          _dummy.scale.set(1, 1, 1);
        }
        _dummy.updateMatrix();
        mesh.setMatrixAt(i, _dummy.matrix);
        if (it.color) {
          hasColor = true;
          _color.set(it.color);
          mesh.setColorAt(i, _color);
        } else {
          _color.set('#ffffff');
          mesh.setColorAt(i, _color);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (hasColor && mesh.instanceColor) {
        mesh.instanceColor.needsUpdate = true;
      }
    }, [items]);

    if (items.length === 0) return null;

    return (
      <instancedMesh
        ref={meshRef}
        args={[geometry, material, items.length]}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
        frustumCulled={false}
      />
    );
  },
);
InstancedBatch.displayName = 'InstancedBatch';

export const InstancedBoxes: React.FC<{
  items: readonly InstanceItem[];
  finish?: 'felt' | 'linen' | 'satin' | 'metal';
  castShadow?: boolean;
  receiveShadow?: boolean;
}> = React.memo(({ items, finish = 'felt', castShadow = true, receiveShadow = true }) => {
  const geom = useMemo(() => getUnitBoxGeometry(), []);
  const mat = useMemo(() => {
    if (finish === 'linen') return getInstancedLinenMaterial();
    if (finish === 'satin') return getInstancedSatinMaterial();
    if (finish === 'metal') return getInstancedMetalMaterial();
    return getInstancedFeltMaterial();
  }, [finish]);
  return (
    <InstancedBatch
      geometry={geom}
      material={mat}
      items={items}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
});
InstancedBoxes.displayName = 'InstancedBoxes';

export const InstancedCylinders: React.FC<{
  items: readonly InstanceItem[];
  finish?: 'felt' | 'linen' | 'satin' | 'metal';
  segments?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}> = React.memo(
  ({ items, finish = 'felt', segments = 12, castShadow = true, receiveShadow = true }) => {
    const geom = useMemo(() => getUnitCylinderGeometry(segments), [segments]);
    const mat = useMemo(() => {
      if (finish === 'linen') return getInstancedLinenMaterial();
      if (finish === 'satin') return getInstancedSatinMaterial();
      if (finish === 'metal') return getInstancedMetalMaterial();
      return getInstancedFeltMaterial();
    }, [finish]);
    return (
      <InstancedBatch
        geometry={geom}
        material={mat}
        items={items}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      />
    );
  },
);
InstancedCylinders.displayName = 'InstancedCylinders';

export const InstancedSpheres: React.FC<{
  items: readonly InstanceItem[];
  finish?: 'felt' | 'linen' | 'satin' | 'metal';
  segments?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}> = React.memo(
  ({ items, finish = 'felt', segments = 12, castShadow = true, receiveShadow = true }) => {
    const geom = useMemo(() => getUnitSphereGeometry(segments), [segments]);
    const mat = useMemo(() => {
      if (finish === 'linen') return getInstancedLinenMaterial();
      if (finish === 'satin') return getInstancedSatinMaterial();
      if (finish === 'metal') return getInstancedMetalMaterial();
      return getInstancedFeltMaterial();
    }, [finish]);
    return (
      <InstancedBatch
        geometry={geom}
        material={mat}
        items={items}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      />
    );
  },
);
InstancedSpheres.displayName = 'InstancedSpheres';

export const InstancedCones: React.FC<{
  items: readonly InstanceItem[];
  finish?: 'felt' | 'linen' | 'satin' | 'metal';
  segments?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}> = React.memo(
  ({ items, finish = 'felt', segments = 10, castShadow = true, receiveShadow = true }) => {
    const geom = useMemo(() => getUnitConeGeometry(segments), [segments]);
    const mat = useMemo(() => {
      if (finish === 'linen') return getInstancedLinenMaterial();
      if (finish === 'satin') return getInstancedSatinMaterial();
      if (finish === 'metal') return getInstancedMetalMaterial();
      return getInstancedFeltMaterial();
    }, [finish]);
    return (
      <InstancedBatch
        geometry={geom}
        material={mat}
        items={items}
        castShadow={castShadow}
        receiveShadow={receiveShadow}
      />
    );
  },
);
InstancedCones.displayName = 'InstancedCones';

export interface DioramaBaseProps {
  floorTexture: THREE.Texture | null;
  floorColor?: string;
  floorRoughness?: number;
  apronColor: string;
  trimColor: string;
  stitchColor: string;
  playBorderColor: string;
  tagColor?: string;
  /** Optional outer skirt tint for the north/west landmark terrace */
  terraceColor?: string;
}

/**
 * Handcrafted textile-tabletop diorama plinth shared by every chapter.
 * - Playable floor top is strictly at y = 0 across x in [-8..8], z in [-6..6].
 * - North (-z up to -11.2) and West (-x up to -11.6) hold extended landmark terraces.
 * - South (+z up to 7.4) and East (+x up to 9.4) stay crisp and low so nothing blocks the ortho camera.
 */
export const DioramaBase: React.FC<DioramaBaseProps> = React.memo(
  ({
    floorTexture,
    floorColor = '#ffffff',
    floorRoughness = 0.86,
    apronColor,
    trimColor,
    stitchColor,
    playBorderColor,
    tagColor = '#f43f5e',
    terraceColor,
  }) => {
    const outerMinX = -11.8;
    const outerMaxX = 9.4;
    const outerMinZ = -11.2;
    const outerMaxZ = 7.4;
    const outerW = outerMaxX - outerMinX; // 21.2
    const outerD = outerMaxZ - outerMinZ; // 18.6
    const centerX = (outerMinX + outerMaxX) * 0.5; // -1.2
    const centerZ = (outerMinZ + outerMaxZ) * 0.5; // -1.9

    // Batched stitches around the playable zone border & diorama plinth rim
    const stitches = useMemo<InstanceItem[]>(() => {
      const list: InstanceItem[] = [];

      // 1) Embroidered running stitch delineating playable rectangle (-8..8, -6..6)
      const step = 0.72;
      for (let x = PLAY_MIN_X + 0.3; x <= PLAY_MAX_X - 0.3; x += step) {
        list.push({
          position: [x, 0.012, PLAY_MIN_Z - 0.08],
          scale: [0.38, 0.022, 0.065],
          color: playBorderColor,
        });
        list.push({
          position: [x, 0.012, PLAY_MAX_Z + 0.08],
          scale: [0.38, 0.022, 0.065],
          color: playBorderColor,
        });
      }
      for (let z = PLAY_MIN_Z + 0.3; z <= PLAY_MAX_Z - 0.3; z += step) {
        list.push({
          position: [PLAY_MIN_X - 0.08, 0.012, z],
          scale: [0.065, 0.022, 0.38],
          color: playBorderColor,
        });
        list.push({
          position: [PLAY_MAX_X + 0.08, 0.012, z],
          scale: [0.065, 0.022, 0.38],
          color: playBorderColor,
        });
      }

      // 2) Heavy blanket-stitch hem along the visible South and East plinth bevels
      const rimStep = 0.85;
      for (let x = outerMinX + 0.6; x <= outerMaxX - 0.6; x += rimStep) {
        list.push({
          position: [x, -0.32, outerMaxZ + 0.03],
          scale: [0.42, 0.08, 0.08],
          color: stitchColor,
        });
      }
      for (let z = outerMinZ + 0.6; z <= outerMaxZ - 0.6; z += rimStep) {
        list.push({
          position: [outerMaxX + 0.03, -0.32, z],
          scale: [0.08, 0.08, 0.42],
          color: stitchColor,
        });
      }

      // 3) Corner brass/button tacks right outside the four playable corners
      const corners: [number, number][] = [
        [PLAY_MIN_X - 0.2, PLAY_MIN_Z - 0.2],
        [PLAY_MAX_X + 0.2, PLAY_MIN_Z - 0.2],
        [PLAY_MIN_X - 0.2, PLAY_MAX_Z + 0.2],
        [PLAY_MAX_X + 0.2, PLAY_MAX_Z + 0.2],
      ];
      for (const [cx, cz] of corners) {
        list.push({
          position: [cx, 0.018, cz],
          scale: [0.22, 0.03, 0.22],
          color: stitchColor,
        });
      }

      return list;
    }, [playBorderColor, stitchColor, outerMaxX, outerMaxZ, outerMinX, outerMinZ]);

    const apronMat = useMemo(
      () =>
        getTextileMaterial(`apron:${apronColor}`, {
          color: apronColor,
          roughness: 0.92,
          bump: 'felt',
          bumpScale: 0.04,
        }),
      [apronColor],
    );

    const trimMat = useMemo(
      () =>
        getTextileMaterial(`trim:${trimColor}`, {
          color: trimColor,
          roughness: 0.84,
          bump: 'linen',
          bumpScale: 0.03,
        }),
      [trimColor],
    );

    const terraceMat = useMemo(
      () =>
        getTextileMaterial(`terrace:${terraceColor ?? trimColor}`, {
          color: terraceColor ?? trimColor,
          roughness: 0.9,
          bump: 'felt',
          bumpScale: 0.035,
        }),
      [terraceColor, trimColor],
    );

    const tagMat = useMemo(
      () =>
        getTextileMaterial(`tag:${tagColor}`, {
          color: tagColor,
          roughness: 0.8,
          bump: 'linen',
        }),
      [tagColor],
    );

    return (
      <group name="diorama-base">
        {/* Lower dark-felt tabletop shadow plinth */}
        <mesh position={[centerX, -0.78, centerZ]} receiveShadow material={apronMat}>
          <boxGeometry args={[outerW - 0.2, 0.72, outerD - 0.2]} />
        </mesh>

        {/* Upper quilted fabric collar / skirt */}
        <mesh position={[centerX, -0.24, centerZ]} receiveShadow material={trimMat}>
          <boxGeometry args={[outerW, 0.42, outerD]} />
        </mesh>

        {/* Outer landmark terrace top (just slightly below playable y=0 so playable floor is crisp) */}
        <mesh position={[centerX, -0.025, centerZ]} receiveShadow material={terraceMat}>
          <boxGeometry args={[outerW - 0.16, 0.03, outerD - 0.16]} />
        </mesh>

        {/* Main Playable Floor Plane: top strictly at y = 0, exact x=[-8..8], z=[-6..6] */}
        <mesh position={[0, -0.02, 0]} receiveShadow>
          <boxGeometry args={[PLAY_WIDTH + 0.12, 0.04, PLAY_DEPTH + 0.12]} />
          <meshStandardMaterial
            color={floorColor}
            map={floorTexture ?? undefined}
            roughness={floorRoughness}
            metalness={0.03}
          />
        </mesh>

        {/* Subtle woven fabric label tag tucked on the South-East corner of the plinth */}
        <mesh
          position={[outerMaxX - 1.15, -0.2, outerMaxZ + 0.14]}
          rotation={[0.08, 0.06, 0]}
          material={tagMat}
        >
          <boxGeometry args={[1.05, 0.28, 0.24]} />
        </mesh>

        {/* Batched stitches (1 draw call) */}
        <InstancedBoxes items={stitches} finish="linen" castShadow={false} receiveShadow />
      </group>
    );
  },
);
DioramaBase.displayName = 'DioramaBase';

/**
 * Reusable stitched wooden thread spool prop.
 */
export const ThreadSpool: React.FC<{
  position: [number, number, number];
  radius?: number;
  height?: number;
  threadColor: string;
  woodColor?: string;
  rotation?: [number, number, number];
}> = React.memo(
  ({
    position,
    radius = 0.45,
    height = 0.9,
    threadColor,
    woodColor = '#d4a373',
    rotation = [0, 0, 0] as [number, number, number],
  }) => {
    const woodMat = useMemo(
      () => getTextileMaterial(`wood:${woodColor}`, { color: woodColor, roughness: 0.78, bump: 'linen' }),
      [woodColor],
    );
    const threadMat = useMemo(
      () => getTextileMaterial(`thread:${threadColor}`, { color: threadColor, roughness: 0.9, bump: 'felt' }),
      [threadColor],
    );
    const flangeH = Math.max(0.08, height * 0.14);
    return (
      <group position={position} rotation={rotation}>
        <mesh position={[0, flangeH * 0.5, 0]} castShadow receiveShadow material={woodMat}>
          <cylinderGeometry args={[radius, radius, flangeH, 16]} />
        </mesh>
        <mesh position={[0, height * 0.5, 0]} castShadow receiveShadow material={threadMat}>
          <cylinderGeometry args={[radius * 0.82, radius * 0.82, height - flangeH * 1.8, 16]} />
        </mesh>
        <mesh position={[0, height - flangeH * 0.5, 0]} castShadow receiveShadow material={woodMat}>
          <cylinderGeometry args={[radius, radius, flangeH, 16]} />
        </mesh>
      </group>
    );
  },
);
ThreadSpool.displayName = 'ThreadSpool';

/**
 * Reusable handcrafted felt tree (e.g. Ipê-amarelo or tropical shrub) with rounded puffy canopy.
 */
export const FeltTree: React.FC<{
  position: [number, number, number];
  trunkHeight?: number;
  canopyColor: string;
  accentColor: string;
  scale?: number;
  sway?: number;
}> = React.memo(
  ({ position, trunkHeight = 1.6, canopyColor, accentColor, scale = 1, sway = 0 }) => {
    const trunkMat = useMemo(
      () => getTextileMaterial('tree:trunk', { color: '#6b4c35', roughness: 0.92, bump: 'felt' }),
      [],
    );
    const mainMat = useMemo(
      () => getTextileMaterial(`tree:${canopyColor}`, { color: canopyColor, roughness: 0.92, bump: 'felt' }),
      [canopyColor],
    );
    const accentMat = useMemo(
      () => getTextileMaterial(`tree:${accentColor}`, { color: accentColor, roughness: 0.9, bump: 'felt' }),
      [accentColor],
    );

    return (
      <group position={position} scale={scale}>
        <mesh position={[0, trunkHeight * 0.5, 0]} castShadow receiveShadow material={trunkMat}>
          <cylinderGeometry args={[0.16, 0.24, trunkHeight, 10]} />
        </mesh>
        <group position={[0, trunkHeight, 0]} rotation={[0, 0, sway]}>
          <mesh position={[0, 0.55, 0]} castShadow receiveShadow material={mainMat}>
            <sphereGeometry args={[0.92, 14, 12]} />
          </mesh>
          <mesh position={[-0.58, 0.28, 0.32]} castShadow receiveShadow material={accentMat}>
            <sphereGeometry args={[0.62, 12, 10]} />
          </mesh>
          <mesh position={[0.56, 0.34, -0.25]} castShadow receiveShadow material={accentMat}>
            <sphereGeometry args={[0.66, 12, 10]} />
          </mesh>
          <mesh position={[0.15, 0.96, 0.22]} castShadow receiveShadow material={accentMat}>
            <sphereGeometry args={[0.54, 12, 10]} />
          </mesh>
        </group>
      </group>
    );
  },
);
FeltTree.displayName = 'FeltTree';
