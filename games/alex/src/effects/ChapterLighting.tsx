import { memo, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as T from 'three';

export interface ChapterLightPreset {
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimColor: string;
  rimIntensity: number;
  rimPos: [number, number, number];
  envIntensity: number;
}

export const COVER_LIGHT: ChapterLightPreset = {
  hemiSky: '#fff8ea',
  hemiGround: '#d8b4a6',
  hemiIntensity: 1.65,
  keyColor: '#fff1d0',
  keyIntensity: 2.2,
  keyPos: [5, 14, 7],
  rimColor: '#9ed8ff',
  rimIntensity: 1.25,
  rimPos: [-6, 5, -4],
  envIntensity: 0.78,
};

export const CHAPTER_LIGHTS: readonly ChapterLightPreset[] = [
  // Ch 0: Lavanderia do Alex — cozy sunlit quintal & warm terracotta
  {
    hemiSky: '#fff7e6',
    hemiGround: '#d9b19a',
    hemiIntensity: 1.58,
    keyColor: '#ffefd0',
    keyIntensity: 2.05,
    keyPos: [5.5, 14.5, 7.2],
    rimColor: '#8ee6df',
    rimIntensity: 1.1,
    rimPos: [-6.5, 5.5, -4.5],
    envIntensity: 0.68,
  },
  // Ch 1: A Obra Infinita — bright Brazilian midday sun & warm ochre bounce
  {
    hemiSky: '#fff5d9',
    hemiGround: '#cfa07a',
    hemiIntensity: 1.52,
    keyColor: '#ffe7b3',
    keyIntensity: 2.35,
    keyPos: [7.5, 15.5, 6.2],
    rimColor: '#9fd7ff',
    rimIntensity: 1.05,
    rimPos: [-7, 6, -5],
    envIntensity: 0.72,
  },
  // Ch 2: O Cartório do Apocalipse — bureaucratic fluorescent amber & mahogany shade
  {
    hemiSky: '#fff8e2',
    hemiGround: '#a87d6d',
    hemiIntensity: 1.48,
    keyColor: '#fff0c8',
    keyIntensity: 1.98,
    keyPos: [4.2, 15, 6.5],
    rimColor: '#b7d4f2',
    rimIntensity: 1.12,
    rimPos: [-6, 5.2, -5],
    envIntensity: 0.66,
  },
  // Ch 3: Chuva de Promessas — moody teal storm sky & warm golden streetlamp rim
  {
    hemiSky: '#b7e2ff',
    hemiGround: '#4b6c85',
    hemiIntensity: 1.38,
    keyColor: '#d9f0ff',
    keyIntensity: 1.72,
    keyPos: [4.5, 14, 7.5],
    rimColor: '#ffc86b',
    rimIntensity: 1.62,
    rimPos: [-6.8, 5.8, -4.2],
    envIntensity: 0.85,
  },
  // Ch 4: A República dos Influencers — crisp studio key, magenta bounce & cyan neon rim
  {
    hemiSky: '#ffe3f6',
    hemiGround: '#8256b8',
    hemiIntensity: 1.44,
    keyColor: '#fff0fa',
    keyIntensity: 1.88,
    keyPos: [5.2, 13.5, 7.6],
    rimColor: '#4cf3ff',
    rimIntensity: 1.78,
    rimPos: [-6.8, 5.4, -4.4],
    envIntensity: 0.9,
  },
  // Ch 5: O Império da Escala 6x1 — industrial amber furnace glow & soot bounce
  {
    hemiSky: '#ffe2be',
    hemiGround: '#7a5244',
    hemiIntensity: 1.36,
    keyColor: '#ffd59c',
    keyIntensity: 2.1,
    keyPos: [6.4, 14.2, 6.4],
    rimColor: '#ff7a3d',
    rimIntensity: 1.6,
    rimPos: [-7.2, 4.8, -4.5],
    envIntensity: 0.82,
  },
  // Ch 6: Brasília em Loop — golden-hour Planalto sun & twilight royal-blue rim
  {
    hemiSky: '#ffebb8',
    hemiGround: '#b58d7c',
    hemiIntensity: 1.46,
    keyColor: '#ffd98c',
    keyIntensity: 2.28,
    keyPos: [8.2, 12.2, 6.8],
    rimColor: '#8eb6ff',
    rimIntensity: 1.48,
    rimPos: [-6.8, 6.4, -5.2],
    envIntensity: 0.84,
  },
] as const;

export function getLightPreset(chapter: number, cover: boolean): ChapterLightPreset {
  if (cover) return COVER_LIGHT;
  const idx = Math.max(0, Math.min(CHAPTER_LIGHTS.length - 1, Math.round(chapter)));
  return CHAPTER_LIGHTS[idx];
}

const envCache = new WeakMap<T.WebGLRenderer, T.WebGLRenderTarget>();

function getOrCreateStudioEnv(gl: T.WebGLRenderer): T.Texture | null {
  if (typeof document === 'undefined') return null;
  const cached = envCache.get(gl);
  if (cached) return cached.texture;

  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Soft studio equirectangular gradient: warm sunlit zenith, crisp horizon band, warm felt bounce
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, '#fff7e0');
  grad.addColorStop(0.32, '#c8ecff');
  grad.addColorStop(0.5, '#fff0cc');
  grad.addColorStop(0.68, '#8a6c64');
  grad.addColorStop(1.0, '#3a2b34');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);

  // Two bright studio softboxes for crisp specular glints on brass, chrome & gold sock skin
  const boxA = ctx.createRadialGradient(34, 18, 2, 34, 18, 22);
  boxA.addColorStop(0, 'rgba(255, 250, 225, 0.95)');
  boxA.addColorStop(1, 'rgba(255, 250, 225, 0)');
  ctx.fillStyle = boxA;
  ctx.fillRect(0, 0, 128, 64);

  const boxB = ctx.createRadialGradient(98, 24, 2, 98, 24, 18);
  boxB.addColorStop(0, 'rgba(170, 232, 255, 0.78)');
  boxB.addColorStop(1, 'rgba(170, 232, 255, 0)');
  ctx.fillStyle = boxB;
  ctx.fillRect(0, 0, 128, 64);

  const tex = new T.CanvasTexture(c);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.colorSpace = T.SRGBColorSpace;

  const pmrem = new T.PMREMGenerator(gl);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();

  envCache.set(gl, rt);
  return rt.texture;
}

