import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as T from 'three';
import type { Game } from '../engine';
import type { Zone } from '../hazards';
import { clamp, getHazardTexture, getSharedGeometries, type HazardTextureKind } from './shared';

const MAX_ZONES = 6;
const HAZARD_DURATION = 1.35;

const CHAPTER_TEX: Record<number, HazardTextureKind> = {
  1: 'caution',
  2: 'stamp',
  3: 'flood',
  4: 'camera',
  5: 'conveyor',
  6: 'clock',
};

const CHAPTER_FILL_COLOR: Record<number, string> = {
  1: '#ff521b',
  2: '#ff1e38',
  3: '#0ea5e9',
  4: '#ff247a',
  5: '#ff6a1a',
  6: '#f59e0b',
};

const CHAPTER_BORDER_COLOR: Record<number, string> = {
  1: '#ffe047',
  2: '#ff4252',
  3: '#7ef3ff',
  4: '#ff70b8',
  5: '#ffae38',
  6: '#ffe875',
};

interface ZoneSlotRefs {
  root: T.Group | null;
  baseMat: T.MeshBasicMaterial | null;
  baseMesh: T.Mesh | null;
  fillMesh: T.Mesh | null;
  fillMat: T.MeshBasicMaterial | null;
  borderN: T.Mesh | null;
  borderS: T.Mesh | null;
  borderW: T.Mesh | null;
  borderE: T.Mesh | null;
  borderMat: T.MeshBasicMaterial | null;
  girder: T.Group | null;
  stamp: T.Group | null;
  wave: T.Mesh | null;
  waveMat: T.MeshBasicMaterial | null;
  cameraGlow: T.Mesh | null;
  cameraGlowMat: T.MeshBasicMaterial | null;
  rollers: T.Group | null;
  clockTip: T.Group | null;
}

const _colorA = new T.Color();
const _colorB = new T.Color('#ff1c35');
const _white = new T.Color('#ffffff');

