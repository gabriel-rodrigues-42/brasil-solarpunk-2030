import { memo, useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import type { Game } from '../engine';

const MAX_POPUPS = 14;

type CachedSprite = {
  texture: T.CanvasTexture;
  aspect: number;
};

const textureCache = new Map<string, CachedSprite>();

function getPopupTexture(text: string, color: string): CachedSprite {
  const key = `${text}|${color}`;
  const hit = textureCache.get(key);
  if (hit) return hit;

  const isBig = text.length > 3;
  const fontSize = isBig ? 34 : 44;
  const padX = 24;
  const height = 74;
  const estWidth = Math.max(96, Math.ceil(text.length * fontSize * 0.62 + padX * 2));

  const canvas = document.createElement('canvas');
  canvas.width = estWidth;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.font = `900 ${fontSize}px Nunito, Fredoka, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#12293d';
    ctx.strokeText(text, estWidth / 2, height / 2 + 2);
    ctx.fillStyle = color;
    ctx.fillText(text, estWidth / 2, height / 2 + 2);
  }

  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.minFilter = T.LinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;

  const entry = { texture, aspect: estWidth / height };
  textureCache.set(key, entry);
  return entry;
}

export const FloatingCalloutsLayer = memo(function FloatingCalloutsLayer({ game: g }: { game: Game }) {
  const spritesRef = useRef<Array<T.Sprite | null>>([]);
  const matsRef = useRef<Array<T.SpriteMaterial | null>>([]);
  const keysRef = useRef<string[]>(Array(MAX_POPUPS).fill(''));

  useEffect(() => {
    return () => {
      for (const m of matsRef.current) m?.dispose();
    };
  }, []);

  useFrame(() => {
    const popups = g.popups;
    const count = Math.min(popups.length, MAX_POPUPS);

    for (let i = 0; i < MAX_POPUPS; i++) {
      const sp = spritesRef.current[i];
      const mat = matsRef.current[i];
      if (!sp || !mat) continue;

      if (i >= count) {
        sp.visible = false;
        continue;
      }

      const pop = popups[i];
      const u = Math.min(1, pop.age / Math.max(0.01, pop.life));
      const key = `${pop.text}|${pop.color}`;
      const cached = getPopupTexture(pop.text, pop.color);

      if (keysRef.current[i] !== key) {
        keysRef.current[i] = key;
        mat.map = cached.texture;
        mat.needsUpdate = true;
      }

      const isBig = pop.text.length > 3;
      const baseH = isBig ? 0.72 : 0.64;
      const popScale = u < 0.16 ? 0.6 + (u / 0.16) * 0.52 : 1.12 - (u - 0.16) * 0.18;
      const alpha = u < 0.65 ? 1 : Math.max(0, 1 - (u - 0.65) / 0.35);

      sp.visible = true;
      sp.position.set(pop.x, 1.9 + u * 1.45, pop.z);
      sp.scale.set(baseH * cached.aspect * popScale, baseH * popScale, 1);
      mat.opacity = alpha;
    }
  });

  return (
    <group name="FloatingCalloutsLayer">
      {Array.from({ length: MAX_POPUPS }, (_, idx) => (
        <sprite
          key={idx}
          visible={false}
          renderOrder={12}
          ref={(el) => {
            spritesRef.current[idx] = el;
          }}
        >
          <spriteMaterial
            transparent
            depthTest={false}
            depthWrite={false}
            toneMapped={false}
            ref={(el) => {
              matsRef.current[idx] = el;
            }}
          />
        </sprite>
      ))}
    </group>
  );
});
