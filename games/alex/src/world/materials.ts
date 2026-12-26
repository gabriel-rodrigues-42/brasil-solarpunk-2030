import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { getTexture } from './textures';

const materialCache = new Map<string, THREE.MeshStandardMaterial>();
const geometryCache = new Map<string, THREE.BufferGeometry>();

export interface TextileMaterialOptions {
  color?: string;
  roughness?: number;
  metalness?: number;
  bump?: 'felt' | 'linen' | 'none';
  bumpScale?: number;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
}

export function getTextileMaterial(
  key: string,
  opts: TextileMaterialOptions = {},
): THREE.MeshStandardMaterial {
  const existing = materialCache.get(key);
  if (existing) return existing;

  const bumpMode = opts.bump ?? 'felt';
  const bumpMap =
    bumpMode === 'felt'
      ? getTexture('feltBump', 2, 2)
      : bumpMode === 'linen'
        ? getTexture('linenBump', 3, 3)
        : null;

  const params: THREE.MeshStandardMaterialParameters = {
    color: opts.color ?? '#ffffff',
    roughness: opts.roughness ?? 0.88,
    metalness: opts.metalness ?? 0.02,
    emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color('#000000'),
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
  };
  if (bumpMap) {
    params.bumpMap = bumpMap;
    params.bumpScale = opts.bumpScale ?? 0.03;
  }

  const mat = new THREE.MeshStandardMaterial(params);

  materialCache.set(key, mat);
  return mat;
}

export function getInstancedFeltMaterial(): THREE.MeshStandardMaterial {
  return getTextileMaterial('instanced:felt', {
    color: '#ffffff',
    roughness: 0.9,
    metalness: 0.02,
    bump: 'felt',
    bumpScale: 0.035,
  });
}

export function getInstancedLinenMaterial(): THREE.MeshStandardMaterial {
  return getTextileMaterial('instanced:linen', {
    color: '#ffffff',
    roughness: 0.82,
    metalness: 0.03,
    bump: 'linen',
    bumpScale: 0.025,
  });
}

export function getInstancedSatinMaterial(): THREE.MeshStandardMaterial {
  return getTextileMaterial('instanced:satin', {
    color: '#ffffff',
    roughness: 0.45,
    metalness: 0.18,
    bump: 'none',
  });
}

export function getInstancedMetalMaterial(): THREE.MeshStandardMaterial {
  return getTextileMaterial('instanced:metal', {
    color: '#ffffff',
    roughness: 0.35,
    metalness: 0.65,
    bump: 'none',
  });
}

export type ArchitecturalTexture = 'stuccoWall' | 'clayRoof' | 'woodPlank' | 'brickFacade' | 'litWindow';

export function getArchitecturalMaterial(
  key: string,
  opts: {
    color?: string;
    texture: ArchitecturalTexture;
    repeatX?: number;
    repeatY?: number;
    roughness?: number;
    metalness?: number;
    emissive?: string;
    emissiveIntensity?: number;
  },
): THREE.MeshStandardMaterial {
  const existing = materialCache.get(key);
  if (existing) return existing;

  const rx = opts.repeatX ?? 1;
  const ry = opts.repeatY ?? 1;
  const map = getTexture(opts.texture, rx, ry);
  const bumpMap =
    opts.texture === 'clayRoof'
      ? getTexture('clayRoofBump', rx, ry)
      : opts.texture === 'stuccoWall'
        ? getTexture('feltBump', rx * 2, ry * 2)
        : opts.texture === 'woodPlank' || opts.texture === 'brickFacade'
          ? getTexture('linenBump', rx * 2, ry * 2)
          : null;

  const params: THREE.MeshStandardMaterialParameters = {
    color: opts.color ?? '#ffffff',
    roughness: opts.roughness ?? (opts.texture === 'litWindow' ? 0.18 : opts.texture === 'clayRoof' ? 0.68 : 0.78),
    metalness: opts.metalness ?? (opts.texture === 'litWindow' ? 0.12 : 0.03),
  };
  if (map) params.map = map;
  if (bumpMap) {
    params.bumpMap = bumpMap;
    params.bumpScale = opts.texture === 'clayRoof' ? 0.065 : 0.025;
  }
  if (opts.emissive) {
    params.emissive = new THREE.Color(opts.emissive);
    params.emissiveIntensity = opts.emissiveIntensity ?? 0.45;
  }
  const mat = new THREE.MeshStandardMaterial(params);
  materialCache.set(key, mat);
  return mat;
}

export function getUnitBoxGeometry(): THREE.BufferGeometry {
  let g = geometryCache.get('unitBox');
  if (!g) {
    g = new RoundedBoxGeometry(1, 1, 1, 2, 0.065);
    geometryCache.set('unitBox', g);
  }
  return g;
}

export function getUnitCylinderGeometry(radialSegments = 12): THREE.CylinderGeometry {
  const k = `unitCyl:${radialSegments}`;
  let g = geometryCache.get(k);
  if (!g) {
    g = new THREE.CylinderGeometry(0.5, 0.5, 1, radialSegments);
    geometryCache.set(k, g);
  }
  return g as THREE.CylinderGeometry;
}

export function getUnitSphereGeometry(segments = 12): THREE.SphereGeometry {
  const k = `unitSph:${segments}`;
  let g = geometryCache.get(k);
  if (!g) {
    g = new THREE.SphereGeometry(0.5, segments, Math.max(8, Math.floor(segments * 0.75)));
    geometryCache.set(k, g);
  }
  return g as THREE.SphereGeometry;
}

export function getUnitConeGeometry(radialSegments = 10): THREE.ConeGeometry {
  const k = `unitCone:${radialSegments}`;
  let g = geometryCache.get(k);
  if (!g) {
    g = new THREE.ConeGeometry(0.5, 1, radialSegments);
    geometryCache.set(k, g);
  }
  return g as THREE.ConeGeometry;
}