export const HazardsLayer = memo(function HazardsLayer({ game: g, chapter }: { game: Game; chapter: number }) {
  const geoms = getSharedGeometries();
  const slotsRef = useRef<ZoneSlotRefs[]>(
    Array.from({ length: MAX_ZONES }, () => ({
      root: null,
      baseMat: null,
      baseMesh: null,
      fillMesh: null,
      fillMat: null,
      borderN: null,
      borderS: null,
      borderW: null,
      borderE: null,
      borderMat: null,
      girder: null,
      stamp: null,
      wave: null,
      waveMat: null,
      cameraGlow: null,
      cameraGlowMat: null,
      rollers: null,
      clockTip: null,
    })),
  );

  const hubClockRef = useRef<T.Group>(null);
  const strikeRef = useRef<{ zones: Zone[]; timer: number; prevCount: number; chapter: number }>({
    zones: [],
    timer: 0,
    prevCount: 0,
    chapter,
  });

  const texKind = CHAPTER_TEX[chapter] ?? 'caution';
  const baseTexture = useMemo(() => {
    const tex = getHazardTexture(texKind).clone();
    tex.needsUpdate = true;
    return tex;
  }, [texKind]);

  useEffect(() => () => baseTexture.dispose(), [baseTexture]);

  const borderMats = useMemo(
    () =>
      Array.from(
        { length: MAX_ZONES },
        () =>
          new T.MeshBasicMaterial({
            color: '#ffec89',
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            toneMapped: false,
          }),
      ),
    [],
  );

  useEffect(() => () => borderMats.forEach((m) => m.dispose()), [borderMats]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    const strike = strikeRef.current;

    if (strike.chapter !== g.chapter) {
      strike.chapter = g.chapter;
      strike.zones = [];
      strike.timer = 0;
      strike.prevCount = 0;
    }

    const activeZones = g.danger;
    if (activeZones.length > 0) {
      strike.zones = activeZones.slice();
      strike.timer = 0;
    } else if (strike.prevCount > 0 && g.enemies.length > 0 && g.playing) {
      // Hazard just struck — hold a crisp 0.24s impact silhouette/flash!
      strike.timer = 0.24;
    }
    strike.prevCount = activeZones.length;

    if (strike.timer > 0) {
      strike.timer = Math.max(0, strike.timer - dt);
    }

    const isStriking = activeZones.length === 0 && strike.timer > 0;
    const zonesToShow = activeZones.length > 0 ? activeZones : isStriking ? strike.zones : [];
    const progress = isStriking ? 1 : clamp(1 - g.delay / HAZARD_DURATION, 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(t * (10 + progress * 22));
    const strikeAlpha = isStriking ? strike.timer / 0.24 : 0;

    // Animate scrolling UV textures and configure uniform tiling once per chapter
    if (zonesToShow.length > 0) {
      const refZone = zonesToShow[0];
      if (chapter === 2 || chapter === 4) {
        baseTexture.repeat.set(1, 1);
      } else if (chapter === 6) {
        baseTexture.repeat.set(4, 1);
      } else {
        baseTexture.repeat.set(
          Math.max(1, Math.round(refZone.width / 2.6)),
          Math.max(1, Math.round(refZone.depth / 2.6)),
        );
      }

      if (chapter === 3) {
        baseTexture.offset.x = (t * (1.2 + progress * 1.8)) % 1;
        baseTexture.offset.y = Math.sin(t * 4) * 0.08;
      } else if (chapter === 5) {
        baseTexture.offset.y = -(t * (1.5 + progress * 2.4)) % 1;
      } else if (chapter === 1) {
        baseTexture.offset.x = (t * 0.45) % 1;
      } else {
        baseTexture.offset.set(0, 0);
      }
    }

    // Chapter 6 central civic clock hub
    if (hubClockRef.current) {
      const showClockHub = chapter === 6 && zonesToShow.length > 0;
      hubClockRef.current.visible = showClockHub;
      if (showClockHub) {
        const s = 1 + pulse * 0.12 + (isStriking ? strikeAlpha * 0.45 : 0);
        hubClockRef.current.scale.set(s, 1, s);
        hubClockRef.current.rotation.y = t * (0.8 + progress * 2.5);
      }
    }

    const fillHex = CHAPTER_FILL_COLOR[chapter] ?? '#ff203c';
    const borderHex = CHAPTER_BORDER_COLOR[chapter] ?? '#ffec89';

    for (let i = 0; i < MAX_ZONES; i++) {
      const slot = slotsRef.current[i];
      if (!slot.root) continue;

      const z = zonesToShow[i];
      if (!z) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;
      slot.root.position.set(z.x, 0, z.z);
      slot.root.rotation.set(0, z.angle, 0);

      // 1) Textured ground warning footprint
      if (slot.baseMesh && slot.baseMat) {
        slot.baseMesh.scale.set(z.width, z.depth, 1);
        slot.baseMat.opacity = isStriking ? 0.88 * strikeAlpha : 0.32 + progress * 0.34 + pulse * 0.14;
      }

      // 2) Inner expanding countdown fill (shows exact strike timing!)
      if (slot.fillMesh && slot.fillMat) {
        const fillEase = isStriking ? 1 : 0.12 + 0.88 * progress;
        if (chapter === 2) {
          // Stamp box fills evenly from center outward
          slot.fillMesh.scale.set(z.width * fillEase, z.depth * fillEase, 1);
        } else if (z.width >= z.depth) {
          slot.fillMesh.scale.set(z.width, z.depth * fillEase, 1);
        } else {
          slot.fillMesh.scale.set(z.width * fillEase, z.depth, 1);
        }
        _colorA.set(fillHex).lerp(isStriking ? _white : _colorB, isStriking ? 0.55 : progress * 0.65);
        slot.fillMat.color.copy(_colorA);
        slot.fillMat.opacity = isStriking ? 0.78 * strikeAlpha : 0.18 + progress * 0.42 + pulse * 0.1;
      }

      // 3) High-contrast glowing perimeter frame matching exact hitbox
      const bw = 0.16;
      const bMat = borderMats[i];
      if (slot.borderN && slot.borderS && slot.borderW && slot.borderE) {
        slot.borderN.position.set(0, 0.068, -z.depth / 2 + bw / 2);
        slot.borderN.scale.set(z.width, bw, 1);
        slot.borderS.position.set(0, 0.068, z.depth / 2 - bw / 2);
        slot.borderS.scale.set(z.width, bw, 1);
        slot.borderW.position.set(-z.width / 2 + bw / 2, 0.068, 0);
        slot.borderW.scale.set(bw, z.depth, 1);
        slot.borderE.position.set(z.width / 2 - bw / 2, 0.068, 0);
        slot.borderE.scale.set(bw, z.depth, 1);

        _colorA.set(borderHex).lerp(_white, isStriking ? 0.7 : pulse * 0.45);
        bMat.color.copy(_colorA);
        bMat.opacity = isStriking ? strikeAlpha : 0.65 + progress * 0.35;
      }

      // 4) Chapter-specific 3D looming prop!
      if (slot.girder) {
        const show = chapter === 1;
        slot.girder.visible = show;
        if (show) {
          const drop = isStriking ? 0.28 : 6.4 - Math.pow(progress, 2.6) * 5.6;
          slot.girder.position.set(0, drop, 0);
          slot.girder.scale.set(z.width * 0.72, 0.55, z.depth * 0.9);
          slot.girder.rotation.z = isStriking ? 0 : Math.sin(t * 7) * 0.04 * (1 - progress);
        }
      }

      if (slot.stamp) {
        const show = chapter === 2;
        slot.stamp.visible = show;
        if (show) {
          const drop = isStriking ? 0.25 : 6.2 - Math.pow(progress, 3.2) * 5.65;
          slot.stamp.position.set(0, drop, 0);
          const squash = isStriking ? 1 + strikeAlpha * 0.14 : 1;
          slot.stamp.scale.set(z.width * 0.44 * squash, 1 / squash, z.depth * 0.44 * squash);
        }
      }

      if (slot.wave && slot.waveMat) {
        const show = chapter === 3;
        slot.wave.visible = show;
        if (show) {
          const h = isStriking ? 1.35 * strikeAlpha : 0.14 + Math.pow(progress, 2) * 0.92;
          slot.wave.position.set(Math.sin(t * 8 + i) * 0.4, h * 0.5 + 0.04, 0);
          slot.wave.scale.set(z.width * 0.96, h, z.depth * 0.82);
          slot.waveMat.opacity = isStriking ? 0.75 * strikeAlpha : 0.26 + progress * 0.36;
        }
      }

      if (slot.cameraGlow && slot.cameraGlowMat) {
        const show = chapter === 4;
        slot.cameraGlow.visible = show;
        if (show) {
          const beamH = isStriking ? 3.5 : 0.65 + progress * 1.4;
          slot.cameraGlow.position.set(0, beamH * 0.5 + 0.05, 0);
          const narrow = isStriking ? 1.05 : 1 - progress * 0.3;
          slot.cameraGlow.scale.set(
            z.width >= z.depth ? z.width : z.width * narrow,
            beamH,
            z.depth > z.width ? z.depth : z.depth * narrow,
          );
          slot.cameraGlowMat.opacity = isStriking ? 0.65 * strikeAlpha : 0.09 + progress * 0.18 + pulse * 0.08;
        }
      }

      if (slot.rollers) {
        const show = chapter === 5;
        slot.rollers.visible = show;
        if (show) {
          const spin = t * (4 + progress * 14);
          const rN = slot.rollers.children[0];
          const rS = slot.rollers.children[1];
          if (rN) {
            rN.position.set(0, 0.14, -z.depth * 0.49);
            rN.scale.set(0.24, z.width * 0.96, 0.24);
            rN.rotation.x = spin;
          }
          if (rS) {
            rS.position.set(0, 0.14, z.depth * 0.49);
            rS.scale.set(0.24, z.width * 0.96, 0.24);
            rS.rotation.x = spin;
          }
        }
      }

      if (slot.clockTip) {
        const show = chapter === 6;
        slot.clockTip.visible = show;
        if (show) {
          const lift = isStriking ? 0.2 : 0.16 + pulse * 0.06;
          slot.clockTip.position.set(0, lift, 0);
          slot.clockTip.scale.set(z.width * 0.98, 0.12 + progress * 0.18, z.depth * 0.32);
        }
      }
    }
  });

  return (
    <group name="HazardsLayer">
      {/* Chapter 6 civic clock central gear hub */}
      <group ref={hubClockRef} position={[0, 0.11, 0]} visible={false}>
        <mesh rotation-x={-Math.PI / 2} geometry={geoms.ringWide} scale={[1.65, 1.65, 1]} dispose={null}>
          <meshBasicMaterial color="#ffe45e" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh position-y={0.08} geometry={geoms.cylinder} scale={[0.7, 0.22, 0.7]} dispose={null}>
          <meshStandardMaterial color="#f59e0b" emissive="#dc2626" emissiveIntensity={0.45} roughness={0.35} />
        </mesh>
      </group>

      {Array.from({ length: MAX_ZONES }, (_, idx) => (
        <group
          key={idx}
          visible={false}
          ref={(el) => {
            slotsRef.current[idx].root = el;
          }}
        >
          {/* Textured ground hazard bed */}
          <mesh
            position-y={0.052}
            rotation-x={-Math.PI / 2}
            geometry={geoms.plane}
            dispose={null}
            ref={(el) => {
              slotsRef.current[idx].baseMesh = el;
            }}
          >
            <meshBasicMaterial
              map={baseTexture}
              transparent
              opacity={0.45}
              depthWrite={false}
              toneMapped={false}
              ref={(el) => {
                slotsRef.current[idx].baseMat = el;
              }}
            />
          </mesh>

          {/* Expanding timing fill */}
          <mesh
            position-y={0.06}
            rotation-x={-Math.PI / 2}
            geometry={geoms.plane}
            dispose={null}
            ref={(el) => {
              slotsRef.current[idx].fillMesh = el;
            }}
          >
            <meshBasicMaterial
              color="#ff203c"
              transparent
              opacity={0.35}
              depthWrite={false}
              toneMapped={false}
              ref={(el) => {
                slotsRef.current[idx].fillMat = el;
              }}
            />
          </mesh>

          {/* Crisp glowing perimeter rails */}
          <mesh
            rotation-x={-Math.PI / 2}
            geometry={geoms.plane}
            material={borderMats[idx]}
            dispose={null}
            ref={(el) => {
              slotsRef.current[idx].borderN = el;
            }}
          />
          <mesh
            rotation-x={-Math.PI / 2}
            geometry={geoms.plane}
            material={borderMats[idx]}
            dispose={null}
            ref={(el) => {
              slotsRef.current[idx].borderS = el;
            }}
          />
          <mesh
            rotation-x={-Math.PI / 2}
            geometry={geoms.plane}
            material={borderMats[idx]}
            dispose={null}
            ref={(el) => {
              slotsRef.current[idx].borderW = el;
            }}
          />
          <mesh
            rotation-x={-Math.PI / 2}
            geometry={geoms.plane}
            material={borderMats[idx]}
            dispose={null}
            ref={(el) => {
              slotsRef.current[idx].borderE = el;
            }}
          />

          {/* Chapter 1: Descending suspended steel girder */}
          <group
            visible={false}
            ref={(el) => {
              slotsRef.current[idx].girder = el;
            }}
          >
            <mesh geometry={geoms.box} dispose={null}>
              <meshStandardMaterial color="#f97316" emissive="#7c2d12" emissiveIntensity={0.35} roughness={0.55} />
            </mesh>
            <mesh position-y={0.52} scale={[1.12, 0.24, 1.02]} geometry={geoms.box} dispose={null}>
              <meshStandardMaterial color="#facc15" roughness={0.5} />
            </mesh>
          </group>

          {/* Chapter 2: Giant descending rubber stamp */}
          <group
            visible={false}
            ref={(el) => {
              slotsRef.current[idx].stamp = el;
            }}
          >
            <mesh position-y={0.22} scale={[2.1, 0.34, 2.1]} geometry={geoms.box} dispose={null}>
              <meshStandardMaterial color="#b91c1c" emissive="#640c16" emissiveIntensity={0.45} roughness={0.45} />
            </mesh>
            <mesh position-y={0.55} scale={[1.95, 0.34, 1.95]} geometry={geoms.box} dispose={null}>
              <meshStandardMaterial color="#a16236" roughness={0.75} />
            </mesh>
            <mesh position-y={1.3} scale={[0.75, 1.35, 0.75]} geometry={geoms.cylinder} dispose={null}>
              <meshStandardMaterial color="#78350f" roughness={0.7} />
            </mesh>
            <mesh position-y={2.05} scale={[0.62, 0.52, 0.62]} geometry={geoms.sphereLow} dispose={null}>
              <meshStandardMaterial color="#92400e" roughness={0.65} />
            </mesh>
          </group>

          {/* Chapter 3: Rising turbulent floodwater crest */}
          <mesh
            visible={false}
            geometry={geoms.box}
            dispose={null}
            ref={(el) => {
              slotsRef.current[idx].wave = el;
            }}
          >
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={0.45}
              depthWrite={false}
              toneMapped={false}
              ref={(el) => {
                slotsRef.current[idx].waveMat = el;
              }}
            />
          </mesh>

          {/* Chapter 4: Studio camera spotlight laser wall */}
          <mesh
            visible={false}
            geometry={geoms.box}
            dispose={null}
            ref={(el) => {
              slotsRef.current[idx].cameraGlow = el;
            }}
          >
            <meshBasicMaterial
              color="#ff45a8"
              transparent
              opacity={0.2}
              depthWrite={false}
              toneMapped={false}
              ref={(el) => {
                slotsRef.current[idx].cameraGlowMat = el;
              }}
            />
          </mesh>

          {/* Chapter 5: Industrial conveyor belt end rollers */}
          <group
            visible={false}
            ref={(el) => {
              slotsRef.current[idx].rollers = el;
            }}
          >
            <mesh rotation-z={Math.PI / 2} geometry={geoms.cylinder} dispose={null}>
              <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.5} metalness={0.45} roughness={0.35} />
            </mesh>
            <mesh rotation-z={Math.PI / 2} geometry={geoms.cylinder} dispose={null}>
              <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.5} metalness={0.45} roughness={0.35} />
            </mesh>
          </group>

          {/* Chapter 6: Raised golden-crimson clock hand blade */}
          <group
            visible={false}
            ref={(el) => {
              slotsRef.current[idx].clockTip = el;
            }}
          >
            <mesh geometry={geoms.box} dispose={null}>
              <meshStandardMaterial color="#facc15" emissive="#dc2626" emissiveIntensity={0.55} roughness={0.3} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
});