const _tmpSky = new T.Color();
const _tmpGround = new T.Color();
const _tmpKey = new T.Color();
const _tmpRim = new T.Color();

export const ChapterLighting = memo(function ChapterLighting({
  chapter,
  cover,
  enableShadows,
  highQuality,
}: {
  chapter: number;
  cover: boolean;
  enableShadows: boolean;
  highQuality: boolean;
}) {
  const { gl, scene } = useThree();
  const hemiRef = useRef<T.HemisphereLight>(null!);
  const keyRef = useRef<T.DirectionalLight>(null!);
  const rimRef = useRef<T.DirectionalLight>(null!);
  const preset = getLightPreset(chapter, cover);

  useEffect(() => {
    const envTex = getOrCreateStudioEnv(gl);
    if (envTex) {
      scene.environment = envTex;
      if ('environmentIntensity' in scene) {
        (scene as unknown as { environmentIntensity: number }).environmentIntensity = preset.envIntensity;
      }
    }
  }, [gl, scene, preset.envIntensity]);

  useFrame((_, rawDt) => {
    const k = Math.min(1, Math.min(rawDt, 0.05) * 5.5);
    const p = getLightPreset(chapter, cover);

    if (hemiRef.current) {
      _tmpSky.set(p.hemiSky);
      _tmpGround.set(p.hemiGround);
      hemiRef.current.color.lerp(_tmpSky, k);
      hemiRef.current.groundColor.lerp(_tmpGround, k);
      hemiRef.current.intensity += (p.hemiIntensity - hemiRef.current.intensity) * k;
    }
    if (keyRef.current) {
      _tmpKey.set(p.keyColor);
      keyRef.current.color.lerp(_tmpKey, k);
      keyRef.current.intensity += (p.keyIntensity - keyRef.current.intensity) * k;
      keyRef.current.position.x += (p.keyPos[0] - keyRef.current.position.x) * k;
      keyRef.current.position.y += (p.keyPos[1] - keyRef.current.position.y) * k;
      keyRef.current.position.z += (p.keyPos[2] - keyRef.current.position.z) * k;
    }
    if (rimRef.current) {
      _tmpRim.set(p.rimColor);
      rimRef.current.color.lerp(_tmpRim, k);
      rimRef.current.intensity += (p.rimIntensity - rimRef.current.intensity) * k;
      rimRef.current.position.x += (p.rimPos[0] - rimRef.current.position.x) * k;
      rimRef.current.position.y += (p.rimPos[1] - rimRef.current.position.y) * k;
      rimRef.current.position.z += (p.rimPos[2] - rimRef.current.position.z) * k;
    }
    if ('environmentIntensity' in scene) {
      const s = scene as unknown as { environmentIntensity: number };
      s.environmentIntensity += (p.envIntensity - s.environmentIntensity) * k;
    }
  });

  return (
    <>
      <hemisphereLight
        ref={hemiRef}
        args={[preset.hemiSky, preset.hemiGround, preset.hemiIntensity]}
      />
      <directionalLight
        ref={keyRef}
        castShadow={enableShadows}
        shadow-mapSize={highQuality ? [2048, 2048] : [1024, 1024]}
        shadow-camera-left={-13.8}
        shadow-camera-right={13.8}
        shadow-camera-top={13.8}
        shadow-camera-bottom={-13.8}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-radius={highQuality ? 2.5 : 1.5}
        position={preset.keyPos}
        color={preset.keyColor}
        intensity={preset.keyIntensity}
      />
      <directionalLight
        ref={rimRef}
        position={preset.rimPos}
        color={preset.rimColor}
        intensity={preset.rimIntensity}
      />
    </>
  );
});
